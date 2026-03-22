# Database — StajDoldurucu v1.0.0

## Genel Bakış

StajDoldurucu bir arka uç veritabanı kullanmaz. Tüm veriler **tarayıcının yerel deposunda** (`chrome.storage.local` ve `chrome.storage.session`) saklanır. Kişisel veri asla bir sunucuya gönderilmez.

---

## Depolama Türleri

| Tür | Kapsam | Kullanım |
|-----|--------|---------|
| `chrome.storage.local` | Kalıcı (tarayıcı kapansa da durur) | Şifreli profil, belgeler |
| `chrome.storage.session` | Oturum bazlı (tarayıcı kapanınca silinir) | API anahtarı (geçici) |

---

## Depolama Anahtarları

| Anahtar | Tür | Şifreli | İçerik |
|---------|-----|---------|--------|
| `stajdoldurucu_profil` | local | **Evet** | Kullanıcı profil verisi |
| `stajdoldurucu_dogrulama` | local | **Evet** | Şifre doğrulama test string'i |
| `stajdoldurucu_belgeler` | local | **Hayır** | Yüklenen dosyalar (base64) |
| `stajdoldurucu_ayarlar` | local | **Hayır** | Uygulama ayarları |
| `stajdoldurucu_api_key` | session/local | **Hayır** | Claude API anahtarı |

---

## Veri Şemaları

### 1. Profil Verisi (`stajdoldurucu_profil`)

Depolamaya kaydedilen şifreli kapsayıcı:

```javascript
{
  sifreliVeri: string,   // AES-GCM şifreli + Base64 kodlanmış JSON
  tuz: string,           // PBKDF2 tuzu (16 byte, Base64)
  iv: string             // AES-GCM IV (12 byte, Base64)
}
```

Çözüldükten sonra ortaya çıkan profil nesnesi:

```javascript
{
  // Kişisel Bilgiler
  adSoyad:       string,   // Tam ad ve soyad
  tcKimlik:      string,   // TC Kimlik Numarası (11 hane)
  dogumTarihi:   string,   // Doğum tarihi (YYYY-MM-DD)
  cinsiyet:      string,   // "Erkek" | "Kadın"
  kanGrubu:      string,   // Kan grubu (opsiyonel)

  // İletişim Bilgileri
  telefon:       string,   // Telefon numarası
  eposta:        string,   // E-posta adresi
  adres:         string,   // Sokak adresi
  sehir:         string,   // Şehir
  ilce:          string,   // İlçe

  // Eğitim Bilgileri
  universite:    string,   // Üniversite adı
  fakulte:       string,   // Fakülte adı
  bolum:         string,   // Bölüm adı
  sinif:         string,   // Sınıf / Yıl
  ogrenciNo:     string,   // Öğrenci numarası
  gpa:           string,   // Not ortalaması (GPA)
  danisman:      string,   // Danışman adı (opsiyonel)

  // Staj Bilgileri
  stajTuru:      string,   // Staj türü (zorunlu/gönüllü)
  stajDonemi:    string,   // Staj dönemi (yaz/kış)
  sgkNo:         string,   // SGK numarası (opsiyonel)

  // Belge Referansları (null — belgeler ayrı saklanır)
  cv:            null,
  transkript:    null,
  fotograf:      null
}
```

---

### 2. Şifre Doğrulama (`stajdoldurucu_dogrulama`)

```javascript
{
  sifreliVeri: string,   // "dogrulama_testi" string'inin şifreli hali
  tuz: string,
  iv: string
}
```

> **Amaç:** Kullanıcının şifresini gerçek profilini çözmeden doğrulamak için kullanılır.

---

### 3. Belgeler (`stajdoldurucu_belgeler`)

```javascript
{
  "cv": {
    ad:    string,   // Dosya adı (örn. "ozgecmis.pdf")
    tur:   string,   // MIME türü (örn. "application/pdf")
    boyut: number,   // Bayt cinsinden boyut
    veri:  string,   // "data:application/pdf;base64,JVBERi0x..." formatında
    tarih: string    // ISO 8601 yükleme zaman damgası
  },
  "transkript": {
    ad:    string,
    tur:   string,
    boyut: number,
    veri:  string,   // "data:image/jpeg;base64,..." veya PDF
    tarih: string
  },
  "fotograf": {
    ad:    string,
    tur:   string,   // "image/jpeg" | "image/png"
    boyut: number,
    veri:  string,   // "data:image/jpeg;base64,..."
    tarih: string
  }
}
```

> **Not:** Belgeler şifreli değildir. Boyut ve hassasiyet düzeyi göz önüne alındığında gelecekte şifreleme düşünülebilir.

---

### 4. Alan Eşleştirme Sonuçları (Geçici — Bellekte)

