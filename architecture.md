# Architecture — StajDoldurucu v1.0.0

## Genel Bakış

StajDoldurucu, staj başvuru formlarını otomatik dolduran bir **Chrome/Firefox tarayıcı eklentisidir**. Kullanıcı profilini şifrelenmiş olarak yerel depoda saklar; akıllı alan eşleştirmesi için 242 anahtar kelime kuralı + Claude AI yedek sistemini kullanır.

---

## Teknoloji Yığını

| Teknoloji | Versiyon | Kullanım |
|-----------|----------|---------|
| **Svelte** | 4.2.18 | Hafif UI framework (derleme zamanı, sıfır runtime) |
| **Vite** | 5.4.0 | Hızlı build tool |
| **Manifest V3** | 3 | Chrome/Firefox/Edge eklenti standardı |
| **Web Crypto API** | Native | Tarayıcı şifreleme (AES-GCM, PBKDF2) |
| **Claude API** | 2023-06-01 | Opsiyonel AI yedek eşleştirme |
| **webextension-polyfill** | 0.12.0 | Çapraz tarayıcı uyumluluğu |

---

## Dizin Yapısı

```
staj-doldurucu-v1.0.0/
├── src/
│   ├── popup/              # Eklenti icon popup UI
│   │   ├── Popup.svelte        → Ana popup bileşeni (tara & doldur)
│   │   ├── MatchRow.svelte     → Alan eşleşme satırı bileşeni
│   │   ├── main.js             → Popup giriş noktası
│   │   └── index.html          → Popup HTML şablonu
│   │
│   ├── options/            # Ayarlar / profil yönetimi sayfası
│   │   ├── Options.svelte      → Ana profil formu
│   │   ├── main.js             → Options giriş noktası
│   │   └── index.html          → Options HTML şablonu
│   │
│   ├── content/            # Content script'ler (her sayfaya enjekte edilir)
│   │   ├── index.js            → Ana orkestratör (tara & doldur)
│   │   ├── scanner.js          → DOM form alanı dedektörü
│   │   ├── extractor.js        → Alan bilgisi & etiket çıkarıcı
│   │   └── filler.js           → Alan değeri enjektörü (React uyumlu)
│   │
│   ├── background/         # Service worker
│   │   └── index.js            → Mesajlaşma hub'ı, ilk kurulum
│   │
│   ├── lib/                # Paylaşılan yardımcılar
│   │   ├── crypto.js           → AES-GCM şifreleme/çözme
│   │   ├── storage.js          → Şifreli profil CRUD işlemleri
│   │   ├── keywords.js         → Türkçe alan sözlüğü (242 kural)
│   │   ├── matcher.js          → Hibrit eşleştirme motoru
│   │   └── ai-client.js        → Claude API istemcisi
│   │
│   └── shared/             # Paylaşılan UI bileşenleri
│       └── ConfidenceBar.svelte → Eşleşme güven çubuğu
│
├── icons/                  # Eklenti ikonları (16, 48, 128 px)
├── dist/                   # Build çıktısı (tarayıcıya yüklenen klasör)
├── manifest.json           # Eklenti yapılandırması
├── vite.config.js          # Build ayarları
└── package.json            # Bağımlılıklar
```

---

## Temel Mimari Katmanları

### 1. UI Katmanı (Svelte)

```
Popup.svelte          ← Kullanıcı tarama & doldurma arayüzü
Options.svelte        ← Profil oluşturma & düzenleme
MatchRow.svelte       ← Tekil alan eşleşme gösterimi
ConfidenceBar.svelte  ← Güven skoru görselleştirme
```

### 2. Content Script Katmanı

```
Scanner → Extractor → Matcher → Filler
```

| Modül | Görev |
|-------|-------|
| `scanner.js` | Doldurulabilir form alanlarını bulur (`input`, `select`, `textarea`) |
| `extractor.js` | Alan etiket metnini 7 kaynaktan çıkarır |
| `matcher.js` | Etiketi profil alanıyla eşleştirir (anahtar kelime + AI) |
| `filler.js` | Alan değerini React/Vue uyumlu şekilde enjekte eder |

### 3. Lib (Kütüphane) Katmanı

