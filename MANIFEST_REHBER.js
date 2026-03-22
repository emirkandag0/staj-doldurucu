// ============================================================
// MANIFEST_REHBER.js — manifest.json açıklaması
// ============================================================
// Bu dosya çalıştırılmaz! Sadece manifest.json'daki her alanın
// ne işe yaradığını Türkçe açıklar. Öğrenmek için oku.
// ============================================================

// "manifest_version": 3
// → Chrome'un güncel extension standardı.
//   V2 artık kabul edilmiyor (2024'te kullanımdan kaldırıldı).
//   Firefox da V3 destekliyor.

// "name": "StajDoldurucu"
// → Eklentinin adı. Store'da ve tarayıcı araç çubuğunda görünür.

// "version": "0.1.0"
// → Semantic versioning: major.minor.patch
//   0.1.0 = ilk geliştirme sürümü

// "description": "..."
// → Store'da eklentinin altında görünen açıklama.
//   132 karakteri geçmemeli (Chrome'un tavsiyesi).

// "permissions": ["storage", "activeTab", "scripting"]
// → Eklentinin ihtiyaç duyduğu tarayıcı izinleri:
//
//   "storage"   → chrome.storage.local API'sine erişim.
//                  Profil verilerini tarayıcıda saklamak için.
//                  Her extension kendi alanına sahip — başkaları erişemez.
//
//   "activeTab" → Kullanıcı eklenti ikonuna TIKLADIĞINDA
//                  o an açık olan sekmeye erişim verir.
//                  ÖNEMLİ: "tüm sitelere erişim" istemiyoruz!
//                  activeTab sadece kullanıcı tıklayınca çalışır.
//                  Bu, store incelemecilerinin en sevdiği izin modelidir.
//
//   "scripting" → chrome.scripting.executeScript() API'sine erişim.
//                  Content script'i dinamik olarak sayfaya inject etmek için.
//                  Statik content_scripts yerine bunu tercih ediyoruz çünkü:
//                  - Sadece ihtiyaç olduğunda çalışır (performans)
//                  - Kullanıcı kontrolünde (gizlilik)

// "action": { "default_popup": "src/popup/index.html", ... }
// → Araç çubuğundaki eklenti ikonuna tıklayınca açılacak panel.
//   Popup'ın boyutu otomatik ayarlanır (max 800x600px).
//   İçindeki sayfa normal bir HTML sayfasıdır.

// "options_ui": { "page": "...", "open_in_tab": true }
// → Ayarlar sayfası. Kullanıcı eklentiye sağ tıklayıp
//   "Seçenekler"i seçince açılır.
//   "open_in_tab": true → tam sayfa olarak açılır
//   (false olsaydı küçük bir popup içinde açılırdı)

// "background": { "service_worker": "...", "type": "module" }
// → Arka plan scripti. V3'te "background page" yerine
//   service worker kullanılıyor.
//   - Sürekli çalışmaz — ihtiyaç olduğunda uyanır
//   - Mesaj yönlendirme, ilk kurulum gibi işleri yapar
//   - "type": "module" → ES module import/export kullanabiliriz
