// ============================================================
// lib/storage.js — Şifreli Profil Saklama Modülü (CRUD)
// ============================================================
//
// BU DOSYA NE YAPAR?
// Options sayfasındaki profil verisini şifreli olarak
// chrome.storage.local'e yazar ve okur.
//
// NEDEN AYRI BİR MODÜL?
// "Separation of Concerns" (İlgilerin Ayrılması) prensibi:
// - crypto.js → sadece şifreleme bilir
// - storage.js → sadece veri okuma/yazma bilir
// - Options.svelte → sadece UI bilir
//
// Böylece şifreleme algoritmasını değiştirmek istersen
// sadece crypto.js'e dokunursun, storage.js ve UI etkilenmez.
//
// STORAGE YAPISI (chrome.storage.local içinde):
// {
//   "stajdoldurucu_profil": {      ← Şifreli profil verisi
//     sifreliVeri: "abc123...",
//     tuz: "xyz789...",
//     iv: "def456..."
//   },
//   "stajdoldurucu_dogrulama": {   ← Password doğrulama testi
//     sifreliVeri: "...",           (küçük bir test string'i)
//     tuz: "...",
//     iv: "..."
//   },
//   "stajdoldurucu_belgeler": {    ← Belgeler (CV, transkript vb.)
//     "cv": { ad: "cv.pdf", tur: "application/pdf", veri: "base64..." },
//     "transkript": { ... },
//     "fotograf": { ... }
//   },
//   "stajdoldurucu_ayarlar": {     ← Şifrelenmemiş ayarlar
//     sifreliMod: true,
//     tema: "acik"
//   }
// }
// ============================================================

import { sifrele, sifreCoz, passwordDogruMu } from "./crypto.js";

// ---- Storage Anahtar İsimleri ----
// Her extension kendi storage alanında çalışır ama
// yine de prefix kullanmak iyi bir pratik —
// ileride başka veri türleri eklersek karışmaz.
const ANAHTAR = {
  PROFIL: "stajdoldurucu_profil",
  DOGRULAMA: "stajdoldurucu_dogrulama",
  BELGELER: "stajdoldurucu_belgeler",
  AYARLAR: "stajdoldurucu_ayarlar",
};

// ---- Doğrulama test string'i ----
// Password'ün doğru olup olmadığını test etmek için
// bu küçük string'i de şifreleyip saklıyoruz.
// Kullanıcı password girdiğinde bunu çözmeye çalışıyoruz.
// Çözülürse → password doğru, çözülmezse → yanlış.
const DOGRULAMA_METNI = "stajdoldurucu_password_dogrulama_v1";


// ============================================================
// CHROME STORAGE YARDIMCILARI
// ============================================================
// Neden yardımcı fonksiyonlar yazıyoruz?
// chrome.storage.local.get() ve .set() callback-based API.
// Biz modern async/await kullanmak istiyoruz.
// Bu yardımcılar callback'leri Promise'e çeviriyor.
//
// NOT: webextension-polyfill zaten bunu yapar ama
// polyfill yüklenemezse yedek olarak burada da var.
// ============================================================

/**
 * Chrome storage'dan veri oku
 *
 * chrome.storage.local.get(anahtar) → {anahtar: değer} döndürür
 * Anahtar yoksa boş obje {} döndürür (hata fırlatmaz)
 *
 * @param {string} anahtar - Okunacak verinin anahtarı
 * @returns {Promise<any>} - Okunan değer veya null
 */
async function storageOku(anahtar) {
  try {
    // chrome.storage.local.get() bir obje döndürür
    // Örnek: get("profil") → { profil: {...} }
    const sonuc = await chrome.storage.local.get(anahtar);

    // Anahtar varsa değerini döndür, yoksa null
    return sonuc[anahtar] ?? null;
  } catch (hata) {
    console.error(`[Storage] Okuma hatası (${anahtar}):`, hata);
    return null;
  }
}

/**
 * Chrome storage'a veri yaz
 *
 * chrome.storage.local.set() bir obje alır
 * Örnek: set({ profil: {...} })
 * Aynı anahtar varsa üzerine yazar (update)
 *
 * @param {string} anahtar - Yazılacak verinin anahtarı
 * @param {any} deger - Yazılacak değer (JSON serializable olmalı)
 * @returns {Promise<boolean>} - Başarılı mı?
 */
