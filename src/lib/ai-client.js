// ============================================================
// lib/ai-client.js — Claude API Fallback İstemcisi
// ============================================================
//
// BU DOSYA NE YAPAR?
// Keyword motoru bir label'ı eşleştiremediğinde
// Claude API'ye sorar: "Bu label hangi profil alanı?"
//
// GÜVENLİK PRENSİPLERİ:
// 1. API'ye SADECE label metni gönderilir
//    → Kişisel veri (TC, isim, adres) ASLA gitmez
// 2. API key chrome.storage.session'da tutulur
//    → Tarayıcı kapanınca silinir
// 3. Rate limiting uygulanır
//    → Dakikada max 10 istek
// 4. API key doğrudan kullanıcıdan alınır
//    → Koda gömülmez, maliyet kullanıcıya ait
//
// NE ZAMAN KULLANILIR?
// matcher.js → labelEslestir() → skor 0 döndüğünde
// Yani keyword sözlüğü hiç eşleşme bulamadığında
// ============================================================

// ---- API yapılandırması ----
// Claude API endpoint'i — tüm istekler buraya gider
const API_URL = "https://api.anthropic.com/v1/messages";

// Kullanılacak model — Sonnet hızlı ve ucuz
// Haiku daha ucuz ama Sonnet daha iyi anlıyor
const MODEL = "claude-sonnet-4-20250514";

// Max token — cevap çok kısa olacak (tek kelime)
// 100 token fazlasıyla yeterli
const MAX_TOKENS = 100;

// API sürümü — Anthropic'in API versiyonlama sistemi
// Her versiyon farklı özellikler destekler
const API_VERSION = "2023-06-01";

// ---- Rate limiting ----
// Son isteklerin zaman damgalarını tutan dizi
// Her istek öncesi kontrol edilir
const istekZamanlari = [];
const DAKIKADA_MAX_ISTEK = 10;
const BIR_DAKIKA_MS = 60 * 1000; // 60 saniye = 60.000 milisaniye

// ---- Mevcut profil alanları ----
// AI'a "şu alanlardan birini seç" diyeceğiz
// Böylece cevap her zaman bildiğimiz bir alan olur
const PROFIL_ALANLARI = [
  "adSoyad", "tcKimlik", "dogumTarihi", "cinsiyet",
  "telefon", "eposta", "adres", "sehir", "ilce",
  "universite", "fakulte", "bolum", "sinif",
  "ogrenciNo", "gpa", "danisman",
  "stajTuru", "stajDonemi", "sgkNo",
  "cv", "transkript", "fotograf",
];


// ============================================================
// API KEY YÖNETİMİ
// ============================================================

/**
 * API key'i storage'dan oku
 *
 * chrome.storage.session kullanıyoruz — chrome.storage.local değil.
 * Fark: session = tarayıcı kapanınca silinir (daha güvenli)
 *       local = kalıcı (şifreli profil gibi kalıcı veriler için)
 *
 * API key geçici bir bilgi — her oturumda tekrar girmek
 * güvenlik açısından daha iyi. Ama kullanıcı isterse
 * local'e de kaydedebilir (Options'ta seçenek olacak).
 *
 * @returns {Promise<string|null>} - API key veya null
 */
export async function apiKeyOku() {
  try {
    // Önce session'da ara (geçici)
    const session = await chrome.storage.session.get("stajdoldurucu_api_key");
    if (session.stajdoldurucu_api_key) {
      return session.stajdoldurucu_api_key;
    }

    // Session'da yoksa local'de ara (kalıcı — kullanıcı tercih ettiyse)
    const local = await chrome.storage.local.get("stajdoldurucu_api_key_kalici");
    if (local.stajdoldurucu_api_key_kalici) {
      return local.stajdoldurucu_api_key_kalici;
    }

    return null;
  } catch (hata) {
    console.error("[AI Client] API key okuma hatası:", hata);
    return null;
  }
}

/**
 * API key'i kaydet
 *
 * @param {string} key - Claude API key ("sk-ant-..." ile başlar)
 * @param {boolean} kalici - true → local (kalıcı), false → session (geçici)
 * @returns {Promise<boolean>}
 */
