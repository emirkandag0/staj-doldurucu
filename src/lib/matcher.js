// ============================================================
// lib/matcher.js — Hibrit Eşleştirme Motoru
// ============================================================
//
// BU DOSYA NE YAPAR?
// Bir form label'ı alır (örn: "Adınız ve Soyadınız")
// ve profildeki en uygun alanı bulur (örn: adSoyad).
// Her eşleşmeye bir güven skoru verir (0-100).
//
// EŞLEŞTİRME STRATEJİSİ (Hibrit):
// 1. Önce keyword sözlüğüne bak (hızlı, offline, ücretsiz)
// 2. Eşleşme bulunamazsa → AI fallback (Faz 7'de eklenecek)
//
// SKOR SİSTEMİ:
// 100 = Tam eşleşme (label birebir keyword'e eşit)
//  80 = Kelime eşleşmesi (keyword, label'ın bir kelimesi)
//  60-95 = İçerik eşleşmesi (keyword label'ın içinde geçiyor)
//  30-50 = Kısmi eşleşme (ortak kelimeler var)
//   0 = Hiç eşleşme yok
//
// GÜVEN SEVİYELERİ:
// 80-100 → "yüksek" (yeşil) → otomatik doldurulabilir
// 50-79  → "orta" (sarı) → kullanıcıya onay sor
//  1-49  → "düşük" (kırmızı) → muhtemelen yanlış, göster ama uygulama
//   0    → "yok" → AI fallback gerekli
// ============================================================

import { SOZLUK } from "./keywords.js";

// ============================================================
// METİN NORMALİZASYONU
// ============================================================

/**
 * Metni normalize et — karşılaştırma için standart forma sok
 *
 * Bu fonksiyon eşleştirmenin temel taşı. Hem label'lar hem
 * keyword'ler bu fonksiyondan geçirilir, böylece
 * "Üniversite" ile "universite" aynı şey olur.
 *
 * Dönüşüm adımları:
 * 1. Küçük harfe çevir         "AD SOYAD" → "ad soyad"
 * 2. Türkçe karakterleri çevir  "üniversite" → "universite"
 * 3. Özel karakterleri sil      "T.C. Kimlik:" → "tc kimlik"
 * 4. Çoklu boşlukları temizle   "ad   soyad" → "ad soyad"
 * 5. Baş/son boşlukları sil     " ad soyad " → "ad soyad"
 *
 * @param {string} metin - Ham metin
 * @returns {string} - Normalize edilmiş metin
 */
export function normalize(metin) {
  if (!metin) return "";

  return metin
    // Adım 1: Küçük harf
    .toLowerCase()
    // Adım 2: Türkçe → ASCII dönüşümü
    // Neden? Bazı siteler "Üniversite" yazar, keyword'ümüz "universite"
    // Bu map ile ikisi aynı şeye dönüşür
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u")
    // Adım 3: Harf ve rakam dışındaki her şeyi boşluğa çevir
    // "T.C. Kimlik No:" → "t c  kimlik no "
    // Regex: [^a-z0-9\s] = harf, rakam ve boşluk olmayan her karakter
    .replace(/[^a-z0-9\s]/g, " ")
    // Adım 4: Birden fazla boşluğu tek boşluğa düşür
    // "t c  kimlik no " → "t c kimlik no"
    .replace(/\s+/g, " ")
    // Adım 5: Baş ve sondaki boşlukları sil
    .trim();
}


// ============================================================
// SKOR HESAPLAMA
// ============================================================

/**
 * Bir label ile bir keyword listesi arasındaki en iyi skoru hesapla
 *
 * Bu fonksiyon birden fazla strateji dener ve en yüksek
 * skoru döndürür. Her strateji farklı bir eşleşme türünü yakalar.
 *
 * @param {string} normalLabel - Normalize edilmiş label
 * @param {string[]} keywords - Sözlükteki keyword listesi
 * @returns {number} - 0-100 arası skor
 */