async function storageYaz(anahtar, deger) {
  try {
    // Obje formatında yaz: { "stajdoldurucu_profil": {...} }
    await chrome.storage.local.set({ [anahtar]: deger });
    return true;
  } catch (hata) {
    console.error(`[Storage] Yazma hatası (${anahtar}):`, hata);
    return false;
  }
}

/**
 * Chrome storage'dan veri sil
 *
 * @param {string} anahtar - Silinecek verinin anahtarı
 * @returns {Promise<boolean>} - Başarılı mı?
 */
async function storageSil(anahtar) {
  try {
    await chrome.storage.local.remove(anahtar);
    return true;
  } catch (hata) {
    console.error(`[Storage] Silme hatası (${anahtar}):`, hata);
    return false;
  }
}


// ============================================================
// PROFİL İŞLEMLERİ (CREATE / READ / UPDATE / DELETE)
// ============================================================

/**
 * YENİ PROFİL OLUŞTUR (İlk kurulum)
 *
 * Kullanıcı ilk kez profil oluştururken çağrılır.
 * 1. Password ile doğrulama test verisini şifrele ve sakla
 * 2. Profil verisini şifrele ve sakla
 *
 * Neden "doğrulama" verisi ayrı?
 * Çünkü kullanıcı bir sonraki oturumda password girdiğinde
 * profili çözmeye çalışmadan önce password'ün doğru olup
 * olmadığını test etmemiz lazım. Doğrulama verisi küçük
 * olduğu için bu test çok hızlı olur.
 *
 * @param {Object} profilVerisi - Profil form verisi
 * @param {string} password - Kullanıcının seçtiği master password
 * @returns {Promise<{basarili: boolean, mesaj: string}>}
 */
export async function profilOlustur(profilVerisi, password) {
  try {
    // 1. Doğrulama test verisini şifrele
    // Bu küçük string, password doğrulama için kullanılacak
    const sifreliDogrulama = await sifrele(DOGRULAMA_METNI, password);

    // 2. Profil verisini JSON string'e çevir, sonra şifrele
    // JSON.stringify() → JavaScript objesini string'e çevirir
    // { adSoyad: "Ali" } → '{"adSoyad":"Ali"}'
    const profilJSON = JSON.stringify(profilVerisi);
    const sifreliProfil = await sifrele(profilJSON, password);

    // 3. İkisini de storage'a yaz
    const dogrulamaYazildi = await storageYaz(ANAHTAR.DOGRULAMA, sifreliDogrulama);
    const profilYazildi = await storageYaz(ANAHTAR.PROFIL, sifreliProfil);

    // 4. İkisi de başarılıysa tamam
    if (dogrulamaYazildi && profilYazildi) {
      console.log("[Storage] Profil başarıyla oluşturuldu (şifreli)");
      return { basarili: true, mesaj: "Profil kaydedildi!" };
    } else {
      return { basarili: false, mesaj: "Storage'a yazma hatası." };
    }
  } catch (hata) {
    console.error("[Storage] Profil oluşturma hatası:", hata);
    return { basarili: false, mesaj: hata.message };
  }
}

/**
 * PROFİL OKU
 *
 * Storage'dan şifreli profili okur ve çözer.
 * Password yanlışsa hata döndürür.
 *
 * @param {string} password - Master password
 * @returns {Promise<{basarili: boolean, veri?: Object, mesaj: string}>}
 */
