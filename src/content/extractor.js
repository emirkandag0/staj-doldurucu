// ============================================================
// content/extractor.js — Form Alanı Bilgi Çıkarıcı
// ============================================================
//
// BU DOSYA NE YAPAR?
// scanner.js'in bulduğu her form alanı için:
// "Bu alan ne soruyor?" sorusuna cevap arar.
//
// Bir input'un ne sorduğunu anlamak için 6 kaynağa bakar:
// 1. <label for="id"> elementi (en güvenilir)
// 2. Sarmalayan <label> elementi
// 3. placeholder attribute
// 4. name attribute
// 5. id attribute
// 6. aria-label / aria-labelledby
// 7. Yakın çevredeki metin (son çare)
//
// Tüm kaynaklardan toplanan metinleri birleştirir
// ve matcher.js'e göndermek için tek bir string üretir.
// ============================================================

/**
 * Tek bir form alanı için tüm bilgileri çıkar
 *
 * Bu fonksiyon bir HTML elementini alır ve onun hakkında
 * bildiğimiz her şeyi bir objeye toplar.
 *
 * @param {HTMLElement} element - Bir input, select veya textarea
 * @param {number} index - Sıra numarası (benzersiz ID için)
 * @returns {Object} - { id, label, tip, element, ... }
 */
export function alanBilgisiCikar(element, index) {
  // ---- Temel bilgiler ----
  // element.id        → HTML id attribute: <input id="adSoyad">
  // element.type      → Input tipi: "text", "email", "date", "file" vb.
  // element.tagName   → Element türü: "INPUT", "SELECT", "TEXTAREA"
  // element.name      → Form gönderiminde kullanılan isim: <input name="ad">

  const benzersizId = element.id || element.name || `alan_${index}`;
  const tip = element.type || element.tagName.toLowerCase();

  // ---- Label metnini bul (6 farklı kaynaktan) ----
  let labelMetni = labelBul(element);

  // ---- BUNU EKLE: File input'lar için accept attribute'unu ipucu olarak kullan ----
  if (!labelMetni && tip === "file" && element.accept) {
    // accept="application/pdf" → "pdf belgesi"
    // accept="image/*,image/png,image/jpeg" → "fotograf"
    const accept = element.accept.toLowerCase();
    if (accept.includes("pdf")) {
      labelMetni = "pdf belgesi yukle";
    } else if (accept.includes("image")) {
      labelMetni = "fotograf yukle";
    } else {
      labelMetni = "dosya yukle";
    }
  }
  // ---- EKLEME SONU ----

  // ---- Mevcut değer (varsa) ----
  // Bazı alanlar önceden dolu olabilir (autofill, varsayılan değer)
  const mevcutDeger = element.value || "";

  return {
    // Benzersiz tanımlayıcı — popup'ta ve doldurma sırasında
    // bu alanı bulmak için kullanılır
    id: benzersizId,

    // Label metni — matcher.js bu metni analiz edecek
    // Örnek: "Adınız ve Soyadınız", "TC Kimlik No"
    label: labelMetni,

    // Input tipi — eşleştirmede ipucu olarak kullanılır
    // "email" tipli input büyük ihtimalle eposta alanıdır
    // "date" tipli input büyük ihtimalle tarih alanıdır
    tip: tip,

    // HTML element referansı — doldurma sırasında doğrudan
    // bu elemente erişmek için saklıyoruz
    // NOT: Bu referans mesajla gönderilemez (serialize edilemez)
    // Sadece content script içinde kullanılır
    element: element,

    // name attribute — bazı siteler burada anlamlı isim kullanır
    // Örnek: name="ogrenci_no", name="tc_kimlik"
    name: element.name || "",

    // Mevcut değer — zaten doluysa tekrar doldurmayız
    mevcutDeger: mevcutDeger,

    // Alan select (dropdown) ise seçenekleri de al
    // Faz 6'da select doldururken seçenek eşleştirme yapmamız lazım
    secenekler: tip === "select-one" ? selectSecenekleriAl(element) : [],
  };
}

