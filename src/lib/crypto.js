// ============================================================
// lib/crypto.js — Şifreleme ve Şifre Çözme Modülü
// ============================================================
//
// BU DOSYA NE YAPAR?
// Kullanıcının profil verisini (TC, isim, adres vb.) şifreler
// ve chrome.storage'a yazmadan önce okunaksız hale getirir.
// Böylece birisi storage verilerine ulaşsa bile
// şifre (master password) olmadan okuyamaz.
//
// KULLANILAN TEKNOLOJİ: Web Crypto API
// - Tarayıcının yerleşik şifreleme motoru
// - Harici kütüphane gerektirmez (güvenlik artısı!)
// - AES-GCM algoritması kullanır (banka düzeyinde güvenlik)
//
// ŞİFRELEME AKIŞI:
// 1. Kullanıcıdan bir master password al
// 2. Password'den kriptografik anahtar türet (PBKDF2)
// 3. Bu anahtarla veriyi şifrele (AES-GCM)
// 4. Şifreli veriyi + tuz (salt) + iv değerini birlikte sakla
//
// ÇÖZme AKIŞI:
// 1. Aynı master password'ü al
// 2. Saklanan tuz ile aynı anahtarı yeniden türet
// 3. Saklanan iv ile veriyi çöz
// ============================================================

// ---- Sabit Değerler ----
// Bu değerler şifreleme algoritmasının parametreleri.
// Değiştirilirse eski şifrelenmiş veriler okunamaz olur!

// PBKDF2 iterasyon sayısı — password'den anahtar türetirken
// kaç kez hash'leme yapılacağı. Yüksek sayı = daha güvenli
// ama daha yavaş. 100.000 güncel standart.
// Neden yavaş olması iyi? Çünkü saldırgan brute force
// denerse her deneme 100.000 iterasyon sürer → çok yavaşlar.
const ITERASYON_SAYISI = 100_000;

// AES anahtar uzunluğu (bit cinsinden)
// 256 bit = en güçlü AES seviyesi
const ANAHTAR_UZUNLUGU = 256;

// Tuz (salt) uzunluğu (byte cinsinden)
// Tuz nedir? Her şifrelemede rastgele üretilen bir değer.
// Aynı password ile bile her seferinde farklı sonuç üretir.
// Bu, "rainbow table" saldırılarını engeller.
const TUZ_UZUNLUGU = 16;

// IV (Initialization Vector) uzunluğu (byte cinsinden)
// AES-GCM'de her şifrelemede benzersiz olmalı.
// Tekrar kullanılırsa güvenlik kırılır!
const IV_UZUNLUGU = 12;


// ============================================================
// YARDIMCI FONKSİYONLAR
// ============================================================

/**
 * Metin → Uint8Array (byte dizisi) dönüştürücü
 *
 * Neden gerekli?
 * Web Crypto API metin ile değil, byte dizileri (Uint8Array) ile çalışır.
 * "Merhaba" → [77, 101, 114, 104, 97, 98, 97] gibi.
 * TextEncoder bu dönüşümü UTF-8 formatında yapar.
 *
 * @param {string} metin - Dönüştürülecek metin
 * @returns {Uint8Array} - Byte dizisi
 */
function metniByteaDonustur(metin) {
  return new TextEncoder().encode(metin);
}

/**
 * Uint8Array (byte dizisi) → Metin dönüştürücü
 *
 * Şifre çözme sonrası byte dizisini tekrar okunabilir
 * metne çevirir. Yukarıdakinin tersi.
 *
 * @param {Uint8Array} byteDizisi - Dönüştürülecek byte dizisi
 * @returns {string} - Okunabilir metin
 */
function byteDizisindenMetnedonustur(byteDizisi) {
  return new TextDecoder().decode(byteDizisi);
}

/**
 * Uint8Array → Base64 string dönüştürücü
 *
 * Neden gerekli?
 * Şifreli veri binary (byte dizisi) formatında.
 * Ama JSON içinde saklamak için string olması lazım.
 * Base64, binary veriyi güvenli ASCII string'e çevirir.
 *
 * Örnek: [72, 101, 108] → "SGVs"
 *
 * @param {Uint8Array} byteDizisi
 * @returns {string} Base64 kodlanmış string
 */