function skorHesapla(normalLabel, keywords) {
  let enIyiSkor = 0;

  for (const keyword of keywords) {
    // Keyword'ü de normalize et (sözlükte zaten ASCII ama güvenlik için)
    const normalKeyword = normalize(keyword);

    // Boş keyword'ü atla
    if (!normalKeyword) continue;

    // ---- Strateji 1: TAM EŞLEŞMEa ----
    // Label birebir keyword'e eşitse → 100 puan
    // Örnek: "ad soyad" === "ad soyad"
    if (normalLabel === normalKeyword) {
      return 100; // Daha iyi olamaz, direkt dön
    }

    // ---- Strateji 2: İÇERİK EŞLEŞMESİ ----
    // Keyword, label'ın içinde geçiyorsa → 60-95 puan
    // Skor, keyword'ün label'a oranına bağlı
    // Uzun keyword + kısa label = yüksek skor (daha spesifik eşleşme)
    //
    // Örnek: label="ogrenci ad soyad" keyword="ad soyad"
    //   → "ad soyad" label'ın içinde var → oran = 8/17 = 0.47 → skor = 60 + 17 = 77
    if (normalLabel.includes(normalKeyword)) {
      const oran = normalKeyword.length / normalLabel.length;
      const skor = Math.round(60 + oran * 35);
      enIyiSkor = Math.max(enIyiSkor, skor);
    }

    // ---- Strateji 3: KELİME EŞLEŞMESİ ----
    // Label'ın kelimeleri arasında keyword tam olarak varsa → 80 puan
    // Bu, tek kelimelik keyword'ler için özellikle iyi çalışır
    //
    // Örnek: label="universite adi giriniz" → kelimeler=["universite","adi","giriniz"]
    //   → keyword="universite" kelimeler arasında var → 80 puan
    const labelKelimeleri = normalLabel.split(" ");

    if (labelKelimeleri.includes(normalKeyword)) {
      enIyiSkor = Math.max(enIyiSkor, 80);
    }

    // ---- Strateji 4: KISMİ KELİME EŞLEŞMESİ ----
    // Label'ın bir kelimesi keyword'ün içinde geçiyorsa → 40-60 puan
    // Veya keyword'ün bir kelimesi label'ın içinde geçiyorsa
    // En zayıf eşleşme türü ama hiç yoktan iyi
    //
    // Örnek: label="ogrenci numarasi" keyword="ogrenci no"
    //   → "ogrenci" her ikisinde de var → kısmi eşleşme
    const keywordKelimeleri = normalKeyword.split(" ");

    // Kaç kelime ortak?
    let ortakKelimeSayisi = 0;
    for (const lKelime of labelKelimeleri) {
      // Çok kısa kelimeleri atla (2 harf ve altı)
      // "ve", "ve", "de" gibi bağlaçlar yanlış eşleşme üretir
      if (lKelime.length <= 2) continue;

      for (const kKelime of keywordKelimeleri) {
        if (kKelime.length <= 2) continue;

        // Kelimeler birbirini içeriyorsa (kısmi eşleşme)
        if (lKelime.includes(kKelime) || kKelime.includes(lKelime)) {
          ortakKelimeSayisi++;
        }
      }
    }

    if (ortakKelimeSayisi > 0) {
      // Ne kadar çok ortak kelime varsa skor o kadar yüksek
      // Ama max 60 (tam eşleşmeden düşük kalmalı)
      const skor = Math.min(40 + ortakKelimeSayisi * 15, 60);
      enIyiSkor = Math.max(enIyiSkor, skor);
    }
  }

  return enIyiSkor;
}


// ============================================================
// ANA EŞLEŞTİRME FONKSİYONLARI
// ============================================================

/**
 * Tek bir label için en iyi eşleşmeleri bul
 *
 * Sözlükteki TÜM alanları tarar ve skor hesaplar.
 * Sonuçları skora göre sıralar, en iyi eşleşme en üstte.
 *
 * @param {string} label - Form'dan okunan label metni
 * @returns {Array<{profilAlani: string, skor: number, guven: string, kategori: string}>}
 *          Skor sırasına göre eşleşme listesi
 */
export function labelEslestir(label) {
  const normalLabel = normalize(label);

  // Boş label → boş sonuç
  if (!normalLabel) return [];

  const sonuclar = [];

  // Sözlükteki her alanı dene
  for (const [alanAdi, alanBilgisi] of Object.entries(SOZLUK)) {
    const skor = skorHesapla(normalLabel, alanBilgisi.keywords);

    // Skor 0'dan büyükse sonuçlara ekle
    if (skor > 0) {
      sonuclar.push({
        profilAlani: alanBilgisi.profilAlani, // Profil objesindeki alan adı
        skor: skor,                            // 0-100 arası güven skoru
        guven: guvenSeviyesi(skor),           // "yuksek" | "orta" | "dusuk"
        kategori: alanBilgisi.kategori,       // "kisisel" | "egitim" vs.
        oncelik: alanBilgisi.oncelik,         // Çakışma çözümü için
        belgeTuru: alanBilgisi.belgeTuru || null, // Belge alanıysa hangi tür
      });
    }
  }

  // Sonuçları sırala:
  // 1. Önce skora göre (yüksek → düşük)
  // 2. Skor eşitse önceliğe göre (yüksek → düşük)
  sonuclar.sort((a, b) => {
    if (b.skor !== a.skor) return b.skor - a.skor;
    return b.oncelik - a.oncelik;
  });

  return sonuclar;
}