export async function profilOku(password) {
  try {
    // 1. Önce password'ü doğrula (hızlı test)
    const sifreliDogrulama = await storageOku(ANAHTAR.DOGRULAMA);

    if (!sifreliDogrulama) {
      // Doğrulama verisi yok → henüz profil oluşturulmamış
      return { basarili: false, mesaj: "Henüz profil oluşturulmamış." };
    }

    // Password doğru mu test et
    const dogruMu = await passwordDogruMu(password, sifreliDogrulama);
    if (!dogruMu) {
      return { basarili: false, mesaj: "Şifre yanlış!" };
    }

    // 2. Profil verisini oku ve çöz
    const sifreliProfil = await storageOku(ANAHTAR.PROFIL);

    if (!sifreliProfil) {
      return { basarili: false, mesaj: "Profil verisi bulunamadı." };
    }

    // Şifreyi çöz → JSON string gelir
    const profilJSON = await sifreCoz(sifreliProfil, password);

    // JSON string'i tekrar JavaScript objesine çevir
    // '{"adSoyad":"Ali"}' → { adSoyad: "Ali" }
    const profilVerisi = JSON.parse(profilJSON);

    return { basarili: true, veri: profilVerisi, mesaj: "Profil yüklendi." };
  } catch (hata) {
    console.error("[Storage] Profil okuma hatası:", hata);
    return { basarili: false, mesaj: hata.message };
  }
}

/**
 * PROFİL GÜNCELLE
 *
 * Mevcut profili yeni veriyle değiştirir.
 * Teknik olarak oluşturma ile aynı işlem — üzerine yazar.
 *
 * @param {Object} yeniProfil - Güncel profil verisi
 * @param {string} password - Master password
 * @returns {Promise<{basarili: boolean, mesaj: string}>}
 */
export async function profilGuncelle(yeniProfil, password) {
  // Önce password doğruluğunu kontrol et
  const sifreliDogrulama = await storageOku(ANAHTAR.DOGRULAMA);

  if (sifreliDogrulama) {
    const dogruMu = await passwordDogruMu(password, sifreliDogrulama);
    if (!dogruMu) {
      return { basarili: false, mesaj: "Şifre yanlış!" };
    }
  }

  // Profili yeniden şifrele ve yaz (üzerine yazar)
  try {
    const profilJSON = JSON.stringify(yeniProfil);
    const sifreliProfil = await sifrele(profilJSON, password);
    const yazildi = await storageYaz(ANAHTAR.PROFIL, sifreliProfil);

    if (yazildi) {
      return { basarili: true, mesaj: "Profil güncellendi!" };
    } else {
      return { basarili: false, mesaj: "Güncelleme sırasında hata." };
    }
  } catch (hata) {
    return { basarili: false, mesaj: hata.message };
  }
}

/**
 * PROFİL SİL
 *
 * Tüm profil verisini storage'dan kaldırır.
 * Geri alınamaz! Kullanıcıya onay sorulmalı.
 *
 * @returns {Promise<{basarili: boolean, mesaj: string}>}
 */
export async function profilSil() {
  try {
    await storageSil(ANAHTAR.PROFIL);
    await storageSil(ANAHTAR.DOGRULAMA);
    await storageSil(ANAHTAR.BELGELER);
    return { basarili: true, mesaj: "Profil silindi." };
  } catch (hata) {
    return { basarili: false, mesaj: hata.message };
  }
}


// ============================================================
// PROFİL DURUM KONTROLÜ
// ============================================================

/**
 * Profil var mı kontrol et
 *
 * Password gerektirmez — sadece storage'da veri var mı bakar.
 * Popup'ta "profil oluşturulmuş mu?" kontrolü için kullanılır.
 *
 * @returns {Promise<boolean>}
 */
export async function profilVarMi() {
  const dogrulama = await storageOku(ANAHTAR.DOGRULAMA);
  return dogrulama !== null;
}


// ============================================================
// BELGE İŞLEMLERİ (CV, Transkript, Fotoğraf)
// ============================================================
// Belgeler şifrelenmeden saklanır (base64 olarak).
// Neden şifrelenmez?
// 1. Dosyalar büyük olabilir — şifreleme/çözme yavaşlar
// 2. Extension'ın storage'ı zaten izole — başka extension erişemez
// 3. Dosyalar zaten kullanıcının bilgisayarında var
//
// İleride isterseniz belgeleri de şifreleyebiliriz.
// ============================================================

/**
 * BELGE KAYDET
 *
 * Bir dosyayı (CV, transkript vb.) base64'e çevirip storage'a yazar.
 *
 * Neden base64? chrome.storage sadece JSON kabul eder.
 * Binary dosya (PDF, resim) JSON'da saklanamaz.
 * Base64 ise bir string — JSON'a yazılabilir.
 *
 * @param {string} belgeTuru - "cv" | "transkript" | "fotograf"
 * @param {File} dosya - Kullanıcının seçtiği dosya (File API objesi)
 * @returns {Promise<{basarili: boolean, mesaj: string}>}
 */