/**
 * Birden fazla alan için toplu bilgi çıkarma
 *
 * scanner.js'in döndürdüğü element dizisini alır,
 * her biri için bilgi çıkarır ve sonuç dizisi döndürür.
 *
 * @param {HTMLElement[]} elementler - Form elementleri
 * @returns {Object[]} - Her alan için bilgi objesi
 */
export function topluBilgiCikar(elementler) {
  return elementler.map((element, index) => alanBilgisiCikar(element, index));
}


// ============================================================
// LABEL BULMA STRATEJİLERİ (Öncelik sırasıyla)
// ============================================================

/**
 * Bir form alanının label metnini bul
 *
 * 7 farklı stratejiyi sırayla dener.
 * İlk bulunan anlamlı sonucu döndürür.
 * Hiçbiri bulunamazsa boş string döner.
 *
 * @param {HTMLElement} element
 * @returns {string} - Bulunan label metni
 */
function labelBul(element) {
  // Her stratejiyi sırayla dene, ilk anlamlı sonucu al
  const stratejiler = [
    () => forLabelBul(element),          // 1. <label for="id">
    () => sarmalayanLabelBul(element),   // 2. Sarmalayan <label>
    () => ariaLabelBul(element),         // 3. aria-label / aria-labelledby
    () => placeholderBul(element),       // 4. placeholder
    () => nameIdBul(element),            // 5. name veya id
    () => yakinMetinBul(element),        // 6. Yakın çevredeki metin
  ];

  for (const strateji of stratejiler) {
    const sonuc = strateji();
    // Anlamlı sonuç = en az 2 karakter, sadece boşluk değil
    if (sonuc && sonuc.trim().length >= 2) {
      return sonuc.trim();
    }
  }

  // Hiçbir şey bulunamadıysa boş string
  return "";
}

/**
 * Strateji 1: <label for="id"> ile bağlı label'ı bul
 *
 * HTML standardında label ve input şöyle bağlanır:
 * <label for="adSoyad">Ad Soyad</label>
 * <input id="adSoyad">
 *
 * label'ın "for" değeri input'un "id" değeriyle eşleşir.
 * En güvenilir yöntem çünkü geliştiricinin bilinçli bağlaması.
 *
 * @param {HTMLElement} element
 * @returns {string|null}
 */
function forLabelBul(element) {
  // Element'in id'si yoksa for-label bulunamaz
  if (!element.id) return null;

  // document.querySelector() ile for="elemanId" olan label'ı ara
  // CSS selector: label[for="adSoyad"]
  // Escape: id içinde özel karakter olabilir, CSS.escape ile güvenli hale getir
  try {
    const label = document.querySelector(`label[for="${CSS.escape(element.id)}"]`);
    return label ? label.textContent : null;
  } catch {
    // CSS.escape desteklenmiyorsa veya id geçersizse
    return null;
  }
}

/**
 * Strateji 2: Input'u saran <label> elementini bul
 *
 * Bazı siteler label'ı input'un etrafına sarar:
 * <label>
 *   Ad Soyad
 *   <input type="text">
 * </label>
 *
 * Bu durumda for attribute'u gerekmez — DOM hiyerarşisi bağlantıyı kurar.
 *
 * element.closest("label") → elementten yukarı doğru çıkarak
 * ilk <label> atasını bulur. Yoksa null döner.
 *
 * @param {HTMLElement} element
 * @returns {string|null}
 */