function bytedenBase64e(byteDizisi) {
  // Byte dizisini tek tek karakterlere çevir, birleştir
  // String.fromCharCode(72) → "H", fromCharCode(101) → "e" gibi
  const binaryString = Array.from(byteDizisi)
    .map((byte) => String.fromCharCode(byte))
    .join("");

  // btoa() = Binary TO Ascii — tarayıcının yerleşik base64 kodlayıcısı
  return btoa(binaryString);
}

/**
 * Base64 string → Uint8Array dönüştürücü
 *
 * Yukarıdakinin tersi. Storage'dan okunan base64 string'i
 * tekrar byte dizisine çevirir ki şifre çözme işlemi yapılsın.
 *
 * @param {string} base64String
 * @returns {Uint8Array}
 */
function base64denByteaDonustur(base64String) {
  // atob() = Ascii TO Binary — base64'ü çözer
  const binaryString = atob(base64String);

  // Her karakterin ASCII kodunu al, byte dizisi oluştur
  return Uint8Array.from(binaryString, (karakter) => karakter.charCodeAt(0));
}


// ============================================================
// ANA FONKSİYONLAR
// ============================================================

/**
 * Password'den kriptografik anahtar türet (PBKDF2)
 *
 * NEDEN DİREKT PASSWORD KULLANMIYORUZ?
 * Kullanıcı "1234" gibi zayıf bir password girebilir.
 * PBKDF2 bunu 100.000 kez hash'leyerek güçlü bir anahtara dönüştürür.
 * Sonuçta "1234" → 256 bitlik kriptografik anahtar olur.
 *
 * PBKDF2'nin tam adı: Password-Based Key Derivation Function 2
 *
 * @param {string} password - Kullanıcının master password'ü
 * @param {Uint8Array} tuz - Rastgele tuz değeri (16 byte)
 * @returns {Promise<CryptoKey>} - AES-GCM için kullanılacak anahtar
 */
async function anahtarTuret(password, tuz) {
  // Adım 1: Password'ü "ham anahtar materyali"ne çevir
  // Bu henüz gerçek bir anahtar değil — sadece password'ün byte hali
  // "raw" formatı = düz byte dizisi olarak al
  const hamMateryal = await crypto.subtle.importKey(
    "raw",                          // Format: düz byte dizisi
    metniByteaDonustur(password),   // Password'ü byte'a çevir
    "PBKDF2",                       // Bu materyali PBKDF2 için kullanacağız
    false,                          // extractable: false = anahtar dışarı çıkarılamaz
    ["deriveKey"]                   // Bu materyalle sadece anahtar türetebiliriz
  );

  // Adım 2: Ham materyalden gerçek AES anahtarı türet
  // Bu adım kasıtlı olarak yavaştır (100.000 iterasyon)
  const anahtar = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",              // Türetme algoritması
      salt: tuz,                    // Her şifrelemede farklı tuz
      iterations: ITERASYON_SAYISI, // 100.000 kez hash'le
      hash: "SHA-256",             // Her iterasyonda SHA-256 kullan
    },
    hamMateryal,                    // Yukarıda oluşturduğumuz materyal
    {
      name: "AES-GCM",            // Sonuç anahtar AES-GCM için olacak
      length: ANAHTAR_UZUNLUGU,   // 256 bit anahtar
    },
    false,                          // extractable: false
    ["encrypt", "decrypt"]          // Bu anahtarla şifreleme ve çözme yapılabilir
  );

  return anahtar;
}

/**
 * VERİ ŞİFRELE
 *
 * Ana şifreleme fonksiyonu. Profil verisini alır,
 * AES-GCM ile şifreler, sonucu storage'a yazılabilir
 * bir obje olarak döndürür.
 *
 * @param {string} metin - Şifrelenecek metin (genellikle JSON.stringify edilmiş profil)
 * @param {string} password - Kullanıcının master password'ü
 * @returns {Promise<Object>} - { sifreliVeri, tuz, iv } — hepsi base64 string
 */
