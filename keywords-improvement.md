# Keyword Geliştirme Çalışması — StajDoldurucu

## Mevcut Durum

| Metrik | Değer |
|--------|-------|
| Mevcut alan sayısı | 16 |
| Mevcut keyword sayısı | ~180 |
| Kapsanan kategoriler | kisisel, iletisim, egitim, staj, belge |

---

## Sorunlu Mevcut Keywordler (Düzeltilmesi Gereken)

### 1. Çok Genel / Yanlış Pozitif Riski Taşıyan

```js
// ogrenciNo
"numara"          // Çok genel → telefon, TC, fatura numarasıyla çakışır
"sicil no"        // → sgkNo ile de çakışır

// sinif
"year"            // İngilizce formlarda mezuniyet yılı, doğum yılı ile çakışır
"class"           // Ders, sınıf odası gibi anlamlara da gelir

// adSoyad
"ad"              // Tek başına çok kısa → "ad alanı", "adres" gibi şeyleri tetikler
"adi"             // Benzer sorun

// dogumTarihi
"born"            // Çok kısa — "born in", "born at" bağlamını kaçırır

// universite
"kurum"           // Şirket formlarında işveren kurumu ile çakışır
```

**Öneri:** Bu keywordleri listeden çıkar veya `oncelik` değerini 3'e düşür.

---

### 2. Eksik Türkçe Varyasyonlar (Mevcut Alanlara Ekle)

#### adSoyad
```js
"stajyerin adi soyadı",
"ogrencinin adi soyadı",
"adı soyadı",          // Türkçe doğal yazım
"ad soyadı",
"isim soyisim",
"calısanın adi soyadı",
```

#### tcKimlik
```js
"nufus cuzdani no",
"nufus no",
"kimlik seri no",
"tc vatandaslik",
"tckimlik",            // Bitişik yazım
```

#### dogumTarihi
```js
"dogum gun",
"dogum ay yil",
"d.tarihi",
"dt",                  // Kısaltma (dikkatli kullan, kısa)
"birth",               // "birth date" yerine kısa form
```

#### cinsiyet (çok az keyword var!)
```js
"bay bayan",
"erkek kadin",
"cins",
"cinsiyet bilgisi",
"male female",
"m f",                 // İngilizce kısaltma
```

#### telefon
```js
"ev telefonu",
"is telefonu",
"yedek telefon",
"iletisim no",
"dahili",
"whatsapp",
"telefon 1",
"birincil telefon",
```

#### adres
```js
"acik adresiniz",
"tam adres",
"posta adresi",
"tebligat adresi",
"ikametgah",
"ikamet yeri",
"kaldigi yer",
"yasamakta oldugu yer",
```

#### sehir
```js
"yasadigi sehir",
"yasadigi il",
"ikamet ili",
"ikametgah ili",
"il adi",
"town",
"region",
```

#### ilce
```js
"semt",
"ilce adi",
"yasadigi ilce",
"district name",
```

#### universite
```js
"okudugu universite",
"kayitli oldugu universite",
"mezun oldugu universite",
"yuksekokul",
"meslek yuksekokulu",
"myo",
"technical university",
```

#### bolum
```js
"lisans programi",
"onlisans programi",
"kayitli oldugu bolum",
"okunan bolum",
"dal",
"uzmanlik",
"spec",
"specialty",
```

#### sinif
```js
"ogrenim yili",
"kacinci yil",
"1. sinif 2. sinif",
"birinci sinif",
"ikinci sinif",
"ucuncu sinif",
"dorduncu sinif",
"grade level",
"academic year",
"study year",
```

#### ogrenciNo
```js
"ogrenci kimlik no",
"ogr. no",
"ogr no.",
"universite no",
"kayit no",
"matrikul no",          // Bazı üniversiteler kullanır
"matrikul numarasi",
"id",                   // Dikkatli — çok genel
```

#### gpa
```js
"vize ortalamasi",
"genel basari notu",
"not ortalaman",
"aritmetik ortalama",
"4 uzerinden gpa",
"100 uzerinden not",
"gpa puani",
"akademik basari",
```

#### stajTuru
```js
"staj kategorisi",
"zorunlu staj mi",
"gonullu staj mi",
"staj cinsi",
"training category",
"mandatory optional",
```

#### stajDonemi
```js
"staj yili",
"staj tarihi araligi",
"pratik egitim donemi",
"uygulama donemi",
"internship term",
"training semester",
```

#### sgkNo
```js
"sgk tescil no",
"sigorta sicil no",
"prim odeme no",
"is yeri sgk",
```

#### cv
```js
"cv dosyasi yukle",
"ozgecmis dosyasi",
"cv belgesi",
"basvuru dosyasi",
"application cv",
"upload cv",
"upload resume",
```

#### transkript
```js
"not cizelgesi",
"notlar belgesi",
"onaylı transkript",
"resmi transkript",
"akademik not belgesi",
"grade transcript",
"official transcript",
```

#### fotograf
```j
"vesikalik resim",
"biyometrik fotograf",
"vesika fotografi",
"kimlik fotografı",
"yuz fotografı",
"passport photo",
"id photo",
"headshot",
```

