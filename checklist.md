# Checklist — StajDoldurucu v1.0.0

## Geliştirme Fazları

### Faz 1 — Proje İskeleti & Temel Altyapı
- [x] Proje dizin yapısını oluştur (`src/popup`, `src/options`, `src/content`, `src/background`, `src/lib`)
- [x] `manifest.json` hazırla (Manifest V3, izinler, host_permissions)
- [x] `vite.config.js` yapılandır (Svelte + web extension plugin)
- [x] `package.json` bağımlılıklarını ekle
- [x] `webextension-polyfill` entegre et
- [x] Temel build sistemi çalışıyor (`npm run build`)

### Faz 2 — Profil Sistemi & Şifreli Depolama
- [x] `src/lib/crypto.js` — AES-GCM şifreleme/çözme fonksiyonları
- [x] PBKDF2 anahtar türetme (100.000 iterasyon, SHA-256)
- [x] `src/lib/storage.js` — Profil CRUD işlemleri
- [x] Şifre doğrulama mekanizması (`stajdoldurucu_dogrulama` anahtarı)
- [x] Belge depolama fonksiyonları (`belgeKaydet`, `belgeOku`, `belgeSil`)
- [x] `src/options/Options.svelte` — Profil oluşturma ve düzenleme formu
- [x] Şifre oluşturma ekranı
- [x] Profil formu (kişisel, iletişim, eğitim, staj alanları)
- [x] Dosya yükleme arayüzü (CV, transkript, fotoğraf)

### Faz 3 — Türkçe Anahtar Kelime Sözlüğü & Eşleştirme Motoru
- [x] `src/lib/keywords.js` — 242 kural içeren Türkçe alan sözlüğü
  - [x] Kişisel bilgiler (adSoyad, tcKimlik, dogumTarihi, cinsiyet)
  - [x] İletişim bilgileri (telefon, eposta, adres, sehir, ilce)
  - [x] Eğitim bilgileri (universite, fakulte, bolum, sinif, ogrenciNo, gpa)
  - [x] Staj bilgileri (stajTuru, stajDonemi, sgkNo, danisman)
  - [x] Belge alanları (cv, transkript, fotograf)
- [x] `src/lib/matcher.js` — Eşleştirme motoru
  - [x] Türkçe karakter normalizasyonu
  - [x] Tam eşleşme (100 puan)
  - [x] İçerik eşleşmesi (60-95 puan)
  - [x] Kelime eşleşmesi (80 puan)
  - [x] Kısmi kelime eşleşmesi (40-60 puan)
  - [x] Toplu eşleştirme ile çakışma çözümü
  - [x] Eşleştirme istatistikleri

### Faz 4 — DOM Tarayıcı (Content Script)
- [x] `src/content/scanner.js` — Form alanı dedektörü
  - [x] `<input>`, `<select>`, `<textarea>` bul
  - [x] Gizli, devre dışı, salt okunur alanları filtrele
  - [x] Shadow DOM desteği
- [x] `src/content/extractor.js` — Alan bilgisi çıkarıcı
  - [x] `<label for="id">` etiket çözümleme
  - [x] Sarmalayan `<label>` desteği
  - [x] `placeholder`, `name`, `id` niteliği okuma
  - [x] `aria-label` / `aria-labelledby` desteği
  - [x] Yakın metin düğümü tarama
- [x] `src/content/index.js` — Ana orkestratör
  - [x] Mesaj dinleyicileri: SAYFAYI_TARA, FORMU_DOLDUR, SON_TARAMAYI_AL, FORM_VAR_MI

### Faz 5 — Popup UI (Eşleşme Sonuçları & Onay)
- [x] `src/popup/Popup.svelte` — Ana popup arayüzü
  - [x] Durum sekmeler: Yükleniyor → Profil Yok / Hazır → Sonuçlar
  - [x] "Tara" butonu & yükleme göstergesi
  - [x] Eşleşme sonuçları listesi
  - [x] Doldurma şifre modalı
  - [x] İstatistik kartı (X/Y alan eşleşti)