export async function sifrele(metin, password) {
  // 1. Rastgele tuz üret
  // crypto.getRandomValues() → kriptografik olarak güvenli rastgele sayı üretir
  // Math.random()'dan ÇOK daha güvenli — Math.random tahmin edilebilir,
  // crypto.getRandomValues() tahmin edilemez
  const tuz = crypto.getRandomValues(new Uint8Array(TUZ_UZUNLUGU));

  // 2. Rastgele IV (Initialization Vector) üret
  // Her şifreleme işleminde benzersiz olmalı
  // Aynı anahtar + aynı IV kullanılırsa güvenlik kırılır!
  const iv = crypto.getRandomValues(new Uint8Array(IV_UZUNLUGU));

  // 3. Password + tuz'dan anahtar türet
  const anahtar = await anahtarTuret(password, tuz);

  // 4. Metni şifrele
  // AES-GCM hem şifreler hem de veri bütünlüğünü doğrular
  // (verinin değiştirilmediğini garanti eder)
  const sifreliBuffer = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",  // Şifreleme algoritması
      iv: iv,            // Initialization Vector
    },
    anahtar,             // Türettiğimiz anahtar
    metniByteaDonustur(metin) // Şifrelenecek veri (byte dizisi olarak)
  );

  // 5. Sonuçları base64 string'e çevir (JSON'da saklanabilmesi için)
  return {
    sifreliVeri: bytedenBase64e(new Uint8Array(sifreliBuffer)),
    tuz: bytedenBase64e(tuz),
    iv: bytedenBase64e(iv),
  };
}

/**
 * ŞİFRE ÇÖZ
 *
 * Şifrelenmiş veriyi geri çözer. Doğru password girilmezse
 * hata fırlatır (DOMException: operation-specific reason).
 *
 * @param {Object} sifreliObje - { sifreliVeri, tuz, iv } — hepsi base64 string
 * @param {string} password - Kullanıcının master password'ü
 * @returns {Promise<string>} - Çözülmüş metin (JSON string)
 * @throws {Error} - Password yanlışsa veya veri bozulmuşsa hata fırlatır
 */
export async function sifreCoz(sifreliObje, password) {
  // 1. Base64 string'leri tekrar byte dizisine çevir
  const tuz = base64denByteaDonustur(sifreliObje.tuz);
  const iv = base64denByteaDonustur(sifreliObje.iv);
  const sifreliVeri = base64denByteaDonustur(sifreliObje.sifreliVeri);

  // 2. Aynı password + aynı tuz → aynı anahtar
  // Bu, matematiksel olarak garantidir:
  // aynı girdi → aynı çıktı (deterministik)
  const anahtar = await anahtarTuret(password, tuz);

  // 3. Şifreyi çöz
  // Yanlış password → anahtar farklı olur → çözme başarısız olur
  // Bu durumda tarayıcı bir DOMException fırlatır
  try {
    const cozulmusBuffer = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: iv,
      },
      anahtar,
      sifreliVeri
    );

    // 4. Byte dizisini tekrar metne çevir
    return byteDizisindenMetnedonustur(new Uint8Array(cozulmusBuffer));
  } catch (hata) {
    // Password yanlışsa veya veri bozulmuşsa buraya düşer
    throw new Error("Şifre çözme başarısız — password yanlış veya veri bozulmuş olabilir.");
  }
}

/**
 * PASSWORD DOĞRULAMA TESTİ
 *
 * Verilen password'ün doğru olup olmadığını test eder.
 * Küçük bir test verisini şifrele/çöz yaparak kontrol eder.
 * Options sayfasında "password değiştir" özelliği için kullanılacak.
 *
 * @param {string} password - Test edilecek password
 * @param {Object} sifreliTest - Daha önce şifrelenmiş test verisi
 * @returns {Promise<boolean>} - Password doğru mu?
 */
export async function passwordDogruMu(password, sifreliTest) {
  try {
    await sifreCoz(sifreliTest, password);
    return true; // Çözme başarılı → password doğru
  } catch {
    return false; // Çözme başarısız → password yanlış
  }
}
