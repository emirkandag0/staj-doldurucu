// ============================================================
// content/scanner.js — DOM Form Alanı Tarayıcısı
// ============================================================
//
// BU DOSYA NE YAPAR?
// Kullanıcının açtığı web sayfasındaki TÜM form alanlarını
// (input, select, textarea, file) bulur ve listeler.
//
// NEDEN AYRI MODÜL?
// scanner.js sadece "bul" der — ne olduğunu anlamaz.
// Anlamak extractor.js'in, eşleştirmek matcher.js'in işi.
// Her modül tek bir sorumluluğa sahip.
//
// ZORLUKLAR:
// 1. Bazı siteler alanları geç yükler (React, Vue, Angular)
//    → Sayfa yüklendikten sonra biraz beklemek gerekebilir
// 2. Bazı alanlar gizli (hidden) veya görünmez (display:none)
//    → Bunları filtrelememiz lazım — dolduramazsın
// 3. Bazı siteler Shadow DOM kullanır
//    → Normal querySelector ile erişilemez
// ============================================================

/**
 * Sayfadaki tüm doldurulabilir form alanlarını bul
 *
 * Bu fonksiyon sayfanın DOM'unu tarar ve doldurulabilecek
 * her form alanını bir dizi olarak döndürür.
 *
 * querySelectorAll() kullanıyoruz — CSS selector ile
 * eşleşen TÜM elementleri döndürür.
 *
 * "input, select, textarea" → bu üç element türünü ara
 * Virgül = VEYA anlamına gelir (CSS'te olduğu gibi)
 *
 * @returns {HTMLElement[]} - Bulunan form elementleri dizisi
 */
export function formAlanlariniBul() {
  // ---- Adım 1: Ana DOM'dan alanları topla ----
  // document.querySelectorAll() → CSS selector ile eşleşen elementleri bul
  // Sonuç NodeList döner (dizi benzeri ama dizi değil)
  // Array.from() ile gerçek diziye çeviriyoruz
  // Neden? Dizi metodları (filter, map, forEach) kullanabilmek için
  const selectorler = [
    "input",     // Text, email, password, date, number vb.
    "select",    // Dropdown menüler
    "textarea",  // Çok satırlı metin alanları
  ].join(", "); // "input, select, textarea"

  let alanlar = Array.from(document.querySelectorAll(selectorler));

  // ---- Adım 2: Shadow DOM'ları da tara ----
  // Shadow DOM nedir?
  // Bazı web bileşenleri kendi "gölge DOM"larını oluşturur.
  // Normal querySelector bunların içini göremez.
  // Ama shadowRoot özelliği ile erişebiliriz.
  //
  // Örnek: Bazı üniversite OBS portalleri web component kullanır
  const shadowHostlar = document.querySelectorAll("*");
  for (const host of shadowHostlar) {
    // shadowRoot varsa ve açıksa (open mode) içini tara
    if (host.shadowRoot) {
      const shadowAlanlar = host.shadowRoot.querySelectorAll(selectorler);
      alanlar = alanlar.concat(Array.from(shadowAlanlar));
    }
  }

  // ---- Adım 3: Doldurulmaması gereken alanları filtrele ----
  const filtrelenmis = alanlar.filter((alan) => {
    // Gizli alanları atla (type="hidden")
    // Bu alanlar genelde CSRF token, session ID gibi
    // otomatik değerler tutar — dokunulmamalı
    if (alan.type === "hidden") return false;

    // Submit ve button alanlarını atla
    // Bunlar tıklanabilir, doldurulabilir değil
    if (alan.type === "submit" || alan.type === "button") return false;

    // Checkbox ve radio'ları şimdilik atla
    // (Faz 6'da eklenebilir)
    if (alan.type === "checkbox" || alan.type === "radio") return false;

    // Devre dışı bırakılmış alanları atla
    // disabled = true → kullanıcı da dolduramaz
    if (alan.disabled) return false;

    // Salt okunur alanları atla
    // readonly = true → değer değiştirilemez
    if (alan.readOnly) return false;

    // Görünmez alanları atla
    // offsetParent === null → element ekranda görünmüyor
    // (display:none veya visibility:hidden)
    // NOT: position:fixed elementler için offsetParent null olabilir
    // ama form alanları genelde fixed olmaz
    if (!alan.offsetParent && alan.type !== "file") return false;

    return true; // Bu alan doldurulabilir
  });

  console.log(
    `[StajDoldurucu Scanner] ${alanlar.length} alan bulundu, ${filtrelenmis.length} tanesi doldurulabilir.`
  );

  return filtrelenmis;
}

/**
 * Sayfada form var mı hızlı kontrol
 *
 * Popup'ın "bu sayfada form var mı?" sorusuna
 * hızlı cevap vermek için. Tam tarama yapmadan
 * sadece varlık kontrolü yapar.
 *
 * Neden ayrı fonksiyon?
 * Tam tarama biraz zaman alabilir (büyük sayfalarda).
 * Bu fonksiyon sadece "var/yok" der — çok hızlı.
 *
 * @returns {boolean}
 */
export function sayfadaFormVarMi() {
  // form elementi veya en az 2 input varsa form var sayıyoruz
  const formlar = document.querySelectorAll("form");
  const inputlar = document.querySelectorAll("input:not([type='hidden'])");

  return formlar.length > 0 || inputlar.length >= 2;
}