- [x] `src/popup/MatchRow.svelte` — Tekil alan eşleşme satırı
  - [x] Güven skoru renk kodlaması (yeşil/sarı/kırmızı)
  - [x] Alternatif eşleşmeler için açılır menü
  - [x] Alanı atlama seçeneği
- [x] `src/shared/ConfidenceBar.svelte` — Görsel güven çubuğu

### Faz 6 — Form Doldurma & Dosya Enjeksiyonu
- [x] `src/content/filler.js` — Değer enjektörü
  - [x] Text/email/tel/textarea doldurma
  - [x] Tarih formatı dönüşümü (YYYY-MM-DD → locale)
  - [x] Select fuzzy-match (`<option>` değerleriyle)
  - [x] File input için base64 → Blob → FileList mock
  - [x] React/Vue controlled input uyumluluğu (nativeInputValueSetter)
  - [x] Alanlar arası 50ms gecikme (rate limiting)

### Faz 7 — AI Yedek (Claude API)
- [x] `src/lib/ai-client.js` — Claude API istemcisi
  - [x] API anahtarı okuma/yazma/kontrol
  - [x] Eşleşmeyen alanlar için Claude API çağrısı
  - [x] Rate limiting (max 10 istek/dakika)
  - [x] Hibrit eşleştirme: keyword-first + AI fallback
- [x] `src/options/Options.svelte` — API anahtarı yönetimi
  - [x] API anahtarı giriş alanı
  - [x] Kalıcı/geçici depolama seçeneği

### Faz 8 — Cila & Mağazaya Hazırlık
- [x] `src/background/index.js` — Service worker
  - [x] İlk kurulumda Options sayfasını aç
  - [x] Dinamik content script enjeksiyonu
- [x] `manifest.json` finalize et
- [x] `README.md` yaz
- [x] `PRIVACY_POLICY.html` hazırla
- [x] Ikon seti oluştur (16px, 48px, 128px)
- [x] Chrome & Firefox build'leri test et

---

## Test Kontrol Listesi

### Birim Testler
- [ ] `crypto.js` — Şifreleme ve çözme doğrulama
- [ ] `storage.js` — CRUD işlemleri mock storage ile test
- [ ] `matcher.js` — Anahtar kelime eşleştirme doğruluğu
- [ ] `keywords.js` — 242 kuralın kapsamı

### Entegrasyon Testleri
- [ ] Profil oluşturma → şifreleme → okuma döngüsü
- [ ] Form tarama → eşleştirme → doldurma tam akışı
- [ ] AI fallback — Claude API yanıtı işleme
- [ ] Dosya yükleme → depolama → form enjeksiyonu

### Tarayıcı Testleri
- [ ] Chrome'da yükle ve test et
- [ ] Firefox'ta yükle ve test et
- [ ] Edge'de yükle ve test et

### Form Uyumluluk Testleri
- [ ] Düz HTML formları
- [ ] React controlled input'lar
- [ ] Vue.js formları
- [ ] Angular reactive formları
- [ ] Gölge DOM kullanan özel bileşenler
- [ ] Birden fazla form içeren sayfalar

### Güvenlik Testleri
- [ ] Yanlış şifreyle erişim denemesi başarısız olmalı
- [ ] Şifreli veri düz metin içermemeli
- [ ] Claude API'ye kişisel veri gönderilmemeli
- [ ] Content script diğer sekmelere erişememeli

---

## Gelecek Geliştirmeler (Backlog)

- [ ] Checkbox ve radio button desteği
- [ ] Birden fazla profil şablonu
- [ ] Form alanı geçmiş önerileri
- [ ] Şifreli bulut yedekleme
- [ ] Çoklu dil anahtar kelime sözlüğü (İngilizce, Almanca)
- [ ] Özel alan eşleştirme arayüzü
- [ ] Profil dışa/içe aktarma
- [ ] Birden fazla sitede toplu form doldurma
