<!--
  ============================================================
  Popup.svelte — Ana Popup Bileşeni (Faz 5)
  ============================================================
  
  BU COMPONENT ARTIK NE YAPIYOR?
  1. Açılışta profil var mı kontrol eder
  2. "Tara" butonuna basılınca content script'e mesaj gönderir
  3. Tarama sonuçlarını MatchRow component'leriyle listeler
  4. İstatistik kartını gösterir (X/Y alan eşleşti)
  5. "Doldur" butonu aktif olur (Faz 6'da çalışacak)
  
  MESAJ AKIŞI:
  Popup → chrome.tabs.sendMessage → content script
  Content script → sayfayı tarar → sonucu döndürür
  Popup → sonuçları ekranda gösterir
  
  ÖNEMLİ SVELTE KAVRAMLARI:
  - onMount → İlk yüklendiğinde çalışır
  - {#if} / {:else if} / {:else} → Koşullu gösterim
  - {#each} → Liste döngüsü
  - async/await → Asenkron işlemler
  - dispatch (MatchRow'dan) → Alt component'ten olay alma
  ============================================================
-->

<script>
  import { onMount } from "svelte";
  import { profilVarMi, profilOku, belgeleriListele } from "../lib/storage.js";
  import MatchRow from "./MatchRow.svelte";

  // ============================================================
  // DURUM DEĞİŞKENLERİ (STATE)
  // ============================================================
  // Svelte'de durum yönetimi çok basit: normal değişken tanımla.
  // Değişken değiştiğinde UI otomatik güncellenir.
  // React'taki useState, Redux, Context vs. hiçbirine gerek yok.

  // Sayfa durumu — popup hangi ekranı gösteriyor?
  let ekran = "yukleniyor"; 
  // Olası değerler:
  // "yukleniyor"   → İlk açılış, kontroller yapılıyor
  // "profil-yok"   → Henüz profil oluşturulmamış
  // "hazir"        → Profil var, tarama yapılabilir
  // "taraniyor"    → Content script sayfayı tarıyor
  // "sonuclar"     → Tarama sonuçları gösteriliyor
  // "hata"         → Bir şeyler ters gitti

  // Tarama sonuçları
  let alanlar = [];         // Eşleştirme sonuç listesi
  let istatistik = null;    // { toplam, eslesen, yuksek, orta, dusuk, eslesmeyen }

  // Hata/bilgi mesajları
  let mesaj = "";

  // ---- Faz 6: Doldurma durumu ----
  // Doldurma için password gerekli (profil şifreli)
  let sifreIsteniyor = false;  // Password modal göster
  let password = "";           // Kullanıcının girdiği password
  let dolduruluyor = false;    // Doldurma işlemi sürüyor mu
  let doldurmaRaporu = null;   // Doldurma sonuç raporu

  // ============================================================
  // BAŞLATMA (onMount)
  // ============================================================

  onMount(async () => {
    try {
      // Profil var mı kontrol et
      const varMi = await profilVarMi();

      if (!varMi) {
        ekran = "profil-yok";
        return;
      }

      ekran = "hazir";
    } catch (hata) {
      console.error("[Popup] Başlatma hatası:", hata);
      ekran = "hata";
      mesaj = "Eklenti başlatılamadı: " + hata.message;
    }
  });

  // ============================================================
  // SAYFA TARAMA
  // ============================================================

  /**
   * Aktif sekmedeki sayfayı tara
   *
   * Bu fonksiyon şu adımları izler:
   * 1. Aktif sekmenin ID'sini bul (chrome.tabs.query)
   * 2. Content script'i o sekmeye inject et (gerekirse)
   * 3. "SAYFAYI_TARA" mesajı gönder
   * 4. Sonuçları al ve ekranda göster
   *
   * Neden try/catch?
   * - Sekme chrome:// sayfası olabilir (erişim yasak)
   * - Content script inject edilemeyebilir
   * - Mesaj gönderilemeyebilir (sekme kapanmış olabilir)
   */
  async function sayfayiTara() {
    ekran = "taraniyor";
    mesaj = "";

    try {
      // ---- Adım 1: Aktif sekmeyi bul ----
      // chrome.tabs.query() → belirli kriterlere uyan sekmeleri döndürür
      // active: true → sadece aktif sekme
      // currentWindow: true → sadece bu pencere
      const [aktifSekme] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      // Sekme bulunamadıysa
      if (!aktifSekme) {
        ekran = "hata";
        mesaj = "Aktif sekme bulunamadı.";
        return;
      }

      // chrome:// ve edge:// sayfalarına erişim yasak
      // Bu URL'lere content script inject edilemez
      const url = aktifSekme.url || "";
      if (url.startsWith("chrome://") || url.startsWith("edge://") || url.startsWith("about:")) {
        ekran = "hata";
        mesaj = "Bu sayfada çalışılamaz. Bir web sayfası açın.";
        return;
      }

      // ---- Adım 2: Content script'i inject et ----
      // Neden inject ediyoruz?
      // manifest.json'da content_scripts tanımlı ama sayfa
      // extension yüklenmeden önce açılmış olabilir.
      // Bu durumda content script o sayfada yok — inject etmemiz lazım.
      //
      // Zaten inject edilmişse hata vermez, tekrar inject eder
      // (idempotent — birden fazla çalıştırma zararsız)
      try {
        await chrome.scripting.executeScript({
          target: { tabId: aktifSekme.id },
          files: ["src/content/index.js"],
        });
      } catch (injectHata) {
        console.warn("[Popup] Content script inject hatası:", injectHata);
        // Inject başarısız olsa bile mevcut script çalışıyor olabilir
        // devam et, mesaj göndermeyi dene
      }

      // ---- Adım 3: Kısa bekleme ----
      // Content script inject edildikten sonra birkaç ms bekle
      // ki script yüklensin ve mesaj dinleyicisi hazır olsun
      await new Promise((r) => setTimeout(r, 200));

      // ---- Adım 4: "SAYFAYI_TARA" mesajı gönder ----
      // chrome.tabs.sendMessage() → belirli bir sekmedeki
      // content script'e mesaj gönderir
      //
      // Sonuç olarak content/index.js'teki sayfayiTara()
      // fonksiyonunun döndürdüğü objeyi alırız:
      // { basarili, alanlar, istatistik, mesaj }
      const sonuc = await chrome.tabs.sendMessage(aktifSekme.id, {
        tip: "SAYFAYI_TARA",
      });

      // ---- Adım 5: Sonuçları işle ----
      if (sonuc && sonuc.basarili) {
        alanlar = sonuc.alanlar || [];
        istatistik = sonuc.istatistik || null;
        mesaj = sonuc.mesaj || "";
        ekran = "sonuclar";
      } else {
        ekran = "hata";
        mesaj = sonuc?.mesaj || "Tarama başarısız oldu.";
      }
    } catch (hata) {
      console.error("[Popup] Tarama hatası:", hata);
      ekran = "hata";
      mesaj = "Sayfayla iletişim kurulamadı. Sayfayı yenileyip tekrar deneyin.";
    }
  }

  // ============================================================
  // FORMU DOLDUR (FAZ 6 — GERÇEK İMPLEMENTASYON)
  // ============================================================

  // Adım 1: Kullanıcıdan password iste
  // Profil şifreli olduğu için çözmek lazım
  function formuDoldur() {
    sifreIsteniyor = true;
    password = "";
    doldurmaRaporu = null;
  }

  // Adım 2: Password girildi — profili çöz ve doldur
  async function sifreIleDevam() {
    if (!password) {
      mesaj = "Şifre boş olamaz.";
      return;
    }

    sifreIsteniyor = false;
    dolduruluyor = true;
    mesaj = "";

    try {
      // ---- Profili storage'dan oku ve çöz ----
      // profilOku(password) → şifreli veriyi çözer
      // Yanlış password → { basarili: false, mesaj: "Şifre yanlış!" }
      const profilSonuc = await profilOku(password);

      if (!profilSonuc.basarili) {
        mesaj = profilSonuc.mesaj;
        dolduruluyor = false;
        // Yanlış şifre ise tekrar sor
        sifreIsteniyor = true;
        return;
      }

      // ---- Belgeleri de oku (dosya inject için) ----
      const belgeler = await belgeleriListele();

      // ---- Aktif sekmeyi bul ----
      const [aktifSekme] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (!aktifSekme) {
        mesaj = "Aktif sekme bulunamadı.";
        dolduruluyor = false;
        return;
      }

      // ---- Content script'e "DOLDUR" mesajı gönder ----
      // Gönderilen veri:
      // - profilVerisi: çözülmüş profil objesi
      // - eslestirmeler: popup'taki güncel eşleştirme listesi
      //   (kullanıcı dropdown'dan değiştirmiş olabilir)
      // - belgeler: CV, transkript vb. (base64)
      const rapor = await chrome.tabs.sendMessage(aktifSekme.id, {
        tip: "FORMU_DOLDUR",
        veri: {
          profilVerisi: profilSonuc.veri,
          eslestirmeler: alanlar,
          belgeler: belgeler,
        },
      });

      // ---- Sonucu göster ----
      if (rapor && rapor.basarili) {
        doldurmaRaporu = rapor;
        mesaj = rapor.mesaj;
      } else {
        mesaj = rapor?.mesaj || "Doldurma başarısız oldu.";
      }
    } catch (hata) {
      console.error("[Popup] Doldurma hatası:", hata);
      mesaj = "Doldurma sırasında hata: " + hata.message;
    } finally {
      dolduruluyor = false;
      password = ""; // Şifreyi temizle (güvenlik)
    }
  }

  // Password modal'ını kapat
  function sifreIptal() {
    sifreIsteniyor = false;
    password = "";
  }

  // ============================================================
  // YARDIMCI FONKSİYONLAR
  // ============================================================

  // Ayarlar sayfasını aç
  function ayarlariAc() {
    chrome.runtime.openOptionsPage();
  }

  // MatchRow'dan gelen "eşleştirme değişti" olayını yakala
  // Kullanıcı dropdown'dan farklı alan seçtiğinde tetiklenir
  function eslestirmeDegisti(event) {
    const { alanId, yeniProfilAlani } = event.detail;

    // alanlar dizisinde ilgili satırı bul ve güncelle
    alanlar = alanlar.map((alan) => {
      if (alan.id === alanId) {
        if (yeniProfilAlani) {
          // Yeni eşleştirme seçildi — alternatiflerden bul
          const yeniEslestirme = alan.tumEslesmeler?.find(
            (e) => e.profilAlani === yeniProfilAlani
          ) || { profilAlani: yeniProfilAlani, skor: 100, guven: "yuksek" };
          
          return { ...alan, eslestirme: yeniEslestirme };
        } else {
          // "Doldurma" seçildi — eşleştirmeyi kaldır
          return { ...alan, eslestirme: null };
        }
      }
      return alan;
    });

    // İstatistikleri yeniden hesapla
    yenidenHesapla();
  }

  // İstatistikleri yeniden hesapla (eşleştirme değiştiğinde)
  function yenidenHesapla() {
    if (!alanlar.length) return;

    let eslesen = 0, yuksek = 0, orta = 0, dusuk = 0;

    for (const alan of alanlar) {
      if (alan.eslestirme) {
        eslesen++;
        const g = alan.eslestirme.guven;
        if (g === "yuksek") yuksek++;
        else if (g === "orta") orta++;
        else dusuk++;
      }
    }

    istatistik = {
      toplam: alanlar.length,
      eslesen, yuksek, orta, dusuk,
      eslesmeyen: alanlar.length - eslesen,
    };
  }
</script>

<!-- ============================================================ -->
<!-- POPUP HTML İÇERİĞİ                                          -->
<!-- ============================================================ -->

<main>
  <!-- Başlık — her ekranda görünür -->
  <header>
    <h1>StajDoldurucu</h1>
  </header>

  <!-- ===== EKRAN: Yükleniyor ===== -->
  {#if ekran === "yukleniyor"}
    <div class="merkez">
      <p class="soluk">Kontrol ediliyor...</p>
    </div>

  <!-- ===== EKRAN: Profil Yok ===== -->
  {:else if ekran === "profil-yok"}
    <div class="kart uyari-kart">
      <p class="kart-baslik">Profil gerekli</p>
      <p class="kart-aciklama">
        Önce profilini oluşturman gerekiyor.
        Bilgilerini bir kez girersen, formlar otomatik dolacak.
      </p>
    </div>
    <button class="btn btn-birincil" on:click={ayarlariAc}>
      Profil Oluştur
    </button>

  <!-- ===== EKRAN: Hazır (tarama bekleniyor) ===== -->
  {:else if ekran === "hazir"}
    <div class="kart bilgi-kart">
      <p class="kart-baslik">Hazır</p>
      <p class="kart-aciklama">
        Bir staj formu sayfasını aç, sonra aşağıdaki butona bas.
      </p>
    </div>
    <button class="btn btn-birincil" on:click={sayfayiTara}>
      Sayfayı Tara
    </button>
    <button class="btn btn-ikincil" on:click={ayarlariAc}>
      Profil Ayarları
    </button>

  <!-- ===== EKRAN: Taranıyor ===== -->
  {:else if ekran === "taraniyor"}
    <div class="merkez">
      <div class="spinner"></div>
      <p class="soluk">Sayfa taranıyor...</p>
    </div>

  <!-- ===== EKRAN: Tarama Sonuçları ===== -->
  {:else if ekran === "sonuclar"}
    
    <!-- İstatistik kartı -->
    {#if istatistik}
      <div class="istatistik-kart">
        <div class="ist-sayi">{istatistik.eslesen}<span class="ist-toplam">/{istatistik.toplam}</span></div>
        <div class="ist-etiket">alan eşleştirildi</div>
        <!-- Renk göstergeleri -->
        <div class="ist-detay">
          {#if istatistik.yuksek > 0}
            <span class="rozet rozet-yuksek">{istatistik.yuksek} yüksek</span>
          {/if}
          {#if istatistik.orta > 0}
            <span class="rozet rozet-orta">{istatistik.orta} orta</span>
          {/if}
          {#if istatistik.dusuk > 0}
            <span class="rozet rozet-dusuk">{istatistik.dusuk} düşük</span>
          {/if}
          {#if istatistik.eslesmeyen > 0}
            <span class="rozet rozet-yok">{istatistik.eslesmeyen} eşleşmedi</span>
          {/if}
        </div>
      </div>
    {/if}

    <!-- Eşleştirme listesi -->
    {#if alanlar.length > 0}
      <div class="liste">
        {#each alanlar as alan (alan.id)}
          <MatchRow {alan} on:degistir={eslestirmeDegisti} />
        {/each}
      </div>
    {:else}
      <div class="merkez">
        <p class="soluk">{mesaj || "Bu sayfada doldurulabilir alan bulunamadı."}</p>
      </div>
    {/if}

    <!-- Doldurma raporu (başarılı doldurma sonrası) -->
    {#if doldurmaRaporu}
      <div class="kart basari-kart">
        <p class="kart-baslik">{doldurmaRaporu.doldurulan} alan dolduruldu</p>
        <p class="kart-aciklama">{doldurmaRaporu.mesaj}</p>
      </div>
    {/if}

    <!-- Password modal -->
    {#if sifreIsteniyor}
      <div class="sifre-modal">
        <p class="sifre-baslik">Profil şifrenizi girin</p>
        <p class="sifre-aciklama">Profil veriniz şifreli — çözmek için master şifre gerekli.</p>
        <input
          type="password"
          bind:value={password}
          placeholder="Master şifre..."
          on:keydown={(e) => e.key === "Enter" && sifreIleDevam()}
          class="sifre-input"
        />
        <div class="sifre-butonlar">
          <button class="btn btn-birincil" on:click={sifreIleDevam}>Doldur</button>
          <button class="btn btn-ikincil" on:click={sifreIptal}>İptal</button>
        </div>
      </div>
    {/if}

    <!-- Doldurma yükleniyor -->
    {#if dolduruluyor}
      <div class="merkez">
        <div class="spinner"></div>
        <p class="soluk">Form dolduruluyor...</p>
      </div>
    {/if}

    <!-- Eylem butonları -->
    {#if !sifreIsteniyor && !dolduruluyor}
      <div class="eylemler">
        <button 
          class="btn btn-birincil" 
          on:click={formuDoldur}
          disabled={!istatistik || istatistik.eslesen === 0}
        >
          Formu Doldur ({istatistik?.eslesen || 0} alan)
        </button>
        <button class="btn btn-ikincil" on:click={sayfayiTara}>
          Tekrar Tara
        </button>
      </div>
    {/if}

  <!-- ===== EKRAN: Hata ===== -->
  {:else if ekran === "hata"}
    <div class="kart hata-kart">
      <p class="kart-baslik">Sorun oluştu</p>
      <p class="kart-aciklama">{mesaj}</p>
    </div>
    <button class="btn btn-ikincil" on:click={sayfayiTara}>
      Tekrar Dene
    </button>
    <button class="btn btn-ikincil" on:click={ayarlariAc}>
      Profil Ayarları
    </button>
  {/if}
</main>

<!-- ============================================================ -->
<!-- STİLLER                                                       -->
<!-- ============================================================ -->
<style>
  main {
    width: 360px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    /* max-height: popup çok uzun olmasın, scroll olsun */
    max-height: 500px;
    overflow-y: auto;
  }

  /* ---- Başlık ---- */
  header {
    text-align: center;
    padding-bottom: 8px;
    border-bottom: 1px solid #f0f0f0;
  }

  h1 { margin: 0; font-size: 16px; font-weight: 600; color: #1a1a1a; }

  /* ---- Merkez hizalama ---- */
  .merkez { text-align: center; padding: 16px 0; }
  .soluk { font-size: 13px; color: #999; margin: 4px 0 0; }

  /* ---- Yükleme animasyonu ---- */
  /* 
    CSS animation ile dönen bir halka.
    @keyframes → animasyon tanımı
    border-top rengi geri kalanından farklı → dönerken görünür
  */
  .spinner {
    width: 24px;
    height: 24px;
    border: 2.5px solid #e5e7eb;
    border-top-color: #3b82f6;
    border-radius: 50%;
    animation: don 0.7s linear infinite;
    margin: 0 auto 8px;
  }
  @keyframes don {
    to { transform: rotate(360deg); }
  }

  /* ---- Kartlar ---- */
  .kart {
    padding: 12px 14px;
    border-radius: 8px;
  }

  .kart-baslik { margin: 0 0 2px; font-size: 13px; font-weight: 600; }
  .kart-aciklama { margin: 0; font-size: 12px; line-height: 1.5; }

  .bilgi-kart {
    background: #eff6ff;
  }
  .bilgi-kart .kart-baslik { color: #1e40af; }
  .bilgi-kart .kart-aciklama { color: #3b82f6; }

  .uyari-kart {
    background: #fef9f0;
  }
  .uyari-kart .kart-baslik { color: #92400e; }
  .uyari-kart .kart-aciklama { color: #b45309; }

  .hata-kart {
    background: #fef2f2;
  }
  .hata-kart .kart-baslik { color: #991b1b; }
  .hata-kart .kart-aciklama { color: #dc2626; }

  /* ---- İstatistik Kartı ---- */
  .istatistik-kart {
    text-align: center;
    padding: 12px;
    background: #f8faf8;
    border-radius: 8px;
    border: 1px solid #e5e7eb;
  }

  .ist-sayi {
    font-size: 28px;
    font-weight: 700;
    color: #22c55e;
    line-height: 1;
  }

  .ist-toplam {
    font-size: 16px;
    font-weight: 400;
    color: #999;
  }

  .ist-etiket {
    font-size: 12px;
    color: #888;
    margin-top: 2px;
  }

  .ist-detay {
    display: flex;
    justify-content: center;
    gap: 4px;
    margin-top: 8px;
    flex-wrap: wrap;
  }

  /* ---- Rozetler (güven seviyeleri) ---- */
  .rozet {
    font-size: 10px;
    padding: 2px 7px;
    border-radius: 10px;
    font-weight: 500;
  }

  .rozet-yuksek { background: #dcfce7; color: #166534; }
  .rozet-orta { background: #fef9c3; color: #854d0e; }
  .rozet-dusuk { background: #fef2f2; color: #991b1b; }
  .rozet-yok { background: #f1f5f9; color: #64748b; }

  /* ---- Eşleştirme Listesi ---- */
  .liste {
    display: flex;
    flex-direction: column;
    gap: 2px;
    /* Scroll olabilir eğer çok alan varsa */
    max-height: 260px;
    overflow-y: auto;
  }

  /* ---- Eylem Butonları ---- */
  .eylemler {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  /* ---- Butonlar ---- */
  .btn {
    width: 100%;
    padding: 9px 14px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    border: none;
    transition: background 0.15s ease;
  }

  .btn-birincil { background: #3b82f6; color: white; }
  .btn-birincil:hover:not(:disabled) { background: #2563eb; }
  .btn-birincil:disabled { background: #93c5fd; cursor: not-allowed; }
  .btn-ikincil { background: #f1f5f9; color: #475569; }
  .btn-ikincil:hover { background: #e2e8f0; }

  /* ---- Faz 6: Password modal ---- */
  .sifre-modal {
    background: #fff;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 14px;
  }

  .sifre-baslik {
    margin: 0 0 2px;
    font-size: 13px;
    font-weight: 600;
    color: #374151;
  }

  .sifre-aciklama {
    margin: 0 0 10px;
    font-size: 11px;
    color: #999;
  }

  .sifre-input {
    width: 100%;
    padding: 8px 10px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 13px;
    margin-bottom: 10px;
    box-sizing: border-box;
  }

  .sifre-input:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
  }

  .sifre-butonlar {
    display: flex;
    gap: 6px;
  }

  .sifre-butonlar .btn {
    flex: 1;
  }

  /* ---- Başarı kartı ---- */
  .basari-kart {
    background: #dcfce7;
    border: 1px solid #bbf7d0;
  }

  .basari-kart .kart-baslik { color: #166534; }
  .basari-kart .kart-aciklama { color: #15803d; }
</style>