export async function apiKeyKaydet(key, kalici = false) {
  try {
    if (kalici) {
      // Kalıcı kaydet (local storage) — tarayıcı kapansa bile kalır
      await chrome.storage.local.set({ stajdoldurucu_api_key_kalici: key });
    } else {
      // Geçici kaydet (session storage) — tarayıcı kapanınca silinir
      await chrome.storage.session.set({ stajdoldurucu_api_key: key });
    }
    return true;
  } catch (hata) {
    console.error("[AI Client] API key kaydetme hatası:", hata);
    return false;
  }
}

/**
 * API key'i sil (her iki storage'dan)
 *
 * @returns {Promise<boolean>}
 */
export async function apiKeySil() {
  try {
    await chrome.storage.session.remove("stajdoldurucu_api_key");
    await chrome.storage.local.remove("stajdoldurucu_api_key_kalici");
    return true;
  } catch (hata) {
    return false;
  }
}

/**
 * API key mevcut mu?
 *
 * @returns {Promise<boolean>}
 */
export async function apiKeyVarMi() {
  const key = await apiKeyOku();
  return key !== null && key.length > 0;
}


// ============================================================
// RATE LİMİTİNG
// ============================================================

/**
 * Rate limit kontrolü yap
 *
 * Son 1 dakikadaki istek sayısını kontrol eder.
 * Limit aşılmışsa false döner — istek yapıLMAMALI.
 *
 * Neden rate limiting?
 * 1. Kullanıcının API maliyetini kontrol altında tutmak
 * 2. Anthropic'in kendi rate limit'ine takılmamak
 * 3. Yanlışlıkla sonsuz döngüye girmeyi engellemek
 *
 * @returns {boolean} - İstek yapılabilir mi?
 */
function rateLimitKontrol() {
  const simdi = Date.now();
  const birDakikaOnce = simdi - BIR_DAKIKA_MS;

  // Eski zaman damgalarını temizle (1 dakikadan eski olanları sil)
  // Bu, bellek sızıntısını engeller — dizi sürekli büyümez
  while (istekZamanlari.length > 0 && istekZamanlari[0] < birDakikaOnce) {
    istekZamanlari.shift(); // İlk elemanı sil
  }

  // Limit aşılmış mı?
  if (istekZamanlari.length >= DAKIKADA_MAX_ISTEK) {
    console.warn(
      `[AI Client] Rate limit aşıldı: ${istekZamanlari.length}/${DAKIKADA_MAX_ISTEK} istek/dakika`
    );
    return false;
  }

  return true;
}

/**
 * İstek zamanını kaydet
 * Her başarılı istek öncesi çağrılır
 */
function istekKaydet() {
  istekZamanlari.push(Date.now());
}


// ============================================================
// ANA AI EŞLEŞTİRME FONKSİYONU
// ============================================================

/**
 * Tek bir label için AI eşleştirme yap
 *
 * Claude API'ye label'ı gönderir ve hangi profil alanına
 * karşılık geldiğini sorar.
 *
 * GÖNDERİLEN: sadece label metni (örn: "Adayın İletişim Bilgisi")
 * GÖNDERİLMEYEN: kişisel veri (TC, isim, adres vb.)
 *
 * @param {string} label - Form'dan okunan label metni
 * @returns {Promise<{basarili: boolean, profilAlani?: string, mesaj: string}>}
 */
