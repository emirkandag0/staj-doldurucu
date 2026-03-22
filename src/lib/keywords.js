// ============================================================
// lib/keywords.js — Türkçe Alan Eşleştirme Sözlüğü
// ============================================================
//
// BU DOSYA NE YAPAR?
// Staj formlarındaki input label'larını profil alanlarıyla
// eşleştirmek için kullanılan "çeviri sözlüğü".
//
// NASIL ÇALIŞIR?
// Her profil alanı (adSoyad, tcKimlik, vb.) için
// o alanı ifade edebilecek TÜM olası label varyasyonlarını
// listeliyoruz. "Ad Soyad", "Adınız", "İsim", "Name"
// hepsi → adSoyad alanına işaret eder.
//
// YENİ ALAN EKLEMEK İÇİN:
// Sözlüğe yeni bir obje eklemen yeterli:
//   kanGrubu: {
//     profilAlani: "kanGrubu",
//     keywords: ["kan grubu", "blood type", "kan", "rh"],
//     kategori: "kisisel",
//   }
//
// KATEGORİLER:
// Her alan bir kategoriye ait — bu, ileride Options sayfasında
// alanları gruplamak ve hata ayıklamada hangi bölümde sorun
// olduğunu anlamak için kullanılacak.
// ============================================================

/**
 * SÖZLÜK YAPISI
 *
 * Her kayıt şu formatta:
 * {
 *   profilAlani: string   → Profil objesindeki alan adı (storage'daki key)
 *   keywords: string[]    → Bu alanı ifade eden tüm olası label'lar
 *   kategori: string      → "kisisel" | "egitim" | "staj" | "iletisim"
 *   oncelik: number       → Eşleşme çakışmasında hangisi kazanır (yüksek = öncelikli)
 * }
 *
 * KEYWORD YAZMA KURALLARI:
 * 1. Hep küçük harf yaz (normalizasyon zaten küçük harfe çevirir)
 * 2. Türkçe karaktersiz yaz (ü→u, ş→s, ö→o, ç→c, ğ→g, ı→i)
 *    Çünkü normalizasyon bu dönüşümü yapar
 * 3. Kısa ve uzun varyasyonları ekle ("tel" ve "telefon numarasi" gibi)
 * 4. İngilizce karşılıkları da ekle (bazı formlar İngilizce)
 */