function sarmalayanLabelBul(element) {
  // closest() → elementten yukarı doğru DOM ağacında çık,
  // CSS selector ile eşleşen ilk atayı bul
  const label = element.closest("label");

  if (!label) return null;

  // Label'ın metin içeriğini al AMA input'un kendi metnini çıkar
  // Çünkü label.textContent hem label metnini hem input value'sunu içerir
  //
  // Klonlama yaparak input'ları çıkarıyoruz:
  // 1. Label'ı klonla (kopyasını al)
  // 2. Kopyadaki input/select/textarea'ları sil
  // 3. Kalan metin = saf label metni
  const klon = label.cloneNode(true); // true = alt elementleri de klonla
  klon.querySelectorAll("input, select, textarea").forEach((el) => el.remove());

  return klon.textContent || null;
}

/**
 * Strateji 3: ARIA erişilebilirlik label'ını bul
 *
 * ARIA = Accessible Rich Internet Applications
 * Görme engelli kullanıcılar için ekran okuyucuların
 * kullandığı etiketleme sistemi. İki yolu var:
 *
 * a) aria-label="Telefon numarası" → direkt metin
 * b) aria-labelledby="labelId" → başka bir elementin id'si
 *
 * @param {HTMLElement} element
 * @returns {string|null}
 */
function ariaLabelBul(element) {
  // Önce aria-label dene (direkt metin)
  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel;

  // Sonra aria-labelledby dene (başka elemente referans)
  const labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    // labelledBy birden fazla id içerebilir (boşlukla ayrılmış)
    const metinler = labelledBy
      .split(" ")
      .map((id) => {
        const el = document.getElementById(id);
        return el ? el.textContent : "";
      })
      .filter(Boolean);

    if (metinler.length > 0) return metinler.join(" ");
  }

  // title attribute de bir ipucu olabilir
  const title = element.getAttribute("title");
  if (title) return title;

  return null;
}

/**
 * Strateji 4: Placeholder metnini al
 *
 * <input placeholder="Adınızı giriniz">
 * Placeholder genelde alanın ne istediğinin kısa açıklaması.
 *
 * @param {HTMLElement} element
 * @returns {string|null}
 */
function placeholderBul(element) {
  return element.placeholder || null;
}

/**
 * Strateji 5: name veya id attribute'unu kullan
 *
 * Geliştiriciler genelde anlamlı isimler verir:
 * name="ogrenci_no", id="tcKimlik", name="email_address"
 *
 * Alt çizgi ve camelCase'i boşluğa çeviriyoruz ki
 * matcher.js bunları keyword olarak tanıyabilsin.
 * "ogrenci_no" → "ogrenci no"
 * "tcKimlik" → "tc Kimlik"
 *
 * @param {HTMLElement} element
 * @returns {string|null}
 */
function nameIdBul(element) {
  const ham = element.name || element.id || null;
  if (!ham) return null;

  // React/framework generated ID'leri filtrele
  if (/^:r[0-9a-z]+:$/i.test(ham)) return null;
  if (/^rc-[0-9]/.test(ham)) return null;
  if (/^[a-f0-9]{8,}$/i.test(ham)) return null;
  if (/^input[_-]?[0-9]+$/.test(ham)) return null;

  // Programatik isimleri okunabilir metne çevir:
  // camelCase → boşluklu:  "adSoyad" → "ad Soyad"
  // snake_case → boşluklu: "ad_soyad" → "ad soyad"
  // kebab-case → boşluklu: "ad-soyad" → "ad soyad"
  return ham
    .replace(/([a-z])([A-Z])/g, "$1 $2")  // camelCase → boşluk
    .replace(/[_-]/g, " ")                  // alt çizgi ve tire → boşluk
    .replace(/\s+/g, " ")                   // çoklu boşluk temizle
    .trim();
}

/**
 * Strateji 6: Yakın çevredeki metni bul (son çare)
 *
 * Hiçbir label bağlantısı yoksa, input'un hemen öncesindeki
 * veya üstündeki metne bakarız.
 *
 * Bu en az güvenilir yöntem — yanlış metin yakalayabilir.
 * Ama hiç yoktan iyidir.
 *
 * Nerede kullanılır?
 * Bazı siteler <table> içinde form kurar:
 * <tr>
 *   <td>Ad Soyad</td>     ← bu metni yakalamak istiyoruz
 *   <td><input></td>
 * </tr>
 *
 * @param {HTMLElement} element
 * @returns {string|null}
 */
