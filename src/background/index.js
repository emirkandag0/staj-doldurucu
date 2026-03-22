// ============================================================
// background/index.js — Service Worker (Arka Plan Scripti)
// ============================================================
// Manifest V3'te arka plan kodu service worker olarak çalışır.
// 
// Service worker'ın iki önemli özelliği:
// 1. SÜREKLİ ÇALIŞMAZ — ihtiyaç olduğunda uyanır, iş bitince uyur
//    (Bu yüzden global değişkende veri tutmak güvenli değil)
// 2. DOM erişimi YOKTUR — document, window gibi objeler yok
//    (Sadece API çağrıları ve mesaj yönlendirme yapabilir)
//
// Bu dosyanın görevleri:
// - İlk kurulumda options sayfasını açmak
// - Popup ↔ content script arasında mesaj yönlendirmek
// - Faz 7'de: AI API çağrılarını yönetmek
// ============================================================

// ---- İlk Kurulum ----
// Bu olay eklenti ilk kurulduğunda VEYA güncellendiğinde tetiklenir
chrome.runtime.onInstalled.addListener((detaylar) => {
  // "install" = ilk kurulum, "update" = güncelleme
  if (detaylar.reason === "install") {
    console.log("[StajDoldurucu] İlk kurulum yapıldı! Options sayfası açılıyor...");

    // Kullanıcıyı profil oluşturma sayfasına yönlendir
    // Bu sayede eklentiyi kurar kurmaz ne yapması gerektiğini anlar
    chrome.runtime.openOptionsPage();
  }

  if (detaylar.reason === "update") {
    console.log(
      "[StajDoldurucu] Eklenti güncellendi:",
      detaylar.previousVersion,
      "→",
      chrome.runtime.getManifest().version
    );
  }
});

// ---- Mesaj Yönlendirici ----
// Extension'ın farklı parçaları (popup, content, options) arasında
// mesaj taşıyan merkezi hub.
//
// Neden gerekli?
// - Popup doğrudan content script'e mesaj gönderemez
//   (chrome.tabs.sendMessage kullanması lazım, tab ID gerekir)
// - Background tüm parçalara erişebilir — köprü görevi görür
chrome.runtime.onMessage.addListener((mesaj, gonderici, cevapVer) => {
  console.log("[StajDoldurucu BG] Mesaj alındı:", mesaj, "Gönderici:", gonderici);

  switch (mesaj.tip) {
    case "PROFIL_DURUMU":
      // Faz 2'de: storage'dan profil var mı kontrol et
      cevapVer({ profilVar: false });
      break;

    case "AKTIF_SEKMEYE_MESAJ_GONDER":
      // Popup'tan gelen mesajı aktif sekmedeki content script'e ilet
      // Bu, popup → background → content script zincirinin ortasıdır
      aktifSekmeyeMesajGonder(mesaj.icerik)
        .then((sonuc) => cevapVer(sonuc))
        .catch((hata) => cevapVer({ basarili: false, hata: hata.message }));
      // Asenkron cevap için true döndür
      return true;

    default:
      break;
  }
});

// ---- Yardımcı: Aktif sekmeye mesaj gönder ----
// Aktif sekmenin ID'sini bulup, o sekmedeki content script'e mesaj gönderir
async function aktifSekmeyeMesajGonder(icerik) {
  try {
    // Aktif sekmeyi bul
    // chrome.tabs.query() → belirli kriterlere uyan sekmeleri listeler
    const sekmeler = await chrome.tabs.query({
      active: true,        // Sadece aktif sekme
      currentWindow: true, // Sadece şu anki pencere
    });

    // Hiç aktif sekme yoksa hata döndür
    if (sekmeler.length === 0) {
      return { basarili: false, hata: "Aktif sekme bulunamadı" };
    }

    const aktifSekme = sekmeler[0];

    // Content script'in o sayfada çalışıp çalışmadığını kontrol et
    // Eğer çalışmıyorsa, dinamik olarak inject et
    try {
      // Mesajı content script'e gönder
      const sonuc = await chrome.tabs.sendMessage(aktifSekme.id, icerik);
      return sonuc;
    } catch (hata) {
      // Content script henüz inject edilmemişse, şimdi inject et
      console.log("[StajDoldurucu BG] Content script inject ediliyor...");

      await chrome.scripting.executeScript({
        target: { tabId: aktifSekme.id },
        files: ["src/content/index.js"],
      });

      // Inject'ten sonra tekrar mesaj gönder
      const sonuc = await chrome.tabs.sendMessage(aktifSekme.id, icerik);
      return sonuc;
    }
  } catch (hata) {
    console.error("[StajDoldurucu BG] Mesaj gönderme hatası:", hata);
    return { basarili: false, hata: hata.message };
  }
}