export async function belgeKaydet(belgeTuru, dosya) {
  try {
    // Dosyayı base64 string'e çevir
    // FileReader API kullanıyoruz — dosyayı okuyup data URL'e çevirir
    // Sonuç: "data:application/pdf;base64,JVBERi0xLjQK..."
    const base64Veri = await dosyayiBase64Cevir(dosya);

    // Mevcut belgeleri oku (varsa)
    const mevcutBelgeler = (await storageOku(ANAHTAR.BELGELER)) || {};

    // Yeni belgeyi ekle/güncelle
    mevcutBelgeler[belgeTuru] = {
      ad: dosya.name,                    // Dosya adı: "cv.pdf"
      tur: dosya.type,                   // MIME tipi: "application/pdf"
      boyut: dosya.size,                 // Byte cinsinden boyut
      veri: base64Veri,                  // Base64 kodlanmış dosya içeriği
      tarih: new Date().toISOString(),   // Yükleme tarihi
    };

    // Storage'a yaz
    const yazildi = await storageYaz(ANAHTAR.BELGELER, mevcutBelgeler);

    if (yazildi) {
      return { basarili: true, mesaj: `${dosya.name} kaydedildi.` };
    } else {
      return { basarili: false, mesaj: "Belge kaydedilemedi." };
    }
  } catch (hata) {
    console.error("[Storage] Belge kaydetme hatası:", hata);
    return { basarili: false, mesaj: hata.message };
  }
}

/**
 * BELGE OKU
 *
 * @param {string} belgeTuru - "cv" | "transkript" | "fotograf"
 * @returns {Promise<Object|null>} - { ad, tur, boyut, veri, tarih } veya null
 */
export async function belgeOku(belgeTuru) {
  const belgeler = await storageOku(ANAHTAR.BELGELER);
  return belgeler?.[belgeTuru] ?? null;
}

/**
 * TÜM BELGELERİ LİSTELE
 *
 * @returns {Promise<Object>} - { cv: {...}, transkript: {...}, ... }
 */
export async function belgeleriListele() {
  return (await storageOku(ANAHTAR.BELGELER)) || {};
}

/**
 * BELGE SİL
 *
 * @param {string} belgeTuru
 * @returns {Promise<{basarili: boolean, mesaj: string}>}
 */
export async function belgeSil(belgeTuru) {
  try {
    const belgeler = (await storageOku(ANAHTAR.BELGELER)) || {};
    delete belgeler[belgeTuru];
    await storageYaz(ANAHTAR.BELGELER, belgeler);
    return { basarili: true, mesaj: "Belge silindi." };
  } catch (hata) {
    return { basarili: false, mesaj: hata.message };
  }
}


// ============================================================
// DOSYA DÖNÜŞTÜRME YARDIMCISI
// ============================================================

/**
 * File objesini base64 data URL'e çevir
 *
 * FileReader API nasıl çalışır?
 * - readAsDataURL(dosya) → dosyayı okur
 * - Okuma bittğinde onload callback'i çağrılır
 * - result özelliğinde data URL olarak sonuç bulunur
 *
 * Biz bunu Promise ile sarıyoruz ki async/await kullanabilelim.
 * Yoksa callback hell'e düşeriz.
 *
 * @param {File} dosya - File API objesi
 * @returns {Promise<string>} - "data:mime/type;base64,..." formatında string
 */
function dosyayiBase64Cevir(dosya) {
  return new Promise((basarili, basarisiz) => {
    // FileReader = tarayıcının dosya okuma API'si
    const okuyucu = new FileReader();

    // Okuma başarılıysa
    okuyucu.onload = () => {
      // result: "data:application/pdf;base64,JVBERi0xLjQK..."
      basarili(okuyucu.result);
    };

    // Okuma başarısızsa
    okuyucu.onerror = () => {
      basarisiz(new Error("Dosya okunamadı: " + dosya.name));
    };

    // Okumayı başlat (data URL formatında)
    okuyucu.readAsDataURL(dosya);
  });
}