| Modül | Görev |
|-------|-------|
| `crypto.js` | AES-GCM şifreleme/çözme, PBKDF2 anahtar türetme |
| `storage.js` | chrome.storage.local üzerinden şifreli CRUD |
| `keywords.js` | 242 anahtar kelime kuralı sözlüğü |
| `matcher.js` | Hibrit eşleştirme (keyword-first + AI fallback) |
| `ai-client.js` | Claude API çağrısı, rate limiting (max 10 req/dk) |

### 4. Background (Service Worker) Katmanı

```
background/index.js
  ├── chrome.runtime.onInstalled  → İlk kurulumda Options sayfasını aç
  ├── chrome.runtime.onMessage    → Popup ↔ Content arasında mesaj yönlendirme
  └── aktifSekmeyeMesajGonder()   → Aktif sekmedeki content script'e mesaj gönder
```

---

## Veri Akışı

### Form Tarama Akışı

```
[Kullanıcı "Tara" tıklar]
       ↓
Popup.svelte  →  SAYFAYI_TARA mesajı
       ↓
background/index.js  →  content script'e ilet
       ↓
content/index.js (orkestratör)
  ├── scanner.js       → <input>, <select>, <textarea> bul
  ├── extractor.js     → Her alan için etiket çıkar (7 kaynak)
  └── matcher.js       → Etiketi profil alanıyla eşleştir
         ├── keywords.js  (242 kural, skor: 0-100)
         └── ai-client.js (Claude API, yalnızca eşleşmeyenler için)
       ↓
Sonuçlar Popup'a geri döner → MatchRow listesi gösterilir
```

### Form Doldurma Akışı

```
[Kullanıcı "Doldur" tıklar + şifre girer]
       ↓
Popup.svelte → şifre ile profil & belge çözer
       ↓
FORMU_DOLDUR mesajı (profilVerisi + eşleştirmeler + belgeler)
       ↓
content/index.js → filler.js
  ├── Text/email/tel   → value ata + change/input event tetikle
  ├── Date             → YYYY-MM-DD formatını locale'e çevir
  ├── Select           → <option> değerleriyle fuzzy match
  ├── File             → base64 → Blob → FileList mock → file input'a ata
  └── React/Vue        → property setter + nativeInputValueSetter trick
       ↓
Rapor: "13 alan dolduruldu, 2 atlandı"
```

### Şifreleme Akışı

```
Şifre (kullanıcı girdisi)
  ↓ PBKDF2 (100.000 iterasyon, SHA-256, 16B tuz)
AES-GCM 256-bit anahtar
  ↓ Profil JSON şifrele (12B IV ile)
Base64 encode
  ↓
chrome.storage.local'a kaydet:
  { sifreliVeri, tuz, iv }
```

---

## Mesajlaşma Protokolü

### Popup → Content Script

```javascript
{ tip: "SAYFAYI_TARA" }
// Yanıt: { basarili: true, alanlar: [...], istatistik: {...} }

{ tip: "FORMU_DOLDUR", veri: { profilVerisi, eslestirmeler, belgeler } }
// Yanıt: { basarili: true, doldurulan: 13, atlanan: 2 }

{ tip: "SON_TARAMAYI_AL" }
// Yanıt: { basarili: true, alanlar: [...] }

{ tip: "FORM_VAR_MI" }
// Yanıt: { formVar: true/false }
```

---

## Güvenlik Mimarisi

| Katman | Mekanizma |
|--------|-----------|
| **Depolama** | AES-GCM 256-bit şifreli, chrome.storage.local |
| **Anahtar Türetme** | PBKDF2-SHA256, 100.000 iterasyon |
| **API Anahtarı** | session storage (tarayıcı kapanınca silinir) |
| **Veri Gizliliği** | Claude API'ye yalnızca etiket metni gönderilir, kişisel veri asla |
| **İzin Kapsamı** | `activeTab` — yalnızca aktif sekme, `storage` — yalnızca yerel |

---

## Build & Deployment

```bash
npm install
npm run dev            # Geliştirme modu (izle + yeniden derle)
npm run build          # Genel build → dist/
npm run build:chrome   # Chrome build
npm run build:firefox  # Firefox build
```

**Kurulum:**
- Chrome: `chrome://extensions` → Geliştirici Modu → Paketlenmemiş Yükle → `dist/`
- Firefox: `about:debugging` → Geçici Eklenti Yükle → `dist/manifest.json`