/**
 * Birden fazla label'ı toplu eşleştir
 *
 * Content script bir sayfadaki TÜM input'ları taradıktan sonra
 * bu fonksiyonu çağırır. Her input için en iyi eşleşmeyi bulur.
 *
 * Çakışma çözümü de yapar: iki farklı input aynı profil alanına
 * eşleşirse, skoru yüksek olan kazanır.
 *
 * @param {Array<{id: string, label: string, tip: string}>} alanlar
 *        - id: input'un DOM'daki id'si veya benzersiz tanımlayıcısı
 *        - label: input'un label metni
 *        - tip: "text" | "email" | "date" | "file" vb.
 * @returns {Array<{id, label, tip, eslestirme: Object|null}>}
 *          Her alan için en iyi eşleştirme (veya null)
 */
export function topluEslestir(alanlar) {
  // Her alan için en iyi eşleşmeyi bul
  const sonuclar = alanlar.map((alan) => {
    const eslesmeler = labelEslestir(alan.label);

    return {
      ...alan, // id, label, tip bilgilerini koru
      eslestirme: eslesmeler.length > 0 ? eslesmeler[0] : null, // En iyi eşleşme
      tumEslesmeler: eslesmeler.slice(0, 3), // İlk 3 alternatif (dropdown için)
    };
  });

  // ---- Çakışma Çözümü ----
  // İki input aynı profil alanına eşleştiyse, skoru yüksek olan kazanır
  // Diğerinin eşleştirmesini bir sonraki alternatife düşür
  //
  // Neden gerekli?
  // Bazı formlarda "Ad" ve "Ad Soyad" ayrı input'lar olabilir
  // İkisi de adSoyad'a eşleşir — biri kazanmalı
  const kullanilan = new Map(); // profilAlani → en iyi sonuç

  for (const sonuc of sonuclar) {
    if (!sonuc.eslestirme) continue;

    const alan = sonuc.eslestirme.profilAlani;
    const mevcutEnIyi = kullanilan.get(alan);

    if (!mevcutEnIyi || sonuc.eslestirme.skor > mevcutEnIyi.eslestirme.skor) {
      // Bu sonuç daha iyi → önceki kazananı düşür
      if (mevcutEnIyi) {
        // Önceki kazananın eşleştirmesini 2. alternatife düşür
        const alternatif = mevcutEnIyi.tumEslesmeler.find(
          (e) => e.profilAlani !== alan
        );
        mevcutEnIyi.eslestirme = alternatif || null;
      }
      kullanilan.set(alan, sonuc);
    } else {
      // Mevcut kazanan daha iyi → bu sonucu düşür
      const alternatif = sonuc.tumEslesmeler.find(
        (e) => e.profilAlani !== alan
      );
      sonuc.eslestirme = alternatif || null;
    }
  }

  return sonuclar;
}


// ============================================================
// YARDIMCI FONKSİYONLAR
// ============================================================

/**
 * Skor değerini güven seviyesine çevir
 *
 * @param {number} skor - 0-100 arası skor
 * @returns {"yuksek" | "orta" | "dusuk" | "yok"}
 */
function guvenSeviyesi(skor) {
  if (skor >= 80) return "yuksek";   // Yeşil — otomatik doldurulabilir
  if (skor >= 50) return "orta";     // Sarı — kullanıcıya sor
  if (skor > 0) return "dusuk";      // Kırmızı — muhtemelen yanlış
  return "yok";                       // AI fallback gerekli
}

/**
 * Eşleştirme istatistikleri
 *
 * Toplu eşleştirme sonrasında kaç alan eşleşti,
 * kaçı yüksek güvenli, kaçı AI'a ihtiyaç duyuyor gösterir.
 * Popup'taki özet kartı için kullanılır.
 *
 * @param {Array} sonuclar - topluEslestir() çıktısı
 * @returns {Object} - { toplam, eslesen, yuksek, orta, dusuk, eslesmeyen }
 */
