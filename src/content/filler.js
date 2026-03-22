// ============================================================
// content/filler.js — Form Alanı Doldurma Motoru
// ============================================================
//
// BU DOSYA NE YAPAR?
// Eşleştirme sonuçlarına göre form alanlarına değer yazar.
// Text input, textarea, select (dropdown) ve date input'ları
// doldurabilir.
//
// NEDEN BU KADAR KARMAŞıK?
// Sadece element.value = "Ali" yazmak yetmiyor çünkü:
// 1. React/Vue "controlled input" kullanır — kendi setter'ını koyar
//    → Native setter kullanmamız lazım
// 2. Framework'ler input/change event'lerini dinler
//    → Event tetiklememiz lazım
// 3. Select'lerde option value ile profil değeri farklı olabilir
//    → Fuzzy matching lazım
//
// DOLDURMA SIRASI:
// 1. Popup profil verisini gönderir
// 2. Bu modül her alan için doğru değeri bulur
// 3. Alanı React-uyumlu şekilde doldurur
// 4. Kısa bir highlight animasyonu gösterir (UX)
// 5. Sonuç raporunu döndürür (kaç alan dolduruldu)
// ============================================================

import { normalize } from "../lib/matcher.js";

// ============================================================
// ANA DOLDURMA FONKSİYONU
// ============================================================

/**
 * Formu doldur — tüm eşleşen alanları profil verisiyle doldur
 *
 * @param {Object} profilVerisi - Kullanıcının profil objesi
 *   { adSoyad: "Ali Veli", tcKimlik: "12345678901", ... }
 *
 * @param {Array} eslestirmeler - Faz 5'teki tarama sonuçları
 *   Her eleman: { id, label, tip, eslestirme: { profilAlani }, element }
 *
 * @param {Object} alanBilgileri - scanner/extractor'dan gelen bilgiler
 *   Element referanslarını içerir (DOM'a erişim için)
 *
 * @returns {Object} - { basarili, doldurulan, atlanan, hatali, detaylar }
 */
export async function formuDoldur(profilVerisi, eslestirmeler, alanBilgileri) {
  // Doldurma sonuç raporu
  const rapor = {
    basarili: true,
    doldurulan: 0,   // Başarıyla doldurulan alan sayısı
    atlanan: 0,      // Eşleşme yok veya "doldurma" seçilmiş
    hatali: 0,       // Doldurma sırasında hata oluşan
    detaylar: [],    // Her alan için detaylı sonuç
  };

  // Her eşleştirme için doldurma yap
  for (let i = 0; i < eslestirmeler.length; i++) {
    const eslestirme = eslestirmeler[i];
    const alanBilgisi = alanBilgileri[i];

    // Eşleştirme yoksa veya "doldurma" seçilmişse atla
    if (!eslestirme.eslestirme || !eslestirme.eslestirme.profilAlani) {
      rapor.atlanan++;
      rapor.detaylar.push({
        id: eslestirme.id,
        durum: "atlandi",
        sebep: "Eşleştirme yok",
      });
      continue;
    }

    // Element referansını al
    // alanBilgileri'nde DOM element referansı saklı
    const element = alanBilgisi?.element;
    if (!element || !element.isConnected) {
      // isConnected: element hâlâ DOM'da mı?
      // Sayfa değişmiş olabilir → element artık yok
      rapor.hatali++;
      rapor.detaylar.push({
        id: eslestirme.id,
        durum: "hata",
        sebep: "Element DOM'da bulunamadı",
      });
      continue;
    }

    // Profildeki değeri al
    const profilAlani = eslestirme.eslestirme.profilAlani;
    const deger = profilVerisi[profilAlani];

    // Değer boşsa atla (profilde bu alan doldurulmamış)
    if (!deger && deger !== 0) {
      rapor.atlanan++;
      rapor.detaylar.push({
        id: eslestirme.id,
        durum: "atlandi",
        sebep: "Profilde değer yok: " + profilAlani,
      });
      continue;
    }

    // ---- Alan tipine göre doldur ----
    try {
      const tip = eslestirme.tip || element.type || element.tagName.toLowerCase();

      // Alanlar arası kısa bekleme — hem UX hem de
      // bazı sitelerin rate limiting'ine takılmamak için
      if (i > 0) {
        await bekle(50);
      }

      if (tip === "select-one" || element.tagName === "SELECT") {
        // ---- DROPDOWN DOLDURMA ----
        selectDoldur(element, deger, alanBilgisi.secenekler);
      } else if (tip === "date") {
        // ---- TARİH ALANI DOLDURMA ----
        tarihDoldur(element, deger);
      } else {
        // ---- TEXT / EMAIL / TEL / TEXTAREA DOLDURMA ----
        textDoldur(element, String(deger));
      }

      // Başarılı doldurma — görsel geri bildirim
      doldurulanHighlight(element);
      rapor.doldurulan++;
      rapor.detaylar.push({
        id: eslestirme.id,
        durum: "dolduruldu",
        deger: String(deger).substring(0, 30), // İlk 30 karakter (gizlilik)
      });
    } catch (hata) {
      console.error(`[StajDoldurucu] Doldurma hatası (${eslestirme.id}):`, hata);
      rapor.hatali++;
      rapor.detaylar.push({
        id: eslestirme.id,
        durum: "hata",
        sebep: hata.message,
      });
    }
  }

  console.log(
    `[StajDoldurucu] Doldurma tamamlandı: ${rapor.doldurulan} dolduruldu, ${rapor.atlanan} atlandı, ${rapor.hatali} hata.`
  );

  return rapor;
}


