// ============================================================
// content/index.js — Content Script (Ana Orkestratör) — Faz 7
// ============================================================
//
// FAZ 7 GÜNCELLEMESİ:
// - Keyword eşleşmezse Claude API fallback devreye giriyor
// - hibritEslestir() → önce keyword, sonra AI
// ============================================================

import { formAlanlariniBul, sayfadaFormVarMi } from "./scanner.js";
import { topluBilgiCikar } from "./extractor.js";
import { topluEslestir, hibritEslestir, eslestirmeIstatistik } from "../lib/matcher.js";
import { formuDoldur, dosyaInjectEt } from "./filler.js";
import { apiKeyVarMi } from "../lib/ai-client.js";

console.log("[StajDoldurucu] Content script yüklendi (Faz 6). Sayfa:", window.location.href);

// Son tarama sonuçlarını sakla — tarama ve doldurma arasında köprü
let sonTaramaSonucu = null;


// ============================================================
// TARAMA FONKSİYONU (Faz 4'ten aynen)
// ============================================================

async function sayfayiTara() {
  try {
    if (!sayfadaFormVarMi()) {
      return {
        basarili: true,
        alanlar: [],
        istatistik: { toplam: 0, eslesen: 0, yuksek: 0, orta: 0, dusuk: 0, eslesmeyen: 0 },
        mesaj: "Bu sayfada form bulunamadı.",
      };
    }

    // Scanner → Extractor → Matcher zinciri
    const elementler = formAlanlariniBul();

    if (elementler.length === 0) {
      return {
        basarili: true,
        alanlar: [],
        istatistik: { toplam: 0, eslesen: 0, yuksek: 0, orta: 0, dusuk: 0, eslesmeyen: 0 },
        mesaj: "Form bulundu ama doldurulabilir alan yok.",
      };
    }

    const alanBilgileri = topluBilgiCikar(elementler);

    // ---- BU BLOĞU EKLE ----
    console.log("[StajDoldurucu] Bulunan alanlar ve label'ları:");
    alanBilgileri.forEach((alan, i) => {
      console.log(`  ${i + 1}. [${alan.tip}] label="${alan.label}" name="${alan.name}" id="${alan.id}"`);
    });
    // ---- BURAYA KADAR ----

    const eslestirmeGirdisi = alanBilgileri.map((alan) => ({
      id: alan.id,
      label: alan.label,
      tip: alan.tip,
    }));

    // ---- FAZ 7: Hibrit eşleştirme ----
    // API key varsa AI fallback aktif, yoksa sadece keyword
    let aiAktif = false;
    try {
      aiAktif = await apiKeyVarMi();
      console.log(`[StajDoldurucu] AI fallback durumu: ${aiAktif ? "AKTIF (API key mevcut)" : "PASIF (API key yok)"}`);
    } catch (aiHata) {
      console.warn("[StajDoldurucu] API key kontrolü başarısız:", aiHata.message);
      aiAktif = false;
    }

    const eslestirmeSonuclari = await hibritEslestir(eslestirmeGirdisi, aiAktif);

    const eslesmeyen = eslestirmeSonuclari.filter(s => !s.eslestirme);
    if (eslesmeyen.length > 0) {
      console.log(`[StajDoldurucu] ${eslesmeyen.length} alan eşleşmedi:`,
        eslesmeyen.map(s => `"${s.label}" (${s.tip})`));
      if (!aiAktif && eslesmeyen.length > 0) {
        console.log("[StajDoldurucu] İpucu: Options sayfasından Claude API key girerek AI eşleştirmeyi aktif edebilirsin.");
      }
    }

    const birlesikSonuclar = eslestirmeSonuclari.map((sonuc, i) => ({
      id: sonuc.id,
      label: sonuc.label,
      tip: sonuc.tip,
      eslestirme: sonuc.eslestirme,
      tumEslesmeler: sonuc.tumEslesmeler,
      name: alanBilgileri[i].name,
      mevcutDeger: alanBilgileri[i].mevcutDeger,
      secenekler: alanBilgileri[i].secenekler,
    }));

    const istatistik = eslestirmeIstatistik(eslestirmeSonuclari);

    // Sonuçları sakla — doldurma adımında kullanılacak
    sonTaramaSonucu = {
      alanBilgileri: alanBilgileri,
      eslestirmeler: birlesikSonuclar,
    };

    console.log(
      `[StajDoldurucu] Tarama tamamlandı: ${istatistik.eslesen}/${istatistik.toplam} alan eşleşti.`
    );

    return {
      basarili: true,
      alanlar: birlesikSonuclar,
      istatistik: istatistik,
      mesaj: `${istatistik.eslesen}/${istatistik.toplam} alan eşleştirildi.`,
    };
  } catch (hata) {
    console.error("[StajDoldurucu] Tarama hatası:", hata);
    return {
      basarili: false,
      alanlar: [],
      istatistik: { toplam: 0, eslesen: 0, yuksek: 0, orta: 0, dusuk: 0, eslesmeyen: 0 },
      mesaj: "Tarama sırasında hata: " + hata.message,
    };
  }
}


// ============================================================
// DOLDURMA FONKSİYONU (FAZ 6 — YENİ)
// ============================================================