export const SOZLUK = {

  // ============================================================
  // KİŞİSEL BİLGİLER
  // ============================================================

  adSoyad: {
    profilAlani: "adSoyad",
    keywords: [
      // Türkçe varyasyonlar
      "ad soyad",
      "adi soyadi",
      "adiniz soyadiniz",
      "ad ve soyad",
      "adi ve soyadi",
      "adiniz ve soyadiniz",
      "isim soyisim",
      "isim",
      "isminiz",
      "tam ad",
      "tam adi",
      // Kısaltmalar
      "ad",
      "adi",
      "soyad",
      "soyadi",
      "soyadiniz",
      "adiniz",
      // İngilizce
      "full name",
      "name",
      "first name",
      "surname",
      "last name",
      "fullname",
    ],
    kategori: "kisisel",
    oncelik: 10, // Yüksek öncelik — en sık karşılaşılan alan
  },

  tcKimlik: {
    profilAlani: "tcKimlik",
    keywords: [
      // Türkçe varyasyonlar
      "tc kimlik",
      "tc kimlik no",
      "tc kimlik numarasi",
      "tc no",
      "tckn",
      "tc",
      "kimlik no",
      "kimlik numarasi",
      "kimlik numara",
      "vatandaslik no",
      "vatandaslik numarasi",
      "t.c. kimlik",
      "t.c. no",
      "t.c.",
      // İngilizce
      "identity number",
      "national id",
      "id number",
      "identity no",
    ],
    kategori: "kisisel",
    oncelik: 10,
  },

  dogumTarihi: {
    profilAlani: "dogumTarihi",
    keywords: [
      "dogum tarihi",
      "dogum tar",
      "d tarihi",
      "dogum",
      "dogum gunu",
      "dtarihi",
      // İngilizce
      "date of birth",
      "birth date",
      "birthday",
      "dob",
      "born",
    ],
    kategori: "kisisel",
    oncelik: 8,
  },

  cinsiyet: {
    profilAlani: "cinsiyet",
    keywords: [
      "cinsiyet",
      "cinsiyetiniz",
      "gender",
      "sex",
    ],
    kategori: "kisisel",
    oncelik: 5,
  },

  // ============================================================
  // İLETİŞİM BİLGİLERİ
  // ============================================================

  telefon: {
    profilAlani: "telefon",
    keywords: [
      "telefon",
      "telefon no",
      "telefon numarasi",
      "tel",
      "tel no",
      "cep telefonu",
      "cep tel",
      "cep no",
      "gsm",
      "gsm no",
      "mobil",
      "iletisim numarasi",
      "telefonunuz",
      // İngilizce
      "phone",
      "phone number",
      "mobile",
      "mobile phone",
      "cell",
      "cell phone",
      "contact number",
    ],
    kategori: "iletisim",
    oncelik: 8,
  },

  eposta: {
    profilAlani: "eposta",
    keywords: [
      "e-posta",
      "eposta",
      "e posta",
      "e-posta adresi",
      "eposta adresi",
      "mail",
      "mail adresi",
      "elektronik posta",
      "e-mail",
      // İngilizce
      "email",
      "email address",
      "e-mail address",
    ],
    kategori: "iletisim",
    oncelik: 9, // E-posta çok yaygın
  },

  adres: {
    profilAlani: "adres",
    keywords: [
      "adres",
      "adresiniz",
      "acik adres",
      "ev adresi",
      "ikamet adresi",
      "ikamet",
      "yasadigi yer",
      "oturma adresi",
      // İngilizce
      "address",
      "home address",
      "residence",
      "street address",
    ],
    kategori: "iletisim",
    oncelik: 6,
  },

  sehir: {
    profilAlani: "sehir",
    keywords: [
      "sehir",
      "il",
      "iliniz",
      "sehriniz",
      // İngilizce
      "city",
      "province",
    ],
    kategori: "iletisim",
    oncelik: 5,
  },

  ilce: {
    profilAlani: "ilce",
    keywords: [
      "ilce",
      "ilceniz",
      "ilce adi",
      // İngilizce
      "district",
      "county",
    ],
    kategori: "iletisim",
    oncelik: 5,
  },

  // ============================================================
  // EĞİTİM BİLGİLERİ
  // ============================================================

  universite: {
    profilAlani: "universite",
    keywords: [
      "universite",
      "universite adi",
      "universteniz",
      "okul",
      "okul adi",
      "okulunuz",
      "kurum",
      "kurum adi",
      "egitim kurumu",
      "yuksekogretim",
      // İngilizce
      "university",
      "university name",
      "institution",
      "school",
      "college",
    ],
    kategori: "egitim",
    oncelik: 8,
  },

  fakulte: {
    profilAlani: "fakulte",
    keywords: [
      "fakulte",
      "fakulte adi",
      "fakulteniz",
      // İngilizce
      "faculty",
      "faculty name",
    ],
    kategori: "egitim",
    oncelik: 7,
  },

  bolum: {
    profilAlani: "bolum",
    keywords: [
      "bolum",
      "bolum adi",
      "bolumunuz",
      "program",
      "program adi",
      "ana bilim dali",
      "anabilim dali",
      // İngilizce
      "department",
      "department name",
      "major",
      "program name",
    ],
    kategori: "egitim",
    oncelik: 8,
  },

  sinif: {
    profilAlani: "sinif",
    keywords: [
      "sinif",
      "sinifi",
      "sinifiniz",
      "sinif duzeyi",
      "kacinci sinif",
      // İngilizce
      "class",
      "grade",
      "year",
      "class year",
    ],
    kategori: "egitim",
    oncelik: 5,
  },

  ogrenciNo: {
    profilAlani: "ogrenciNo",
    keywords: [
      "ogrenci no",
      "ogrenci numarasi",
      "ogrenci numara",
      "ogr no",
      "okul no",
      "okul numarasi",
      "numara",
      "sicil no",
      "sicil numarasi",
      // İngilizce
      "student id",
      "student number",
      "student no",
      "enrollment number",
      "registration number",
    ],
    kategori: "egitim",
    oncelik: 7,
  },

  gpa: {
    profilAlani: "gpa",
    keywords: [
      "gpa",
      "gno",
      "gano",
      "agno",
      "not ortalamasi",
      "genel not ortalamasi",
      "akademik ortalama",
      "ortalama",
      "basari ortalamasi",
      // İngilizce
      "grade point average",
      "grade average",
      "cumulative gpa",
      "cgpa",
    ],
    kategori: "egitim",
    oncelik: 6,
  },

  danisman: {
    profilAlani: "danisman",
    keywords: [
      "danisman",
      "danismani",
      "danisman adi",
      "staj danismani",
      "ogretim uyesi",
      "akademik danisman",
      "hoca",
      // İngilizce
      "advisor",
      "adviser",
      "supervisor",
      "academic advisor",
      "mentor",
    ],
    kategori: "egitim",
    oncelik: 7,
  },

  // ============================================================
  // STAJ BİLGİLERİ
  // ============================================================

  stajTuru: {
    profilAlani: "stajTuru",
    keywords: [
      "staj turu",
      "staj tipi",
      "staj cesidi",
      "staj turunu",
      "staj sekli",
      // İngilizce
      "internship type",
      "type of internship",
      "training type",
    ],
    kategori: "staj",
    oncelik: 7,
  },

  stajDonemi: {
    profilAlani: "stajDonemi",
    keywords: [
      "staj donemi",
      "staj suresi",
      "staj tarihi",
      "staj baslangic",
      "staj bitis",
      "donem",
      // İngilizce
      "internship period",
      "training period",
      "internship duration",
    ],
    kategori: "staj",
    oncelik: 6,
  },

  sgkNo: {
    profilAlani: "sgkNo",
    keywords: [
      "sgk",
      "sgk no",
      "sgk numarasi",
      "sgk sicil",
      "sgk sicil no",
      "sigorta no",
      "sigorta numarasi",
      "sosyal guvenlik",
      "sosyal guvenlik no",
      // İngilizce
      "social security",
      "social security number",
      "ssn",
      "insurance number",
    ],
    kategori: "staj",
    oncelik: 7,
  },

  // ============================================================
  // BELGE ALANLARI (File input'lar için)
  // ============================================================
  // Bu alanlar file input'ları tanımak için kullanılacak (Faz 6)

  cv: {
    profilAlani: "cv",
    keywords: [
      "cv",
      "ozgecmis",
      "resume",
      "curriculum vitae",
      "cv yukle",
      "ozgecmis yukle",
      "cv dosyasi",
    ],
    kategori: "belge",
    oncelik: 8,
    belgeTuru: "cv", // Faz 6'da dosya eşleştirme için
  },

  transkript: {
    profilAlani: "transkript",
    keywords: [
      "transkript",
      "not dokumu",
      "not belgesi",
      "transcript",
      "akademik belge",
      "transkript yukle",
    ],
    kategori: "belge",
    oncelik: 8,
    belgeTuru: "transkript",
  },

  fotograf: {
    profilAlani: "fotograf",
    keywords: [
      "fotograf",
      "foto",
      "resim",
      "vesikalik",
      "vesikalik fotograf",
      "profil resmi",
      "photo",
      "picture",
      "profile photo",
    ],
    kategori: "belge",
    oncelik: 7,
    belgeTuru: "fotograf",
  },
};