// ============================================================
// ALAN TİPİNE GÖRE DOLDURMA FONKSİYONLARI
// ============================================================

/**
 * Text input veya textarea doldur (React/Vue uyumlu)
 *
 * Bu fonksiyon hem normal HTML formlarında hem de
 * React/Vue/Angular gibi framework'lerin kontrol ettiği
 * input'larda çalışır.
 *
 * Neden bu kadar adım var?
 * - element.value = "x" → React bunu görmez
 * - Native setter kullanmak → React'ın kendi setter'ını atlar
 * - Event dispatch → React state'ini günceller
 * - focus/blur → bazı validasyon'lar focus/blur'da çalışır
 *
 * @param {HTMLInputElement|HTMLTextAreaElement} element
 * @param {string} deger - Yazılacak değer
 */
function textDoldur(element, deger) {
  // Adım 1: Element'e fokuslan
  // Bazı siteler focus olmadan yapılan değişiklikleri reddeder
  element.focus();

  // Adım 2: Native setter ile değeri yaz
  // Object.getOwnPropertyDescriptor() → bir property'nin
  // orijinal tanımını (descriptor) getirir.
  //
  // Neden HTMLInputElement.prototype?
  // React, input elementinin value setter'ını override eder.
  // Biz React'ın setter'ını değil, tarayıcının GERÇEK setter'ını istiyoruz.
  // prototype'tan aldığımız setter her zaman orijinaldir.
  //
  // .set → property'nin setter fonksiyonu
  // .call(element, deger) → setter'ı bu element üzerinde çağır
  const inputProto = element.tagName === "TEXTAREA"
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;

  const nativeSetter = Object.getOwnPropertyDescriptor(inputProto, "value")?.set;

  if (nativeSetter) {
    // Native setter var — React/Vue uyumlu yol
    nativeSetter.call(element, deger);
  } else {
    // Fallback — eski tarayıcılar veya özel elementler için
    element.value = deger;
  }

  // Adım 3: Event'leri tetikle
  // React "input" event'ini, jQuery "change" event'ini dinler
  // İkisini de tetikliyoruz — hangisi geçerliyse o yakalar
  //
  // bubbles: true → event parent elementlere de ulaşır
  // (React genelde form seviyesinde dinler — bubbling şart)
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));

  // Adım 4: Fokusdan çık
  // blur event'i bazı validasyonları tetikler
  // (mesela "bu alan boş bırakılamaz" kontrolü)
  element.blur();
}