export function eslestirmeIstatistik(sonuclar) {
  const istatistik = {
    toplam: sonuclar.length,
    eslesen: 0,
    yuksek: 0,
    orta: 0,
    dusuk: 0,
    eslesmeyen: 0,
  };

  for (const sonuc of sonuclar) {
    if (sonuc.eslestirme) {
      istatistik.eslesen++;
      const guven = sonuc.eslestirme.guven;
      if (guven === "yuksek") istatistik.yuksek++;
      else if (guven === "orta") istatistik.orta++;
      else istatistik.dusuk++;
    } else {
      istatistik.eslesmeyen++;
    }
  }

  return istatistik;
}


// ============================================================
// AI FALLBACK EŞLEŞTİRME (FAZ 7)
// ============================================================

/**
 * Toplu eşleştirme + AI fallback
 *
 * Normal topluEslestir() sonucunda eşleşmeyen alanlar için
 * Claude API'ye sorar. Bu fonksiyon hibrit stratejinin
 * tamamını gerçekleştirir:
 *
 * 1. Keyword motoru ile eşleştir (hızlı, offline)
 * 2. Eşleşmeyenler için AI'a sor (yavaş ama akıllı)
 * 3. Sonuçları birleştir
 *
 * @param {Array} alanlar - { id, label, tip } listesi
 * @param {boolean} aiAktif - AI fallback kullanılsın mı?
 *   (API key yoksa false gönderilir)
 * @returns {Promise<Array>} - topluEslestir() ile aynı format
 */
export async function hibritEslestir(alanlar, aiAktif = false) {
  // Adım 1: Keyword motoru ile eşleştir (mevcut fonksiyon)
  const sonuclar = topluEslestir(alanlar);

  // AI aktif değilse keyword sonuçlarını döndür
  if (!aiAktif) return sonuclar;

  // Adım 2: Eşleşmeyen alanları bul
  const eslesmeyenler = sonuclar.filter(
    (s) => !s.eslestirme || s.eslestirme.skor < 30
  );

  // Hepsi eşleştiyse AI'a gerek yok
  if (eslesmeyenler.length === 0) return sonuclar;

  // Adım 3: AI ile eşleştir (lazy import — sadece gerektiğinde yüklenir)
  // Neden dynamic import?
  // ai-client.js'i her zaman yüklemek gereksiz — çoğu zaman
  // keyword motoru yeterli olacak. Dynamic import sadece
  // AI gerektiğinde dosyayı yükler (kod bölme / code splitting).
  try {
    const { aiIleEslestir } = await import("./ai-client.js");

    // Her eşleşmeyen alan için AI'a sor
    for (const sonuc of eslesmeyenler) {
      // Boş label'ı AI'a sorma — anlamlı cevap gelmez
      if (!sonuc.label || sonuc.label.trim().length < 2) continue;

      console.log(`[Matcher] AI fallback: "${sonuc.label}"`);

      const aiSonuc = await aiIleEslestir(sonuc.label);

      if (aiSonuc.basarili && aiSonuc.profilAlani) {
        // AI eşleştirdi — sonucu güncelle
        // AI eşleştirmelerine %70 güven veriyoruz
        // (keyword %80-100, AI biraz daha düşük)
        const orijinalIndex = sonuclar.findIndex((s) => s.id === sonuc.id);
        if (orijinalIndex !== -1) {
          sonuclar[orijinalIndex].eslestirme = {
            profilAlani: aiSonuc.profilAlani,
            skor: 70,
            guven: "orta", // AI sonuçları "orta" güven — kullanıcı onaylasın
            kategori: "ai", // AI eşleştirmesi olduğunu belirt
            oncelik: 5,
            belgeTuru: null,
          };

          // Alternatif eşleştirmelere de ekle
          sonuclar[orijinalIndex].tumEslesmeler = [
            sonuclar[orijinalIndex].eslestirme,
            ...(sonuclar[orijinalIndex].tumEslesmeler || []),
          ];
        }

        console.log(`[Matcher] AI eşleştirdi: "${sonuc.label}" → ${aiSonuc.profilAlani}`);
      }

      // İstekler arası kısa bekleme (rate limiting dostu)
      await new Promise((r) => setTimeout(r, 300));
    }
  } catch (hata) {
    // AI modülü yüklenemezse veya başka hata olursa
    // sessizce devam et — keyword sonuçları zaten var
    console.warn("[Matcher] AI fallback hatası:", hata.message);
  }

  return sonuclar;
}