/**
 * Kategorilere göre sözlüğü filtrele
 *
 * Neden gerekli?
 * Popup'ta sadece belirli bir kategorinin sonuçlarını
 * göstermek isteyebiliriz. Veya debug ederken
 * "eğitim alanları doğru eşleşiyor mu?" diye test edebiliriz.
 *
 * @param {string} kategori - "kisisel" | "egitim" | "staj" | "iletisim" | "belge"
 * @returns {Object} - Filtrelenmiş sözlük
 */
export function kategoriFiltrele(kategori) {
  const sonuc = {};
  for (const [anahtar, deger] of Object.entries(SOZLUK)) {
    if (deger.kategori === kategori) {
      sonuc[anahtar] = deger;
    }
  }
  return sonuc;
}

/**
 * Tüm keyword'lerin düz listesini ver
 *
 * Debug ve test için kullanışlı.
 * Toplam kaç keyword var, hangileri tekrar ediyor görebilirsin.
 *
 * @returns {{ toplam: number, alanSayisi: number }}
 */
export function sozlukIstatistik() {
  let toplamKeyword = 0;
  const alanSayisi = Object.keys(SOZLUK).length;

  for (const deger of Object.values(SOZLUK)) {
    toplamKeyword += deger.keywords.length;
  }

  return { toplamKeyword, alanSayisi };
}