---

## Yeni Alan Önerileri (Profiles'a Eklenecek)

Bu alanları hem `profil` objesine hem `keywords.js`'e eklemek gerekiyor.

### Öncelik 1 — Çok Sık Görülen

#### `dogumYeri`
```js
dogumYeri: {
  profilAlani: "dogumYeri",
  keywords: [
    "dogum yeri",
    "dogdugu yer",
    "nufusa kayitli oldugu yer",
    "memleket",
    "dogdugu sehir",
    "birth place",
    "place of birth",
    "city of birth",
    "hometown",
  ],
  kategori: "kisisel",
  oncelik: 7,
},
```

#### `kanGrubu`
```js
kanGrubu: {
  profilAlani: "kanGrubu",
  keywords: [
    "kan grubu",
    "kan tipi",
    "rh faktoru",
    "kan grubu ve rh",
    "blood type",
    "blood group",
    "rh factor",
  ],
  kategori: "kisisel",
  oncelik: 5,
},
```

#### `stajBaslangic`
```js
stajBaslangic: {
  profilAlani: "stajBaslangic",
  keywords: [
    "staj baslangic tarihi",
    "staja baslangic",
    "staja baslama tarihi",
    "staj baslangici",
    "internship start date",
    "start date",
    "baslangic tarihi",
    "pratik baslangic",
  ],
  kategori: "staj",
  oncelik: 8,
},
```

#### `stajBitis`
```js
stajBitis: {
  profilAlani: "stajBitis",
  keywords: [
    "staj bitis tarihi",
    "staj bitis",
    "stajdan cikis tarihi",
    "internship end date",
    "end date",
    "bitis tarihi",
    "pratik bitis",
    "completion date",
  ],
  kategori: "staj",
  oncelik: 8,
},
```

#### `stajGunSayisi`
```js
stajGunSayisi: {
  profilAlani: "stajGunSayisi",
  keywords: [
    "staj gun sayisi",
    "staj suresi gun",
    "kac gun staj",
    "toplam staj gunu",
    "calisma gunu",
    "is gunu sayisi",
    "internship days",
    "working days",
    "duration in days",
    "number of days",
  ],
  kategori: "staj",
  oncelik: 7,
},
```

---

### Öncelik 2 — Sık Görülen

#### `sirketAdi` (Staj yapılan yer)
```js
sirketAdi: {
  profilAlani: "sirketAdi",
  keywords: [
    "isyeri adi",
    "sirket adi",
    "firma adi",
    "staj yapilacak kurum",
    "staj yapilan yer",
    "staj yeri",
    "isletme adi",
    "company name",
    "employer",
    "organization name",
    "workplace",
  ],
  kategori: "staj",
  oncelik: 8,
},
```

#### `sirketAdres` (Staj yeri adresi)
```js
sirketAdres: {
  profilAlani: "sirketAdres",
  keywords: [
    "isyeri adresi",
    "sirket adresi",
    "staj yeri adresi",
    "kurum adresi",
    "firma adresi",
    "company address",
    "employer address",
    "workplace address",
  ],
  kategori: "staj",
  oncelik: 7,
},
```

#### `postaKodu`
```js
postaKodu: {
  profilAlani: "postaKodu",
  keywords: [
    "posta kodu",
    "zip kodu",
    "zip",
    "zip code",
    "postal code",
    "postcode",
  ],
  kategori: "iletisim",
  oncelik: 5,
},
```

#### `uyruk`
```js
uyruk: {
  profilAlani: "uyruk",
  keywords: [
    "uyruk",
    "milliyet",
    "vatandaslik",
    "ulke vatandasligi",
    "nationality",
    "citizenship",
    "country of citizenship",
  ],
  kategori: "kisisel",
  oncelik: 6,
},
```

---

### Öncelik 3 — Bazen Görülen

#### `medeniDurum`
```js
medeniDurum: {
  profilAlani: "medeniDurum",
  keywords: [
    "medeni durum",
    "medeni hal",
    "bekar evli",
    "marital status",
    "civil status",
  ],
  kategori: "kisisel",
  oncelik: 4,
},
```

#### `anneAdi`
```js
anneAdi: {
  profilAlani: "anneAdi",
  keywords: [
    "anne adi",
    "annesinin adi",
    "anne ismi",
    "annenizin adi",
    "mother name",
    "mother's name",
    "ana adi",
  ],
  kategori: "kisisel",
  oncelik: 5,
},
```

#### `babaAdi`
```js
babaAdi: {
  profilAlani: "babaAdi",
  keywords: [
    "baba adi",
    "babasinin adi",
    "baba ismi",
    "babanizin adi",
    "father name",
    "father's name",
  ],
  kategori: "kisisel",
  oncelik: 5,
},
```

#### `iban`
```js
iban: {
  profilAlani: "iban",
  keywords: [
    "iban",
    "iban no",
    "banka hesap no",
    "banka hesap numarasi",
    "hesap numarasi",
    "tr iban",
    "bank account",
    "bank account number",
    "account number",
  ],
  kategori: "staj",
  oncelik: 6,
},
```