```javascript
// Tarama sırasında oluşturulur, depolanmaz
{
  id:           string,   // Benzersiz alan tanımlayıcısı
  label:        string,   // Form alanının etiket metni
  tip:          string,   // "text" | "email" | "date" | "select" | "file" | "tel"
  eslestirme: {
    profilAlani: string,  // Eşleşen profil anahtarı (örn. "adSoyad")
    skor:        number,  // Güven skoru 0–100
    guven:       string,  // "yuksek" (80-100) | "orta" (50-79) | "dusuk" (1-49) | "yok" (0)
    kategori:    string,  // "kisisel" | "egitim" | "staj" | "iletisim" | "ai"
    oncelik:     number,  // Çakışma çözümü için öncelik
    belgeTuru:   string | null  // Belge alanıysa: "cv" | "transkript" | "fotograf"
  },
  tumEslesmeler: Array,   // Açılır seçim için en iyi 3 alternatif
  mevcutDeger:   string,  // Mevcut alan değeri
  secenekler:    Array    // <select> varsa mevcut seçenekler
}
```

---

### 5. Anahtar Kelime Sözlüğü (Statik — `keywords.js`)

```javascript
SOZLUK = {
  adSoyad: {
    profilAlani: "adSoyad",
    keywords: ["ad soyad", "adi soyadi", "full name", "isim soyisim", ...],
    kategori: "kisisel",
    oncelik: 10
  },
  tcKimlik: {
    profilAlani: "tcKimlik",
    keywords: ["tc kimlik", "tc no", "identity number", "kimlik numarasi", ...],
    kategori: "kisisel",
    oncelik: 10
  },
  // ... toplam 242 kural
}
```

**Kapsanan Alan Kategorileri:**

| Kategori | Alanlar |
|----------|---------|
| `kisisel` | adSoyad, tcKimlik, dogumTarihi, cinsiyet, kanGrubu |
| `iletisim` | telefon, eposta, adres, sehir, ilce |
| `egitim` | universite, fakulte, bolum, sinif, ogrenciNo, gpa, danisman |
| `staj` | stajTuru, stajDonemi, sgkNo |
| `belgeler` | cv, transkript, fotograf |

---

## Depolama Kuralları

### Şifreleme Kuralları

1. **Tüm kişisel profil verisi şifreli depolanmalıdır** — asla düz metin olarak depolamayın
2. **Şifreleme algoritması:** AES-GCM 256-bit
3. **Anahtar türetme:** PBKDF2-SHA256, 100.000 iterasyon
4. **Her kayıt işleminde** yeni tuz (salt) ve IV oluşturulur
5. **API anahtarı** "kalıcı" mod seçilmediği sürece session storage'da tutulur

### Boyut Sınırları

| Veri Türü | Tavsiye Edilen Boyut |
|-----------|---------------------|
| Tek profil | < 10 KB (şifreli) |
| CV belgesi | < 5 MB (base64) |
| Transkript | < 5 MB (base64) |
| Fotoğraf | < 2 MB (base64) |
| Toplam depolama | < 15 MB (chrome.storage.local sınırı) |

### CRUD İşlemleri (`storage.js`)

| Fonksiyon | Açıklama |
|-----------|---------|
| `profilOlustur(profilVerisi, password)` | Yeni şifreli profil yaz |
| `profilOku(password)` | Profil çöz ve oku |
| `profilGuncelle(yeniProfil, password)` | Mevcut profili güncelle |
| `profilSil()` | Tüm profil verisini sil |
| `profilVarMi()` | Profil var mı kontrol et |
| `belgeKaydet(tur, belge)` | Dosya kaydet (cv/transkript/fotograf) |
| `belgeOku(tur)` | Belge oku |
| `belgeSil(tur)` | Belge sil |
| `belgeleriListele()` | Tüm belge meta verisini listele |

### Veri Bütünlüğü Kuralları

1. **Şifre doğrulama** — Profili okumadan önce her zaman şifreyi doğrulayın
2. **Atomik güncellemeler** — Profil güncelleme başarısız olursa eski veri korunur
3. **Belge referansları** — Profildeki `cv/transkript/fotograf` alanları her zaman `null`'dur; gerçek dosyalar ayrı `belgeler` nesnesinde saklanır
4. **Eşleştirme sonuçları** — Geçicidir, saklanmaz; her tarama sonrasında yeniden oluşturulur

---

## Veri Gizliliği Kuralları

1. **Sıfır arka uç** — Hiçbir kişisel veri sunucuya gönderilmez
2. **Claude API** — Yalnızca form alanı etiket metni gönderilir, kişisel bilgi asla gönderilmez
3. **İzolasyon** — Content script diğer sekmelerin verilerine erişemez
4. **Silme işlemi** — `profilSil()` tüm anahtarları chrome.storage'dan temizler
