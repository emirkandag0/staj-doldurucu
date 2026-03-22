# CLAUDE.md — StajDoldurucu

## Proje Kimliği

**StajDoldurucu v1.0.0** — Staj başvuru formlarını otomatik dolduran Chrome/Firefox tarayıcı eklentisi.

---

## Claude'un Rolü

Bu projede Claude iki farklı rolde görev yapar:

### 1. Geliştirme Asistanı (Bu Konuşmalar)
Claude Code olarak bu repoda çalışırken:
- Svelte bileşenleri yaz ve düzenle
- JavaScript modülleri geliştir
- Hataları tespit et ve düzelt
- Mimari kararlar konusunda öneride bulun
- Dokümantasyon oluştur

### 2. Çalışma Zamanı AI Bileşeni (Eklenti İçinde)
`src/lib/ai-client.js` aracılığıyla Claude API kullanılır:
- **Model:** `claude-sonnet-4-20250514`
- **Amaç:** Anahtar kelime sözlüğüyle eşleştirilemeyen form alanlarını tanımla
- **Kısıtlama:** Yalnızca form alanı etiket metni gönderilir — kişisel veri asla gönderilmez
- **Rate limit:** Maksimum 10 istek/dakika

---

## Mimari Kısa Özeti

```
Manifest V3 Tarayıcı Eklentisi
├── Popup (Svelte)       → Tara & doldur arayüzü
├── Options (Svelte)     → Profil yönetimi
├── Content Scripts      → Scanner → Extractor → Matcher → Filler
├── Background Worker    → Mesajlaşma hub'ı
└── Lib                  → Crypto, Storage, Keywords, Matcher, AI Client
```

Detaylar için: [architecture.md](architecture.md)

---

## Kod Standartları

### Genel Kurallar
- **Dil:** Türkçe değişken ve fonksiyon isimleri (projeye özgü stil)
  - Profil alanları: `adSoyad`, `tcKimlik`, `dogumTarihi` (camelCase Türkçe)
  - Fonksiyonlar: `profilOku()`, `sifreCoz()`, `topluEslestir()`
  - Mesaj tipleri: `"SAYFAYI_TARA"`, `"FORMU_DOLDUR"` (SCREAMING_SNAKE_CASE)
- **Framework:** Svelte 4 (options API değil, `<script>` blokları)
- **Modüller:** ES6 modules (import/export)
- **Async:** async/await tercih edilir (Promise.then() değil)

### Güvenlik Kuralları — Asla İhlal Etme
1. Profil verisini asla düz metin olarak `chrome.storage`'a yazma
2. Şifreleme için her zaman `src/lib/crypto.js` fonksiyonlarını kullan
3. Claude API'ye kişisel veri (ad, TC kimlik, vb.) gönderme — yalnızca etiket metni gönder
4. `chrome.storage.sync` kullanma (bulut senkronizasyonu = gizlilik ihlali riski)

### Content Script Kuralları
- `scanner.js`, `extractor.js`, `filler.js` modüler ve tek sorumluluklu kalmalı
- `filler.js`'te React/Vue uyumluluğu korunmalı (nativeInputValueSetter trick)
- Alanlar arası 50ms gecikme kaldırılmamalı (form siteleri rate limiting uygular)

---

## Önemli Dosyalar

| Dosya | Açıklama |
|-------|---------|
| [manifest.json](manifest.json) | Eklenti yapılandırması ve izinler |
| [src/lib/keywords.js](src/lib/keywords.js) | 242 anahtar kelime kuralı — genişletmek için buraya ekle |
| [src/lib/matcher.js](src/lib/matcher.js) | Eşleştirme algoritması — skor mantığı burada |
| [src/lib/crypto.js](src/lib/crypto.js) | Şifreleme — değiştirmeden önce çok dikkatli ol |
| [src/lib/storage.js](src/lib/storage.js) | Tüm depolama işlemleri buradan geçer |
| [src/content/filler.js](src/content/filler.js) | Form doldurma motoru |
| [src/lib/ai-client.js](src/lib/ai-client.js) | Claude API entegrasyonu |

---

## Geliştirme Komutları

```bash
npm install          # Bağımlılıkları kur
npm run dev          # Geliştirme modu (izle + yeniden derle)
npm run build        # Üretim build'i → dist/
npm run build:chrome # Chrome build'i
npm run build:firefox # Firefox build'i
```

**Tarayıcıya yükle:**
- Chrome: `chrome://extensions` → Geliştirici Modu → Paketlenmemiş Yükle → `dist/`
- Firefox: `about:debugging` → Geçici Eklenti Yükle → `dist/manifest.json`

---

## Bilinen Kısıtlamalar

1. **Checkbox/radio desteği yok** — Sadece text, select, date, file desteklenir
2. **Tek profil** — Birden fazla profil şablonu henüz yok
3. **Dinamik formlar** — Ajax ile yüklenen form alanları taranmayabilir (sayfayı yeniden tara)
4. **Chrome API bağımlılığı** — `webextension-polyfill` kullanılsa da bazı özellikler Chrome'a özgüdür

---

## Dokümantasyon

| Dosya | İçerik |
|-------|--------|
| [architecture.md](architecture.md) | Mimari, dizin yapısı, veri akışı |
| [database.md](database.md) | Depolama şemaları, şifreleme kuralları, CRUD |
| [checklist.md](checklist.md) | Geliştirme fazları ve test kontrol listesi |
| [README.md](README.md) | Kullanıcı kurulum ve kullanım kılavuzu |
| [PRIVACY_POLICY.html](PRIVACY_POLICY.html) | Gizlilik politikası |