export async function aiIleEslestir(label) {
  // ---- Ön kontroller ----

  // API key var mı?
  const apiKey = await apiKeyOku();
  if (!apiKey) {
    return {
      basarili: false,
      mesaj: "API key bulunamadı. Ayarlardan Claude API key'inizi girin.",
    };
  }

  // Rate limit aşılmış mı?
  if (!rateLimitKontrol()) {
    return {
      basarili: false,
      mesaj: "Çok fazla istek — lütfen 1 dakika bekleyin.",
    };
  }

  // ---- Prompt oluştur ----
  // Bu prompt özel olarak kısa ve net cevap almak için tasarlandı.
  // "SADECE alan adını döndür" demek çok önemli — yoksa AI
  // uzun açıklamalar yazar ve parse edemeyiz.
  const prompt = `Sen bir form alanı sınıflandırıcısın. Aşağıdaki form label'ının hangi profil alanına karşılık geldiğini belirle.

Profil alanları:
${PROFIL_ALANLARI.join(", ")}

Form label: "${label}"

KURALLAR:
- SADECE yukarıdaki alan adlarından birini yaz
- Başka hiçbir şey yazma — ne açıklama ne noktalama
- Hiçbiriyle eşleşmiyorsa sadece "bilinmiyor" yaz`;

  // ---- API isteği gönder ----
  try {
    // İstek zamanını kaydet (rate limiting için)
    istekKaydet();

    // fetch() → HTTP isteği gönder
    // POST metodu → veri gönderiyoruz (GET sadece okur)
    const cevap = await fetch(API_URL, {
      method: "POST",
      headers: {
        // Content-Type → gönderilen verinin formatı
        "Content-Type": "application/json",
        // x-api-key → Anthropic'in kimlik doğrulama başlığı
        // Bu, kullanıcının kendi key'i
        "x-api-key": apiKey,
        // anthropic-version → hangi API sürümünü kullanıyoruz
        "anthropic-version": API_VERSION,
        // dangerous-direct-browser-access → tarayıcıdan direkt istek
        // Normalde API sunucu tarafından çağrılır
        // Bu başlık tarayıcıdan doğrudan çağrıya izin verir
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    // ---- Cevabı işle ----

    // HTTP durumu kontrolü
    // 200 = başarılı
    // 401 = API key yanlış
    // 429 = rate limit aşıldı (Anthropic'in kendi limiti)
    // 500 = sunucu hatası
    if (!cevap.ok) {
      const hataDetay = await cevap.text().catch(() => "");

      if (cevap.status === 401) {
        return { basarili: false, mesaj: "API key geçersiz. Lütfen kontrol edin." };
      }
      if (cevap.status === 429) {
        return { basarili: false, mesaj: "API rate limiti aşıldı. Biraz bekleyin." };
      }
      return { basarili: false, mesaj: `API hatası (${cevap.status}): ${hataDetay}` };
    }

    // JSON cevabı oku
    const veri = await cevap.json();

    // Claude'un cevabını çıkar
    // API cevap formatı: { content: [{ type: "text", text: "adSoyad" }] }
    const aiCevap = veri.content?.[0]?.text?.trim().toLowerCase() || "";

    console.log(`[AI Client] "${label}" → AI cevabı: "${aiCevap}"`);

    // ---- Cevabı doğrula ----
    // AI bazen beklenmedik cevaplar verebilir
    // Sadece bilinen profil alanlarını kabul ediyoruz

    if (aiCevap === "bilinmiyor" || aiCevap === "unknown") {
      return {
        basarili: true,
        profilAlani: null,
        mesaj: "AI bu label'ı tanıyamadı.",
      };
    }

    // Cevap bilinen bir alan mı?
    // Küçük harf karşılaştırma — AI büyük harf yazabilir
    const eslesen = PROFIL_ALANLARI.find(
      (alan) => alan.toLowerCase() === aiCevap
    );

    if (eslesen) {
      return {
        basarili: true,
        profilAlani: eslesen,
        mesaj: `AI eşleştirdi: ${eslesen}`,
      };
    }

    // Bilinmeyen cevap — kabul etme
    return {
      basarili: true,
      profilAlani: null,
      mesaj: `AI tanınamayan cevap verdi: "${aiCevap}"`,
    };
  } catch (hata) {
    console.error("[AI Client] API isteği hatası:", hata);

    // Ağ hatası (internet yok, DNS çözülemedi vb.)
    if (hata.name === "TypeError" && hata.message.includes("fetch")) {
      return { basarili: false, mesaj: "İnternet bağlantısı kontrol edin." };
    }

    return { basarili: false, mesaj: "API hatası: " + hata.message };
  }
}

/**
 * Birden fazla label için toplu AI eşleştirme
 *
 * Her label için ayrı API çağrısı yapar.
 * Rate limiting'e takılmamak için araya bekleme koyar.
 *
 * NOT: İleride tek bir prompt'ta birden fazla label
 * gönderecek şekilde optimize edilebilir (maliyet düşer).
 *
 * @param {string[]} labels - Eşleştirilecek label'lar
 * @returns {Promise<Map<string, string|null>>}
 *          label → profilAlani eşleştirme haritası
 */
export async function topluAiEslestir(labels) {
  const sonuclar = new Map();

  for (const label of labels) {
    // Her istek arasında kısa bekleme (rate limiting dostu)
    if (sonuclar.size > 0) {
      await new Promise((r) => setTimeout(r, 500));
    }

    const sonuc = await aiIleEslestir(label);

    if (sonuc.basarili && sonuc.profilAlani) {
      sonuclar.set(label, sonuc.profilAlani);
    } else {
      sonuclar.set(label, null);
    }
  }

  return sonuclar;
}
