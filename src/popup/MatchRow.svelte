<!--
  ============================================================
  MatchRow.svelte — Eşleştirme Sonuç Satırı
  ============================================================
  
  BU COMPONENT NE YAPAR?
  Popup'taki eşleştirme listesinde tek bir satırı temsil eder.
  Gösterdikleri:
  - Form'daki label (sol taraf): "Ad Soyad"
  - Eşleşen profil alanı (sağ taraf): "adSoyad"  
  - Güven çubuğu (ConfidenceBar)
  - Eşleşme yoksa "Eşleşme yok" uyarısı
  
  SVELTE KAVRAMLARI:
  - export let → Prop (dışarıdan veri)
  - createEventDispatcher → Üst component'e olay gönderme
    (Kullanıcı dropdown'dan farklı alan seçtiğinde
     Popup.svelte'e "ben değiştim" demesi lazım)
  
  KULLANIM:
  <MatchRow alan={alanObjesi} on:degistir={handler} />
  ============================================================
-->

<script>
  // createEventDispatcher → bu component'ten dışarıya
  // özel olaylar (custom events) göndermeye yarar.
  // React'taki "callback prop" pattern'inin Svelte karşılığı.
  import { createEventDispatcher } from "svelte";
  import ConfidenceBar from "../shared/ConfidenceBar.svelte";

  // ---- Olay dağıtıcı oluştur ----
  // dispatch("degistir", veri) → üst component'teki
  // on:degistir handler'ını tetikler
  const dispatch = createEventDispatcher();

  // ---- Props ----
  // Bu obje topluEslestir() sonucundan gelen tek bir alan:
  // {
  //   id: "input1",
  //   label: "Ad Soyad",
  //   tip: "text",
  //   eslestirme: { profilAlani: "adSoyad", skor: 95, guven: "yuksek" },
  //   tumEslesmeler: [ ... ilk 3 alternatif ... ],
  //   mevcutDeger: ""
  // }
  export let alan = {};

  // ---- Profil alan adlarının Türkçe karşılıkları ----
  // Kullanıcıya "adSoyad" yerine "Ad Soyad" göstermek için
  // Programatik isim → okunabilir isim çevirisi
  const alanAdlari = {
    adSoyad: "Ad Soyad",
    tcKimlik: "TC Kimlik",
    dogumTarihi: "Doğum Tarihi",
    cinsiyet: "Cinsiyet",
    telefon: "Telefon",
    eposta: "E-posta",
    adres: "Adres",
    sehir: "Şehir",
    ilce: "İlçe",
    universite: "Üniversite",
    fakulte: "Fakülte",
    bolum: "Bölüm",
    sinif: "Sınıf",
    ogrenciNo: "Öğrenci No",
    gpa: "GPA",
    danisman: "Danışman",
    stajTuru: "Staj Türü",
    stajDonemi: "Staj Dönemi",
    sgkNo: "SGK No",
    cv: "CV",
    transkript: "Transkript",
    fotograf: "Fotoğraf",
  };

  // ---- Okunabilir alan adı getir ----
  // profilAlani "adSoyad" ise → "Ad Soyad" döndür
  // Sözlükte yoksa programatik ismi olduğu gibi göster
  function okunabilirAd(profilAlani) {
    return alanAdlari[profilAlani] || profilAlani;
  }

  // ---- Kullanıcı dropdown'dan farklı eşleşme seçtiğinde ----
  // select elementi değiştiğinde bu fonksiyon çağrılır
  function eslestirmeDegistir(event) {
    // event.target.value → seçilen option'ın value'su
    const yeniAlan = event.target.value;

    // Üst component'e (Popup.svelte) haber ver
    // "Bu satırdaki eşleşme değişti"
    dispatch("degistir", {
      alanId: alan.id,        // Hangi input değişti
      yeniProfilAlani: yeniAlan, // Yeni seçilen profil alanı
    });
  }
</script>

<!-- Satır HTML'i -->
<div class="satir" class:eslesmis={alan.eslestirme} class:eslesmemis={!alan.eslestirme}>
  
  <!-- Sol taraf: Form'daki label -->
  <div class="sol">
    <!-- Label metni (formdaki orijinal metin) -->
    <span class="label-metni" title={alan.label}>
      {alan.label || "(isimsiz alan)"}
    </span>
    <!-- Input tipi rozeti: text, email, date, file vb. -->
    <span class="tip-rozeti">{alan.tip}</span>
  </div>

  <!-- Sağ taraf: Eşleşme sonucu -->
  <div class="sag">
    {#if alan.eslestirme}
      <!-- Eşleşme VARSA: dropdown + güven çubuğu -->
      
      <!-- 
        Dropdown: kullanıcı yanlış eşleşmeyi düzeltebilir.
        Alternatif eşleşmeleri gösterir.
        
        bind:value → seçili değeri takip et
        on:change → değiştiğinde eslestirmeDegistir() çağır
      -->
      <select 
        class="eslestirme-dropdown"
        value={alan.eslestirme.profilAlani}
        on:change={eslestirmeDegistir}
      >
        <!-- Mevcut eşleşme (seçili) -->
        <option value={alan.eslestirme.profilAlani}>
          {okunabilirAd(alan.eslestirme.profilAlani)}
        </option>
        
        <!-- Alternatif eşleşmeler (varsa) -->
        {#each (alan.tumEslesmeler || []) as alt}
          {#if alt.profilAlani !== alan.eslestirme.profilAlani}
            <option value={alt.profilAlani}>
              {okunabilirAd(alt.profilAlani)} ({alt.skor}%)
            </option>
          {/if}
        {/each}
        
        <!-- "Doldurma" seçeneği — bu alanı atla -->
        <option value="">— Doldurma —</option>
      </select>

      <!-- Güven çubuğu -->
      <ConfidenceBar skor={alan.eslestirme.skor} />
    {:else}
      <!-- Eşleşme YOKSA: uyarı göster -->
      <span class="eslestirme-yok">Eşleşme yok</span>
    {/if}
  </div>
</div>

<style>
  .satir {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    border-radius: 6px;
    /* Tek satır arasında boşluk Popup.svelte'de gap ile verilecek */
    transition: background 0.1s;
  }

  /* Eşleşmiş satırlar — hafif arka plan */
  .eslesmis {
    background: #f8faf8;
  }

  /* Eşleşmemiş satırlar — uyarı arka planı */
  .eslesmemis {
    background: #fef9f0;
  }

  .satir:hover {
    background: #f1f5f9;
  }

  /* ---- Sol taraf ---- */
  .sol {
    display: flex;
    align-items: center;
    gap: 6px;
    /* flex-shrink: 0 → sol taraf küçülmesin, sağ taraf uyum sağlasın */
    min-width: 0;
    flex: 1;
  }

  .label-metni {
    font-size: 13px;
    color: #374151;
    /* Çok uzun label'ları kes (... ile göster) */
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 140px;
  }

  .tip-rozeti {
    font-size: 10px;
    padding: 1px 5px;
    border-radius: 3px;
    background: #f1f5f9;
    color: #64748b;
    white-space: nowrap;
  }

  /* ---- Sağ taraf ---- */
  .sag {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .eslestirme-dropdown {
    font-size: 12px;
    padding: 2px 6px;
    border: 1px solid #d1d5db;
    border-radius: 4px;
    background: white;
    color: #374151;
    max-width: 110px;
    cursor: pointer;
  }

  .eslestirme-dropdown:focus {
    outline: none;
    border-color: #3b82f6;
  }

  .eslestirme-yok {
    font-size: 11px;
    color: #9ca3af;
    font-style: italic;
  }
</style>