function yakinMetinBul(element) {
  const oncekiKardes = element.previousElementSibling;
  if (oncekiKardes) {
    const metin = temizMetinAl(oncekiKardes);
    if (metin) return metin;
  }

  const ebeveyn = element.parentElement;
  if (ebeveyn) {
    const metin = ebeveyninMetniniBul(ebeveyn, element);
    if (metin) return metin;
  }

  let ata = ebeveyn;
  for (let seviye = 0; seviye < 5 && ata; seviye++) {
    ata = ata.parentElement;
    if (!ata) break;
    const baslik = ataBasligiBul(ata, element);
    if (baslik) return baslik;
  }

  const td = element.closest("td, th");
  if (td) {
    const oncekiHucre = td.previousElementSibling;
    if (oncekiHucre) {
      const metin = temizMetinAl(oncekiHucre);
      if (metin) return metin;
    }
  }

  return null;
}

function ataBasligiBul(ata, hedef) {
  const heading = ata.querySelector("h1, h2, h3, h4, h5, h6, [role='heading']");
  if (heading) {
    if (!heading.contains(hedef)) {
      const metin = heading.textContent?.trim();
      if (metin && metin.length >= 2 && metin.length <= 200) {
        return metin;
      }
    }
  }

  if (ata.hasAttribute("data-params") || ata.hasAttribute("data-item-id")) {
    const ilkMetin = ilkAnlamliMetinBul(ata, hedef);
    if (ilkMetin) return ilkMetin;
  }

  if (ata.children.length > 20) return null;
  if (["BODY", "HTML", "MAIN", "SECTION"].includes(ata.tagName)) return null;

  return ilkAnlamliMetinBul(ata, hedef);
}

function ilkAnlamliMetinBul(konteyner, haricTut) {
  for (const cocuk of konteyner.children) {
    if (cocuk === haricTut || cocuk.contains(haricTut)) continue;
    if (cocuk.querySelector("input, select, textarea")) continue;

    const metin = cocuk.textContent?.trim();
    if (!metin || metin.length < 2 || metin.length > 200) continue;

    const kucukMetin = metin.toLowerCase();
    if (
      kucukMetin.includes("sürükleyin") ||
      kucukMetin.includes("drag") ||
      kucukMetin.includes("drop") ||
      kucukMetin.includes("browse") ||
      kucukMetin === "veya" ||
      kucukMetin === "or"
    ) continue;

    return metin;
  }
  return null;
}

function ebeveyninMetniniBul(ebeveyn, haricTut) {
  for (const cocuk of ebeveyn.children) {
    if (
      cocuk !== haricTut &&
      !cocuk.contains(haricTut) &&
      !["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(cocuk.tagName)
    ) {
      const metin = temizMetinAl(cocuk);
      if (metin) return metin;
    }
  }
  return null;
}

function temizMetinAl(el) {
  const metin = el.textContent?.trim();
  if (!metin || metin.length < 2 || metin.length > 200) return null;
  if (/^:r[0-9a-z]+:$/i.test(metin)) return null;
  return metin;
}


// ============================================================
// YARDIMCI FONKSİYONLAR
// ============================================================

/**
 * Select elementinin seçeneklerini listele
 *
 * Faz 6'da select doldururken hangi option'ı seçeceğimize
 * karar vermemiz lazım. Bunun için seçenekleri bilmemiz gerekir.
 *
 * @param {HTMLSelectElement} selectElement
 * @returns {Array<{deger: string, metin: string}>}
 */
function selectSecenekleriAl(selectElement) {
  return Array.from(selectElement.options).map((option) => ({
    deger: option.value,          // option'ın value attribute'u
    metin: option.textContent.trim(), // Kullanıcının gördüğü metin
  }));
}
