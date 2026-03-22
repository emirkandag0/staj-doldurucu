<!--
  ============================================================
  Options.svelte — Profil Ayarları Sayfası (Faz 2)
  ============================================================
  
  FAZ 1'DEN FARKLAR:
  - Artık profil verisi şifreli olarak chrome.storage'a kaydediliyor
  - Sayfa açıldığında mevcut profil yükleniyor
  - Master password sistemi eklendi
  - Dosya yükleme bileşeni (FileUploader) entegre edildi
  - Kaydetme/yükleme durumları kullanıcıya gösteriliyor
  
  SVELTE KAVRAMLARI (bu dosyada göreceklerin):
  - bind:value  → İki yönlü veri bağlama (input değişince değişken güncellenir, tersi de)
  - on:click    → Olay dinleyici (tıklama)
  - {#if}       → Koşullu gösterim
  - {#each}     → Liste döngüsü
  - onMount()   → Bileşen DOM'a monte edildiğinde çalışan fonksiyon
                   (React'taki useEffect(() => {}, []) gibi)
  - $:          → Reaktif ifade — bağımlılıkları değişince otomatik çalışır
  ============================================================
-->

<script>
  // ---- Modül İçe Aktarmaları ----
  // import: başka dosyadan fonksiyon veya değer almak
  // ES Modules standardı (tarayıcıların desteklediği modern yöntem)
  
  import { onMount } from "svelte";
  // onMount: bileşen ilk kez ekrana yerleştirildiğinde çalışır
  // Neden constructor'da değil de onMount'ta yapıyoruz?
  // Çünkü constructor'da DOM henüz hazır değil,
  // onMount'ta DOM hazır ve chrome API'leri erişilebilir.

  import {
    profilOlustur,
    profilOku,
    profilGuncelle,
    profilVarMi,
    belgeKaydet,
    belgeleriListele,
    belgeSil,
  } from "../lib/storage.js";

  import {
    apiKeyOku,
    apiKeyKaydet,
    apiKeySil,
    apiKeyVarMi,
  } from "../lib/ai-client.js";

  // ---- Sayfa Durumu ----
  // Bu değişkenler sayfanın "durumunu" (state) tutar.
  // Svelte'de bir değişken değiştiğinde UI otomatik güncellenir.
  // React'taki useState'in çok daha basit hali.

  // Uygulama hangi ekranda?
  // "yukleniyor"    → Sayfa açılıyor, storage kontrol ediliyor
  // "sifre-sor"     → Mevcut profil var, password sor
  // "sifre-olustur" → İlk kez, yeni password belirle
  // "form"          → Ana profil formu
  let ekran = "yukleniyor";

  // Master password (kullanıcının girdiği)
  let password = "";
  let passwordTekrar = ""; // İlk oluşturmada onay için

  // Durum mesajları (kaydetme, hata vb.)
  let durum = { tip: "", mesaj: "" }; // tip: "basari" | "hata" | "yukleniyor"

  // ---- Profil Verisi ----
  // Bu obje Options formundaki TÜM alanları temsil eder.
  // bind:value ile form alanlarına bağlı — kullanıcı yazdıkça güncellenir.
  let profil = bosProfil();

  // Yüklenen belgeler listesi
  let belgeler = {};

  // ---- API Key durumu (Faz 7) ----
  let apiKey = "";           // Kullanıcının girdiği API key
  let apiKeyKayitli = false; // Key kayıtlı mı?
  let apiKeyKalici = false;  // Kalıcı mı kaydetsin? (checkbox)

  // ---- Boş profil şablonu ----
  // Fonksiyon olarak tanımladık ki her çağrıldığında
  // yeni bir obje dönsün (referans paylaşımı sorunu olmasın)
  function bosProfil() {
    return {
      adSoyad: "",
      tcKimlik: "",
      dogumTarihi: "",
      telefon: "",
      eposta: "",
      adres: "",
      universite: "",
      fakulte: "",
      bolum: "",
      sinif: "",
      ogrenciNo: "",
      gpa: "",
      danisman: "",
      stajTuru: "",
      stajDonemi: "",
      sgkNo: "",
    };
  }

  // ---- Sayfa Yüklendiğinde ----
  // onMount içindeki kod, bileşen ekrana yerleştirildiğinde bir kez çalışır.
  // Burada yapılan iş: "Daha önce profil oluşturulmuş mu?" kontrolü.
  onMount(async () => {
    try {
      const varMi = await profilVarMi();

      if (varMi) {
        // Profil var → password sor ekranına git
        ekran = "sifre-sor";
      } else {
        // Profil yok → ilk kurulum, password oluştur ekranı
        ekran = "sifre-olustur";
      }
    } catch (hata) {
      console.error("[Options] Başlatma hatası:", hata);
      // Hata olursa güvenli tarafta kal → password oluştur ekranı
      ekran = "sifre-olustur";
    }
  });


  // ============================================================
  // EKRAN FONKSİYONLARI
  // ============================================================

  /**
   * Mevcut profil için password doğrula ve profili yükle
   */
  async function sifreDogrula() {
    if (!password) {
      durum = { tip: "hata", mesaj: "Şifre boş olamaz." };
      return;
    }

    durum = { tip: "yukleniyor", mesaj: "Profil yükleniyor..." };

    const sonuc = await profilOku(password);

    if (sonuc.basarili) {
      // Profil başarıyla çözüldü → form alanlarına doldur
      profil = { ...bosProfil(), ...sonuc.veri };

      // Belgeleri de yükle
      belgeler = await belgeleriListele();

      durum = { tip: "basari", mesaj: "Profil yüklendi!" };

      // Kısa bir süre sonra durumu temizle ve forma geç
      setTimeout(() => {
        durum = { tip: "", mesaj: "" };
        ekran = "form";
        apiKeyDurumKontrol();
      }, 800);
    } else {
      durum = { tip: "hata", mesaj: sonuc.mesaj };
      password = "";
    }
  }

  /**
   * İlk kez profil oluştur (yeni password belirle)
   */
  async function ilkProfilOlustur() {
    // Validasyon kontrolleri
    if (!password) {
      durum = { tip: "hata", mesaj: "Şifre boş olamaz." };
      return;
    }

    if (password.length < 4) {
      durum = { tip: "hata", mesaj: "Şifre en az 4 karakter olmalı." };
      return;
    }

    if (password !== passwordTekrar) {
      durum = { tip: "hata", mesaj: "Şifreler eşleşmiyor!" };
      return;
    }

    durum = { tip: "yukleniyor", mesaj: "Profil oluşturuluyor..." };

    // Boş profil ile oluştur (kullanıcı sonra dolduracak)
    const sonuc = await profilOlustur(profil, password);

    if (sonuc.basarili) {
      durum = { tip: "basari", mesaj: "Şifre belirlendi! Forma yönlendiriliyorsunuz..." };
      setTimeout(() => {
        durum = { tip: "", mesaj: "" };
        ekran = "form";
        apiKeyDurumKontrol();
      }, 1000);
    } else {
      durum = { tip: "hata", mesaj: sonuc.mesaj };
    }
  }

  /**
   * Profil formunu kaydet
   */
  async function kaydet() {
    durum = { tip: "yukleniyor", mesaj: "Kaydediliyor..." };

    const sonuc = await profilGuncelle(profil, password);

    if (sonuc.basarili) {
      durum = { tip: "basari", mesaj: "Profil kaydedildi!" };
      // Mesaj kalıcı — kullanıcı forma dokunana kadar gösterilir
    } else {
      durum = { tip: "hata", mesaj: sonuc.mesaj };
    }
  }

  // Kullanıcı formu düzenlemeye başlayınca başarı mesajını temizle
  function formDegisti() {
    if (durum.tip === "basari") durum = { tip: "", mesaj: "" };
  }

  /**
   * Belge yükleme handler'ı
   * FileUploader bileşeninden gelen olay (event) ile tetiklenir
   */
  async function belgeYukle(event) {
    // event.detail → Svelte custom event'inden gelen veri
    // { belgeTuru: "cv", dosya: File }
    const { belgeTuru, dosya } = event.detail;

    durum = { tip: "yukleniyor", mesaj: `${dosya.name} yükleniyor...` };

    const sonuc = await belgeKaydet(belgeTuru, dosya);

    if (sonuc.basarili) {
      // Belge listesini güncelle
      belgeler = await belgeleriListele();
      durum = { tip: "basari", mesaj: sonuc.mesaj };
      setTimeout(() => { durum = { tip: "", mesaj: "" }; }, 2000);
    } else {
      durum = { tip: "hata", mesaj: sonuc.mesaj };
    }
  }

  /**
   * Belge silme
   */
  async function belgeSilHandler(belgeTuru) {
    if (!confirm("Bu belgeyi silmek istediğinize emin misiniz?")) return;

    const sonuc = await belgeSil(belgeTuru);
    if (sonuc.basarili) {
      belgeler = await belgeleriListele();
      durum = { tip: "basari", mesaj: "Belge silindi." };
      setTimeout(() => { durum = { tip: "", mesaj: "" }; }, 2000);
    }
  }

  // ============================================================
  // API KEY İŞLEMLERİ (FAZ 7)
  // ============================================================

  /**
   * Sayfa form ekranına geçtiğinde API key durumunu kontrol et
   */
  async function apiKeyDurumKontrol() {
    apiKeyKayitli = await apiKeyVarMi();
    if (apiKeyKayitli) {
      const key = await apiKeyOku();
      // Key'in sadece son 4 karakterini göster (güvenlik)
      apiKey = key ? "sk-ant-•••••" + key.slice(-4) : "";
    }
  }

  /**
   * API key kaydet
   */
  async function apiKeyKaydetHandler() {
    if (!apiKey || !apiKey.startsWith("sk-ant-")) {
      durum = { tip: "hata", mesaj: "Geçersiz API key. 'sk-ant-' ile başlamalı." };
      return;
    }

    const basarili = await apiKeyKaydet(apiKey, apiKeyKalici);
    if (basarili) {
      apiKeyKayitli = true;
      durum = { tip: "basari", mesaj: "API key kaydedildi." };
      // Güvenlik: key'i maskele
      apiKey = "sk-ant-•••••" + apiKey.slice(-4);
      setTimeout(() => { durum = { tip: "", mesaj: "" }; }, 2000);
    } else {
      durum = { tip: "hata", mesaj: "API key kaydedilemedi." };
    }
  }

  /**
   * API key sil
   */
  async function apiKeySilHandler() {
    if (!confirm("API key silinsin mi?")) return;
    await apiKeySil();
    apiKeyKayitli = false;
    apiKey = "";
    durum = { tip: "basari", mesaj: "API key silindi." };
    setTimeout(() => { durum = { tip: "", mesaj: "" }; }, 2000);
  }
</script>

<!-- ============================================================ -->
<!-- SAYFA İÇERİĞİ — Ekrana göre farklı görünüm                  -->
<!-- ============================================================ -->

<div class="konteyner">
  <header>
    <h1>StajDoldurucu</h1>
    <p>Profil bilgilerini bir kez gir, staj formlarını otomatik doldur.</p>
  </header>

  <!-- Durum mesajı — form ekranında başarı mesajı butonun altında gösterilir -->
  {#if durum.mesaj && !(ekran === "form" && (durum.tip === "basari" || durum.tip === "yukleniyor"))}
    <div class="durum durum-{durum.tip}">
      {durum.mesaj}
    </div>
  {/if}

  <!-- ===== EKRAN: Yükleniyor ===== -->
  {#if ekran === "yukleniyor"}
    <div class="merkez-kutu">
      <p>Yükleniyor...</p>
    </div>

  <!-- ===== EKRAN: Şifre Sor (mevcut profil) ===== -->
  {:else if ekran === "sifre-sor"}
    <div class="merkez-kutu">
      <h2>Profil Kilidini Aç</h2>
      <p class="aciklama">Profilini görüntülemek için master şifreni gir.</p>
      
      <div class="alan">
        <label for="pw">Master Şifre</label>
        <input
          id="pw"
          type="password"
          bind:value={password}
          placeholder="Şifreni gir..."
          on:keydown={(e) => e.key === "Enter" && sifreDogrula()}
        />
      </div>

      <button class="btn btn-birincil" on:click={sifreDogrula}>
        Kilidi Aç
      </button>
    </div>

  <!-- ===== EKRAN: İlk Kurulum (yeni password) ===== -->
  {:else if ekran === "sifre-olustur"}
    <div class="merkez-kutu">
      <h2>Master Şifre Belirle</h2>
      <p class="aciklama">
        Bu şifre profil verilerini korumak için kullanılacak.
        Unutursan verilere erişemezsin — bir yere not et!
      </p>
      
      <div class="alan">
        <label for="pw1">Şifre</label>
        <input
          id="pw1"
          type="password"
          bind:value={password}
          placeholder="En az 4 karakter"
        />
      </div>

      <div class="alan">
        <label for="pw2">Şifre Tekrar</label>
        <input
          id="pw2"
          type="password"
          bind:value={passwordTekrar}
          placeholder="Aynı şifreyi tekrar gir"
          on:keydown={(e) => e.key === "Enter" && ilkProfilOlustur()}
        />
      </div>

      <button class="btn btn-birincil" on:click={ilkProfilOlustur}>
        Şifreyi Belirle ve Devam Et
      </button>
    </div>

  <!-- ===== EKRAN: Ana Profil Formu ===== -->
  {:else if ekran === "form"}
    <form on:submit|preventDefault={kaydet} on:input={formDegisti}>
      
      <!-- Kişisel Bilgiler -->
      <section class="bolum">
        <h2>Kişisel Bilgiler</h2>
        
        <div class="alan-grubu">
          <div class="alan">
            <label for="adSoyad">Ad Soyad</label>
            <input id="adSoyad" type="text" bind:value={profil.adSoyad}
              placeholder="Örn: Emirkan Yılmaz" />
          </div>
          <div class="alan">
            <label for="tcKimlik">TC Kimlik No</label>
            <input id="tcKimlik" type="text" bind:value={profil.tcKimlik}
              placeholder="11 haneli TC kimlik numarası" maxlength="11" />
          </div>
        </div>

        <div class="alan-grubu">
          <div class="alan">
            <label for="dogumTarihi">Doğum Tarihi</label>
            <input id="dogumTarihi" type="date" bind:value={profil.dogumTarihi} />
          </div>
          <div class="alan">
            <label for="telefon">Telefon</label>
            <input id="telefon" type="tel" bind:value={profil.telefon}
              placeholder="05XX XXX XX XX" />
          </div>
        </div>

        <div class="alan">
          <label for="eposta">E-posta</label>
          <input id="eposta" type="email" bind:value={profil.eposta}
            placeholder="ornek@mail.com" />
        </div>

        <div class="alan">
          <label for="adres">Adres</label>
          <textarea id="adres" bind:value={profil.adres}
            placeholder="Açık adresiniz" rows="2"></textarea>
        </div>
      </section>

      <!-- Eğitim Bilgileri -->
      <section class="bolum">
        <h2>Eğitim Bilgileri</h2>
        
        <div class="alan-grubu">
          <div class="alan">
            <label for="universite">Üniversite</label>
            <input id="universite" type="text" bind:value={profil.universite}
              placeholder="Örn: Ankara Yıldırım Beyazıt Üniversitesi" />
          </div>
          <div class="alan">
            <label for="fakulte">Fakülte</label>
            <input id="fakulte" type="text" bind:value={profil.fakulte}
              placeholder="Örn: Mühendislik ve Doğa Bilimleri" />
          </div>
        </div>

        <div class="alan-grubu">
          <div class="alan">
            <label for="bolum">Bölüm</label>
            <input id="bolum" type="text" bind:value={profil.bolum}
              placeholder="Örn: Yazılım Mühendisliği" />
          </div>
          <div class="alan">
            <label for="sinif">Sınıf</label>
            <input id="sinif" type="text" bind:value={profil.sinif} placeholder="Örn: 3" />
          </div>
        </div>

        <div class="alan-grubu">
          <div class="alan">
            <label for="ogrenciNo">Öğrenci No</label>
            <input id="ogrenciNo" type="text" bind:value={profil.ogrenciNo}
              placeholder="Öğrenci numaranız" />
          </div>
          <div class="alan">
            <label for="gpa">GPA / Not Ortalaması</label>
            <input id="gpa" type="text" bind:value={profil.gpa} placeholder="Örn: 3.25" />
          </div>
        </div>

        <div class="alan">
          <label for="danisman">Danışman Adı</label>
          <input id="danisman" type="text" bind:value={profil.danisman}
            placeholder="Staj danışmanınızın adı soyadı" />
        </div>
      </section>

      <!-- Staj Bilgileri -->
      <section class="bolum">
        <h2>Staj Bilgileri</h2>
        
        <div class="alan-grubu">
          <div class="alan">
            <label for="stajTuru">Staj Türü</label>
            <select id="stajTuru" bind:value={profil.stajTuru}>
              <option value="">Seçiniz...</option>
              <option value="zorunlu">Zorunlu Staj</option>
              <option value="gonullu">Gönüllü Staj</option>
              <option value="yaz">Yaz Stajı</option>
            </select>
          </div>
          <div class="alan">
            <label for="stajDonemi">Staj Dönemi</label>
            <input id="stajDonemi" type="text" bind:value={profil.stajDonemi}
              placeholder="Örn: 2025 Yaz" />
          </div>
        </div>

        <div class="alan">
          <label for="sgkNo">SGK Numarası</label>
          <input id="sgkNo" type="text" bind:value={profil.sgkNo}
            placeholder="SGK sicil numaranız (varsa)" />
        </div>
      </section>

      <!-- Belgeler Bölümü -->
      <section class="bolum">
        <h2>Belgeler</h2>
        <p class="bolum-aciklama">
          CV, transkript ve fotoğraf yükleyin. Form doldururken
          dosya alanlarına otomatik eklenecek.
        </p>

        <!-- Her belge türü için bir yükleme alanı -->
        {#each [
          { tur: "cv", etiket: "CV / Özgeçmiş", kabul: ".pdf,.doc,.docx" },
          { tur: "transkript", etiket: "Transkript", kabul: ".pdf,.jpg,.png" },
          { tur: "fotograf", etiket: "Vesikalık Fotoğraf", kabul: ".jpg,.jpeg,.png" },
        ] as belge}
          <div class="belge-satir">
            <div class="belge-bilgi">
              <span class="belge-etiket">{belge.etiket}</span>
              {#if belgeler[belge.tur]}
                <span class="belge-ad">{belgeler[belge.tur].ad}</span>
                <button type="button" class="btn-kucuk btn-sil"
                  on:click={() => belgeSilHandler(belge.tur)}>
                  Sil
                </button>
              {:else}
                <span class="belge-yok">Yüklenmedi</span>
              {/if}
            </div>
            <label class="btn-kucuk btn-yukle">
              {belgeler[belge.tur] ? "Değiştir" : "Yükle"}
              <input
                type="file"
                accept={belge.kabul}
                style="display:none"
                on:change={(e) => {
                  const dosya = e.target.files[0];
                  if (dosya) belgeYukle({ detail: { belgeTuru: belge.tur, dosya } });
                }}
              />
            </label>
          </div>
        {/each}
      </section>

      <!-- ===== Claude API Ayarları (Faz 7) ===== -->
      <section class="bolum">
        <h2>Claude API (Opsiyonel)</h2>
        <p class="bolum-aciklama">
          Keyword motoru eşleştiremediğinde Claude AI devreye girer.
          Bu özellik opsiyoneldir — API key olmadan da eklenti çalışır.
          Key'i console.anthropic.com adresinden alabilirsin.
        </p>

        {#if apiKeyKayitli}
          <!-- Key kayıtlı — maskeli göster + sil butonu -->
          <div class="api-durum">
            <span class="api-aktif">AI aktif</span>
            <span class="api-key-maskeli">{apiKey}</span>
            <button type="button" class="btn-kucuk btn-sil" on:click={apiKeySilHandler}>
              Kaldır
            </button>
          </div>
        {:else}
          <!-- Key yok — giriş alanı göster -->
          <div class="alan">
            <label for="apiKey">Claude API Key</label>
            <input
              id="apiKey"
              type="password"
              bind:value={apiKey}
              placeholder="sk-ant-..."
            />
          </div>

          <div class="api-secenekler">
            <label class="checkbox-label">
              <input type="checkbox" bind:checked={apiKeyKalici} />
              <span>Kalıcı kaydet (tarayıcı kapansa bile)</span>
            </label>
            <p class="api-uyari">
              Kalıcı kaydetmezsen her oturumda tekrar girmen gerekir (daha güvenli).
            </p>
          </div>

          <button type="button" class="btn-kucuk btn-yukle" on:click={apiKeyKaydetHandler}>
            API Key Kaydet
          </button>
        {/if}
      </section>

      <!-- Kaydet Butonu -->
      <div class="eylemler">
        <button type="submit" class="btn btn-birincil"
          disabled={durum.tip === "yukleniyor"}>
          {durum.tip === "yukleniyor" ? "Kaydediliyor..." : "Profili Kaydet"}
        </button>

        {#if durum.tip === "yukleniyor"}
          <p class="kayit-bekle">Kaydediliyor, lütfen bekleyin...</p>
        {/if}

        {#if durum.tip === "basari"}
          <div class="kayit-basari">
            <span class="kayit-basari-ikon">✓</span>
            <div class="kayit-basari-metin">
              <strong>Profil başarıyla kaydedildi!</strong>
              <p>Bu sayfayı kapatabilirsiniz. Eklenti artık güncel bilgilerinizle çalışacak.</p>
            </div>
          </div>
        {/if}
      </div>
    </form>
  {/if}
</div>

<!-- ============================================================ -->
<!-- STİL TANIMLARI                                                -->
<!-- ============================================================ -->
<style>
  .konteyner {
    max-width: 680px;
    margin: 0 auto;
    padding: 32px 24px;
  }

  header {
    margin-bottom: 32px;
  }

  header h1 {
    font-size: 24px;
    font-weight: 700;
    color: #1a1a1a;
    margin-bottom: 4px;
  }

  header p {
    font-size: 14px;
    color: #888;
  }

  /* ---- Durum Mesajı ---- */
  .durum {
    padding: 10px 16px;
    border-radius: 8px;
    font-size: 14px;
    margin-bottom: 16px;
    transition: all 0.2s ease;
  }

  .durum-basari {
    background: #dcfce7;
    color: #166534;
    border: 1px solid #bbf7d0;
  }

  .durum-hata {
    background: #fef2f2;
    color: #991b1b;
    border: 1px solid #fecaca;
  }

  .durum-yukleniyor {
    background: #eff6ff;
    color: #1e40af;
    border: 1px solid #bfdbfe;
  }

  /* ---- Merkez Kutu (şifre ekranları) ---- */
  .merkez-kutu {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    padding: 32px;
    max-width: 400px;
    margin: 40px auto;
  }

  .merkez-kutu h2 {
    font-size: 18px;
    font-weight: 600;
    color: #1a1a1a;
    margin-bottom: 8px;
  }

  .merkez-kutu .aciklama {
    font-size: 13px;
    color: #888;
    line-height: 1.5;
    margin-bottom: 20px;
  }

  /* ---- Form Bölümleri ---- */
  .bolum {
    background: #ffffff;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    padding: 24px;
    margin-bottom: 16px;
  }

  .bolum h2 {
    font-size: 16px;
    font-weight: 600;
    color: #374151;
    margin-bottom: 16px;
    padding-bottom: 8px;
    border-bottom: 1px solid #f3f4f6;
  }

  .bolum-aciklama {
    font-size: 13px;
    color: #999;
    margin-bottom: 16px;
    line-height: 1.5;
  }

  .alan-grubu {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 12px;
  }

  .alan {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-bottom: 12px;
  }

  .alan-grubu .alan {
    margin-bottom: 0;
  }

  label {
    font-size: 13px;
    font-weight: 500;
    color: #555;
  }

  input, select, textarea {
    padding: 8px 12px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    font-size: 14px;
    color: #1a1a1a;
    background: #fff;
    transition: border-color 0.15s ease;
    font-family: inherit;
  }

  input:focus, select:focus, textarea:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
  }

  input::placeholder, textarea::placeholder {
    color: #aaa;
  }

  textarea { resize: vertical; }

  /* ---- Belge Satırları ---- */
  .belge-satir {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid #f3f4f6;
  }

  .belge-satir:last-child { border-bottom: none; }

  .belge-bilgi {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .belge-etiket {
    font-size: 13px;
    font-weight: 500;
    color: #374151;
    min-width: 140px;
  }

  .belge-ad {
    font-size: 12px;
    color: #3b82f6;
  }

  .belge-yok {
    font-size: 12px;
    color: #aaa;
    font-style: italic;
  }

  /* ---- Butonlar ---- */
  .btn {
    width: 100%;
    padding: 10px 16px;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    border: none;
    transition: background 0.15s ease;
  }

  .btn-birincil {
    background: #3b82f6;
    color: white;
  }

  .btn-birincil:hover:not(:disabled) { background: #2563eb; }
  .btn-birincil:disabled { background: #93c5fd; cursor: not-allowed; }

  .btn-kucuk {
    padding: 4px 12px;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
    border: 1px solid #d1d5db;
    background: #f9fafb;
    color: #374151;
    transition: background 0.15s;
  }

  .btn-kucuk:hover { background: #e5e7eb; }

  .btn-sil {
    color: #dc2626;
    border-color: #fecaca;
    background: #fef2f2;
  }

  .btn-sil:hover { background: #fee2e2; }

  .btn-yukle { display: inline-flex; align-items: center; }

  .eylemler { padding: 8px 0; }

  .kayit-bekle {
    font-size: 13px;
    color: #6b7280;
    text-align: center;
    margin-top: 8px;
  }

  .kayit-basari {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    margin-top: 12px;
    padding: 14px 16px;
    background: #f0fdf4;
    border: 1px solid #bbf7d0;
    border-radius: 10px;
  }

  .kayit-basari-ikon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    min-width: 28px;
    background: #16a34a;
    color: white;
    border-radius: 50%;
    font-size: 14px;
    font-weight: 700;
  }

  .kayit-basari-metin strong {
    display: block;
    font-size: 14px;
    color: #15803d;
    margin-bottom: 3px;
  }

  .kayit-basari-metin p {
    font-size: 13px;
    color: #166534;
    margin: 0;
  }

  /* ---- API Key Bölümü (Faz 7) ---- */
  .api-durum {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .api-aktif {
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 10px;
    background: #dcfce7;
    color: #166534;
    font-weight: 500;
  }

  .api-key-maskeli {
    font-size: 12px;
    color: #999;
    font-family: monospace;
    flex: 1;
  }

  .api-secenekler {
    margin: 8px 0;
  }

  .checkbox-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: #555;
    cursor: pointer;
  }

  .checkbox-label input[type="checkbox"] {
    width: auto;
    margin: 0;
    cursor: pointer;
  }

  .api-uyari {
    font-size: 11px;
    color: #999;
    margin: 4px 0 0 22px;
    font-style: italic;
  }

  @media (max-width: 500px) {
    .alan-grubu { grid-template-columns: 1fr; }
  }
</style>
