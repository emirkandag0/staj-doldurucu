# StajDoldurucu

Staj başvuru formlarını otomatik dolduran tarayıcı eklentisi.

Bilgilerini **bir kez gir**, staj formlarını **tek tıkla doldur**.

## Özellikler

- **Profil sistemi** — Kişisel, eğitim ve staj bilgilerini bir kez gir, şifreli sakla
- **Akıllı form tarama** — Sayfadaki tüm form alanlarını otomatik bul ve tanı
- **Hibrit eşleştirme** — 242 keyword kuralı + Claude AI fallback
- **Tek tıkla doldurma** — Text, select, date, file alanlarını otomatik doldur
- **React/Vue uyumlu** — Modern framework'lerin controlled input'larında çalışır
- **Belge ekleme** — CV, transkript, fotoğraf otomatik dosya inject
- **Şifreli saklama** — AES-GCM ile master password koruması
- **Gizlilik odaklı** — Tüm veri tarayıcıda kalır, sunucuya gitmez

## Kurulum (Geliştirici Modu)

```bash
# 1. Repoyu klonla
git clone https://github.com/KULLANICI_ADIN/staj-doldurucu.git
cd staj-doldurucu

# 2. Bağımlılıkları yükle
npm install

# 3. Projeyi derle
npm run build

# 4. Tarayıcıya yükle:
#    Chrome → chrome://extensions → "Geliştirici modu" aç
#           → "Paketlenmemiş yükle" → dist/ klasörünü seç
#    Firefox → about:debugging → "Bu Firefox"
#            → "Geçici eklenti yükle" → dist/manifest.json seç
```

## Geliştirme

```bash
# Değişiklikleri otomatik derle (watch mode)
npm run dev
```

## Teknoloji Stack

| Teknoloji | Neden? |
|-----------|--------|
| **Svelte 4** | Compile-time framework — sıfır runtime, küçük bundle |
| **Vite 5** | Hızlı build, HMR, extension plugin desteği |
| **Manifest V3** | Chrome/Firefox/Edge güncel standardı |
| **Web Crypto API** | Tarayıcı yerleşik şifreleme — harici kütüphane gereksiz |
| **Claude API** | Opsiyonel AI fallback — keyword eşleşmediğinde devreye girer |

## Proje Yapısı

```
staj-doldurucu/
├── src/
│   ├── popup/          ← Eklenti ikonu tıklanınca açılan panel
│   │   ├── Popup.svelte    Tarama sonuçları + doldur butonu
│   │   └── MatchRow.svelte Tek eşleştirme satırı
│   ├── options/        ← Profil düzenleme sayfası
│   │   └── Options.svelte  Profil formu + belge yükleme + API key
│   ├── content/        ← Her sayfaya inject olan scriptler
│   │   ├── scanner.js      DOM'dan form alanlarını bul
│   │   ├── extractor.js    Her alanın label bilgisini çıkar
│   │   ├── filler.js       Alanları React-uyumlu doldur
│   │   └── index.js        Orkestratör — modülleri birleştirir
│   ├── background/     ← Service worker
│   │   └── index.js        Mesaj yönlendirme, ilk kurulum
│   ├── lib/            ← Paylaşılan modüller
│   │   ├── crypto.js       AES-GCM şifreleme/çözme
│   │   ├── storage.js      Şifreli profil CRUD
│   │   ├── matcher.js      Hibrit eşleştirme motoru
│   │   ├── keywords.js     Türkçe alan sözlüğü (242 kural)
│   │   └── ai-client.js    Claude API fallback istemcisi
│   └── shared/         ← Ortak UI bileşenleri
│       └── ConfidenceBar.svelte
├── icons/              ← Extension ikonları (16, 48, 128 px)
├── manifest.json       ← Extension konfigürasyonu
├── PRIVACY_POLICY.html ← Gizlilik politikası
├── vite.config.js      ← Build ayarları
└── package.json
```

## Güvenlik

- **Şifreli saklama** — AES-GCM 256-bit, PBKDF2 100K iterasyon
- **Veri lokalizasyonu** — Tüm veriler chrome.storage.local'de, sunucuya gitmez
- **AI gizliliği** — Claude API'ye sadece form label'ları gönderilir, kişisel veri asla
- **Minimal izinler** — activeTab (tıklama bazlı), storage, scripting
- **API key güvenliği** — Session storage (tarayıcı kapanınca silinir)

## Katkıda Bulunma

1. Bu repoyu fork'la
2. Yeni bir branch oluştur (`git checkout -b ozellik/yeni-alan-turu`)
3. Değişikliklerini commit'le (`git commit -m 'Yeni alan türü: kan grubu'`)
4. Branch'ini push'la (`git push origin ozellik/yeni-alan-turu`)
5. Pull Request aç

### Yeni alan türü eklemek

`src/lib/keywords.js` dosyasına yeni bir kayıt eklemen yeterli:

```javascript
kanGrubu: {
  profilAlani: "kanGrubu",
  keywords: ["kan grubu", "blood type", "kan", "rh"],
  kategori: "kisisel",
  oncelik: 5,
}
```

## Lisans

MIT

## Geliştirme Fazları

- [x] Faz 1 — Proje iskeleti ve temel altyapı
- [x] Faz 2 — Profil sistemi ve şifrelenmiş storage
- [x] Faz 3 — Türkçe keyword sözlüğü ve eşleştirme motoru
- [x] Faz 4 — DOM tarayıcı (content script)
- [x] Faz 5 — Popup UI — eşleştirme özeti ve onay
- [x] Faz 6 — Form doldurma + dosya ekleme
- [x] Faz 7 — AI fallback (Claude API)
- [x] Faz 8 — Cilalama ve store'a hazırlama