/**
 * Select (dropdown) doldur
 *
 * Profildeki değer ile select'teki option'ları eşleştirmemiz lazım.
 * Problem: profilde "zorunlu" yazıyor ama option'da "Zorunlu Staj" olabilir.
 * Çözüm: Normalize edip fuzzy matching yapıyoruz.
 *
 * @param {HTMLSelectElement} element
 * @param {string} deger - Profildeki değer
 * @param {Array} secenekler - Extractor'dan gelen seçenek listesi
 */
function selectDoldur(element, deger, secenekler) {
  const normalDeger = normalize(String(deger));

  // Strateji 1: Value ile tam eşleşme
  // Bazen profildeki değer direkt option value'sudur
  for (const option of element.options) {
    if (normalize(option.value) === normalDeger) {
      element.value = option.value;
      element.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
  }

  // Strateji 2: Text ile tam eşleşme
  // Option'ın görünen metni profil değerine eşit mi?
  for (const option of element.options) {
    if (normalize(option.textContent) === normalDeger) {
      element.value = option.value;
      element.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
  }

  // Strateji 3: Fuzzy matching (içerme kontrolü)
  // "zorunlu" → "zorunlu staj" içinde geçiyor → eşleşme!
  // En uzun eşleşmeyi bul (daha spesifik = daha doğru)
  let enIyiOption = null;
  let enUzunEslestirme = 0;

  for (const option of element.options) {
    // Boş value'lu option'ları atla ("Seçiniz..." gibi)
    if (!option.value) continue;

    const normalText = normalize(option.textContent);
    const normalValue = normalize(option.value);

    // Profil değeri option'ın içinde geçiyor mu?
    if (normalText.includes(normalDeger) || normalValue.includes(normalDeger)) {
      // Eşleşme uzunluğu — daha uzun = daha spesifik
      const uzunluk = normalDeger.length;
      if (uzunluk > enUzunEslestirme) {
        enUzunEslestirme = uzunluk;
        enIyiOption = option;
      }
    }

    // Tersi: option'ın metni profil değerinin içinde geçiyor mu?
    if (normalDeger.includes(normalText) && normalText.length > 1) {
      if (normalText.length > enUzunEslestirme) {
        enUzunEslestirme = normalText.length;
        enIyiOption = option;
      }
    }
  }

  if (enIyiOption) {
    element.value = enIyiOption.value;
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }

  // Hiçbir eşleşme bulunamadı — alanı değiştirme
  console.warn(
    `[StajDoldurucu] Select eşleştirilemedi: "${deger}" →`,
    Array.from(element.options).map((o) => o.textContent)
  );
}

/**
 * Tarih input'u doldur
 *
 * HTML date input'u "yyyy-mm-dd" formatı bekler.
 * Profildeki değer farklı formatta olabilir:
 * "15/03/2002", "2002-03-15", "15.03.2002" vb.
 *
 * @param {HTMLInputElement} element
 * @param {string} deger - Profildeki tarih değeri
 */
function tarihDoldur(element, deger) {
  // Değeri yyyy-mm-dd formatına çevir
  let formatli = deger;

  // dd/mm/yyyy veya dd.mm.yyyy formatıysa → çevir
  // Regex: 2 rakam / ayraç / 2 rakam / ayraç / 4 rakam
  const ddmmyyyy = deger.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (ddmmyyyy) {
    // ddmmyyyy[1]=gün, [2]=ay, [3]=yıl
    const gun = ddmmyyyy[1].padStart(2, "0"); // "5" → "05"
    const ay = ddmmyyyy[2].padStart(2, "0");
    const yil = ddmmyyyy[3];
    formatli = `${yil}-${ay}-${gun}`;
  }

  // yyyy-mm-dd formatı zaten doğruysa olduğu gibi kullan
  // Native setter ile yaz
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set;

  if (setter) {
    setter.call(element, formatli);
  } else {
    element.value = formatli;
  }

  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}


// ============================================================
// DOSYA INJECT (File Input Doldurma)
// ============================================================

/**
 * File input'a dosya inject et
 *
 * Base64 olarak storage'da saklanan dosyayı alıp
 * file input'a "kullanıcı seçmiş gibi" yerleştirir.
 *
 * DataTransfer API kullanıyoruz — normalde sürükle-bırak için
 * olan bu API'yi "dosya seçimi simüle etmek" için kullanıyoruz.
 *
 * @param {HTMLInputElement} fileInput - type="file" olan input
 * @param {Object} belgeBilgisi - storage'dan gelen belge objesi
 *   { ad: "cv.pdf", tur: "application/pdf", veri: "data:...;base64,..." }
 * @returns {boolean} - Başarılı mı?
 */
export async function dosyaInjectEt(fileInput, belgeBilgisi) {
  try {
    // Adım 1: Base64 data URL'i binary'ye çevir
    // fetch() data URL'leri de okuyabilir — base64'ü çözer
    // response.blob() → binary veri (Blob objesi)
    const response = await fetch(belgeBilgisi.veri);
    const blob = await response.blob();

    // Adım 2: Blob'dan File objesi oluştur
    // File, Blob'un isimli versiyonu
    // İsim ve tip bilgisi form gönderiminde önemli
    const dosya = new File([blob], belgeBilgisi.ad, {
      type: belgeBilgisi.tur,
    });

    // Adım 3: DataTransfer ile dosya listesi oluştur
    // DataTransfer → sürükle-bırak olaylarında veri taşıyan obje
    // Biz bunu file input'a dosya atamak için kullanıyoruz
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(dosya);

    // Adım 4: File input'un files özelliğine ata
    // files = FileList — normalde salt okunur
    // ama DataTransfer.files ile üzerine yazılabilir
    fileInput.files = dataTransfer.files;

    // Adım 5: Change event tetikle
    // Dosya seçildiğinde "change" event'i tetiklenir
    // Bunu manuel tetikliyoruz ki site dosyanın seçildiğini anlasın
    fileInput.dispatchEvent(new Event("change", { bubbles: true }));
    // Bazı siteler "input" event'ini de dinler
    fileInput.dispatchEvent(new Event("input", { bubbles: true }));

    console.log(`[StajDoldurucu] Dosya inject edildi: ${belgeBilgisi.ad}`);
    return true;
  } catch (hata) {
    console.error("[StajDoldurucu] Dosya inject hatası:", hata);
    return false;
  }
}


// ============================================================
// GÖRSEL GERİ BİLDİRİM
// ============================================================

/**
 * Doldurulan alana kısa bir highlight animasyonu ver
 *
 * Kullanıcı hangi alanların doldurulduğunu görsün diye
 * alanın arka planını kısa bir süre yeşile boyuyoruz.
 * Bu hem UX hem de hata ayıklama için çok faydalı.
 *
 * @param {HTMLElement} element - Highlight verilecek element
 */
function doldurulanHighlight(element) {
  // Mevcut stili sakla (animasyon bittikten sonra geri koyacağız)
  const oncekiArkaplan = element.style.backgroundColor;
  const oncekiGecis = element.style.transition;

  // Yeşil arka plan + yumuşak geçiş
  element.style.transition = "background-color 0.3s ease";
  element.style.backgroundColor = "#dcfce7"; // Açık yeşil

  // 800ms sonra eski haline döndür
  setTimeout(() => {
    element.style.backgroundColor = oncekiArkaplan || "";
    // Geçiş animasyonu bittikten sonra transition'ı da kaldır
    setTimeout(() => {
      element.style.transition = oncekiGecis || "";
    }, 300);
  }, 800);
}


// ============================================================
// YARDIMCI FONKSİYONLAR
// ============================================================

/**
 * Belirli bir süre bekle (ms)
 *
 * Alanlar arası kısa bekleme için kullanılır.
 * Promise döndürür — await ile kullanılır.
 *
 * Neden setTimeout'u Promise ile sarıyoruz?
 * await sadece Promise ile çalışır.
 * setTimeout Promise döndürmez — biz sarmalıyoruz.
 *
 * @param {number} ms - Milisaniye cinsinden bekleme süresi
 */
function bekle(ms) {
  return new Promise((coz) => setTimeout(coz, ms));
}