/**
 * Formu profil verisiyle doldur
 *
 * Bu fonksiyon popup'tan gelen profil verisini alır,
 * en son tarama sonuçlarıyla birleştirip filler.js'e gönderir.
 *
 * Akış:
 * 1. Popup → profilVerisi + güncel eşleştirmeler gönderir
 * 2. Bu fonksiyon → filler.js'teki formuDoldur()'u çağırır
 * 3. filler.js → her alanı React-uyumlu şekilde doldurur
 * 4. Sonuç raporu → popup'a geri gönderilir
 *
 * @param {Object} mesajVerisi - { profilVerisi, eslestirmeler, belgeler }
 * @returns {Object} - Doldurma raporu
 */
async function doldurmayiCalistir(mesajVerisi) {
  try {
    // Son tarama yapılmış mı kontrol et
    if (!sonTaramaSonucu) {
      return {
        basarili: false,
        mesaj: "Önce sayfayı tarayın.",
      };
    }

    const { profilVerisi, eslestirmeler, belgeler } = mesajVerisi;

    // Popup'tan gelen güncel eşleştirmeleri kullan
    // (kullanıcı dropdown'dan değiştirmiş olabilir)
    const guncelEslestirmeler = eslestirmeler || sonTaramaSonucu.eslestirmeler;

    // ---- Text/Select alanlarını doldur ----
    const rapor = await formuDoldur(
      profilVerisi,
      guncelEslestirmeler,
      sonTaramaSonucu.alanBilgileri
    );

    // ---- Belge alanlarını doldur (file input) ----
    // Eşleştirmelerden belge türü olanları bul
    if (belgeler) {
      for (let i = 0; i < guncelEslestirmeler.length; i++) {
        const esl = guncelEslestirmeler[i];
        const alanBilgisi = sonTaramaSonucu.alanBilgileri[i];

        // Bu alan bir file input mı?
        if (!alanBilgisi || !alanBilgisi.element) continue;
        if (alanBilgisi.element.type !== "file") continue;

        // Eşleştirme var mı ve belge türü ne?
        const belgeTuru = esl.eslestirme?.belgeTuru;
        if (!belgeTuru) continue;

        // Bu belge türü yüklü mü?
        const belgeBilgisi = belgeler[belgeTuru];
        if (!belgeBilgisi || !belgeBilgisi.veri) continue;

        // Dosyayı inject et
        const basarili = await dosyaInjectEt(alanBilgisi.element, belgeBilgisi);
        if (basarili) {
          rapor.doldurulan++;
          rapor.detaylar.push({
            id: esl.id,
            durum: "dolduruldu",
            deger: `Dosya: ${belgeBilgisi.ad}`,
          });
        }
      }
    }

    return {
      basarili: true,
      ...rapor,
      mesaj: `${rapor.doldurulan} alan dolduruldu, ${rapor.atlanan} atlandı.`,
    };
  } catch (hata) {
    console.error("[StajDoldurucu] Doldurma hatası:", hata);
    return {
      basarili: false,
      doldurulan: 0,
      mesaj: "Doldurma sırasında hata: " + hata.message,
    };
  }
}


// ============================================================
// MESAJ DİNLEYİCİ
// ============================================================

chrome.runtime.onMessage.addListener((mesaj, gonderici, cevapVer) => {
  console.log("[StajDoldurucu] Mesaj alındı:", mesaj.tip);

  switch (mesaj.tip) {
    case "SAYFAYI_TARA": {
      // Kısa gecikme — SPA framework'leri için
      // sayfayiTara() artık async (AI fallback yüzünden)
      setTimeout(() => {
        sayfayiTara()
          .then((sonuc) => cevapVer(sonuc))
          .catch((hata) => cevapVer({
            basarili: false,
            alanlar: [],
            istatistik: { toplam: 0, eslesen: 0, yuksek: 0, orta: 0, dusuk: 0, eslesmeyen: 0 },
            mesaj: "Tarama hatası: " + hata.message,
          }));
      }, 300);
      return true; // Asenkron cevap
    }

    case "FORMU_DOLDUR": {
      // ---- FAZ 6: Gerçek doldurma ----
      // mesaj.veri: { profilVerisi, eslestirmeler, belgeler }
      doldurmayiCalistir(mesaj.veri)
        .then((rapor) => cevapVer(rapor))
        .catch((hata) => cevapVer({
          basarili: false,
          mesaj: hata.message,
        }));
      return true; // Asenkron cevap (await kullanıyoruz)
    }

    case "SON_TARAMAYI_AL": {
      if (!sonTaramaSonucu) {
        cevapVer({ basarili: false, mesaj: "Henüz tarama yapılmadı." });
      } else {
        const ist = eslestirmeIstatistik(
          sonTaramaSonucu.eslestirmeler.map((s) => ({ eslestirme: s.eslestirme }))
        );
        cevapVer({
          basarili: true,
          alanlar: sonTaramaSonucu.eslestirmeler,
          istatistik: ist,
        });
      }
      break;
    }

    case "FORM_VAR_MI": {
      cevapVer({ formVar: sayfadaFormVarMi() });
      break;
    }

    default:
      cevapVer({ basarili: false, mesaj: `Bilinmeyen mesaj: ${mesaj.tip}` });
  }

  return true;
});