#### `mezuniyetTarihi`
```js
mezuniyetTarihi: {
  profilAlani: "mezuniyetTarihi",
  keywords: [
    "mezuniyet tarihi",
    "mezun tarihi",
    "mezun olma tarihi",
    "graduation date",
    "expected graduation",
    "tahmini mezuniyet",
    "beklenen mezuniyet",
    "bitirme tarihi",
  ],
  kategori: "egitim",
  oncelik: 6,
},
```

---

## Senaryo Bazlı Boşluk Analizi

### Senaryo A: Kariyer Platformları (Kariyer.net, LinkedIn Easy Apply)
| Form Alanı | Mevcut Durum | Öneri |
|-----------|-------------|-------|
| "Pozisyon başvurusu" | Eşleşmiyor | stajTuru'na ekle: "pozisyon", "basvurulan pozisyon" |
| "Başlangıç tarihi" | Kısmen (stajDonemi) | Yeni alan: `stajBaslangic` |
| "İş yeri / Şirket" | Yok | Yeni alan: `sirketAdi` |
| "Ücret beklentisi" | Gerekmiyor | Atla |

### Senaryo B: Üniversite Portalları (UYAP, üniversite kendi sistemi)
| Form Alanı | Mevcut Durum | Öneri |
|-----------|-------------|-------|
| "Öğrenim Şekli" | Yok | stajTuru'na ekle: "ogretim sekli", "uzaktan yuz yuze" |
| "Staj Gün Sayısı" | Yok | Yeni alan: `stajGunSayisi` |
| "Sigorta Türü" | Kısmen (sgkNo) | sgkNo'ya ekle: "sigorta turu", "sgk zorunlu" |
| "Belge No / Yazı No" | Yok | Atla (kuruma özgü) |

### Senaryo C: Devlet Kurumu / Kamu Başvuruları
| Form Alanı | Mevcut Durum | Öneri |
|-----------|-------------|-------|
| "Nüfus Cüzdanı Seri No" | Kısmen (tcKimlik) | tcKimlik'e ekle: "nufus cuzdani seri" |
| "İkametgah Belgesi" | Yok | Belge olarak ekle: `ikametgah` |
| "Pasaport No" | Yok | Düşük öncelik, eklenebilir |
| "Anne/Baba Adı" | Yok | Yeni alanlar: `anneAdi`, `babaAdi` |
| "Doğum Yeri" | Yok | Yeni alan: `dogumYeri` |

### Senaryo D: Yabancı Şirket / İngilizce Formlar
| Form Alanı | Mevcut Durum | Öneri |
|-----------|-------------|-------|
| "Given Name" | Yok | adSoyad'a ekle: "given name", "first name only" |
| "Family Name" | Kısmen | adSoyad'a ekle: "family name" |
| "Postal Code" | Yok | Yeni alan: `postaKodu` |
| "Country" | Yok | uyruk'a ekle: "country", "country of origin" |
| "Start Date" | Yok | stajBaslangic'a dahil |
| "End Date" | Yok | stajBitis'e dahil |

### Senaryo E: Bankacılık / Maaş Formu
| Form Alanı | Mevcut Durum | Öneri |
|-----------|-------------|-------|
| "IBAN" | Yok | Yeni alan: `iban` |
| "Banka Şubesi" | Yok | Düşük öncelik |
| "Hesap Sahibi" | adSoyad ile örtüşür | Ek keyword: "hesap sahibi adi" |

---

## Uygulama Planı

### Aşama 1 — keywords.js'e Ekle (Kod değişikliği)
1. Mevcut alanlara eksik Türkçe varyasyonlar ekle (~40 keyword)
2. Yanlış pozitif riski taşıyan keywordleri kaldır (5 adet)

### Aşama 2 — Yeni Alanlar (Hem storage.js hem keywords.js hem Options.svelte)
**Yüksek öncelik:**
- `dogumYeri`, `kanGrubu`
- `stajBaslangic`, `stajBitis`, `stajGunSayisi`
- `sirketAdi`, `sirketAdres`

**Orta öncelik:**
- `postaKodu`, `uyruk`, `iban`
- `mezuniyetTarihi`

**Düşük öncelik:**
- `medeniDurum`, `anneAdi`, `babaAdi`

### Aşama 3 — Test
Her yeni keyword için gerçek form örnekleriyle eşleştirme testi yap:
1. Kariyer.net staj başvurusu
2. Üniversite staj portalı
3. İngilizce şirket formu

---

## Özet İstatistik (Hedef)

| Kategori | Mevcut Alan | Hedef Alan | Mevcut KW | Hedef KW |
|----------|------------|-----------|----------|---------|
| kisisel | 4 | 8 | ~45 | ~90 |
| iletisim | 4 | 5 | ~40 | ~55 |
| egitim | 6 | 7 | ~55 | ~75 |
| staj | 3 | 7 | ~25 | ~65 |
| belge | 3 | 4 | ~20 | ~35 |
| **Toplam** | **16** | **31** | **~180** | **~320** |
