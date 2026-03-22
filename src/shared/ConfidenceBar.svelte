<!--
  ============================================================
  ConfidenceBar.svelte — Güven Skoru Göstergesi
  ============================================================
  
  BU COMPONENT NE YAPAR?
  Eşleştirme motorunun güven skorunu (0-100) görsel olarak gösterir.
  Küçük bir renkli çubuk + yüzde değeri.
  
  SVELTE KAVRAMLARI:
  - export let → Dışarıdan gelen prop (parametre)
    React'taki props.skor gibi ama Svelte'de direkt değişken
  - $: → Reaktif ifade — bağımlılık değişince otomatik hesaplanır
    React'taki useMemo gibi ama otomatik
  
  KULLANIM:
  <ConfidenceBar skor={85} />
  <ConfidenceBar skor={50} />
  ============================================================
-->

<script>
  // ---- Props (dışarıdan gelen değerler) ----
  // "export let" = bu değişken dışarıdan set edilebilir
  // Popup.svelte içinden <ConfidenceBar skor={85} /> şeklinde kullanılır
  
  // Güven skoru: 0-100 arası sayı
  export let skor = 0;

  // ---- Reaktif hesaplamalar ----
  // $: ile başlayan satırlar "reaktif" — skor değişince
  // renk ve etiket otomatik yeniden hesaplanır.
  // Manuel güncelleme yapmana gerek yok.

  // Skora göre renk belirle
  // Neden inline style yerine class kullanmıyoruz?
  // Çünkü skor sürekli değişen bir sayı — her değer için
  // ayrı class yazmak mantıksız. Dinamik style daha pratik.
  $: renk = skor >= 80 ? "#22c55e"   // Yeşil — yüksek güven
           : skor >= 50 ? "#eab308"   // Sarı — orta güven
           : "#ef4444";               // Kırmızı — düşük güven

  // Skora göre metin etiketi
  $: etiket = skor >= 80 ? "Yüksek"
            : skor >= 50 ? "Orta"
            : "Düşük";
</script>

<!-- 
  Component HTML'i — çok basit:
  1. Arka plan çubuğu (gri)
  2. Dolu çubuk (renkli, genişliği skora göre)
  3. Yüzde metni
-->
<div class="kapsayici">
  <!-- Çubuk kısmı -->
  <div class="cubuk-arkaplan">
    <!-- 
      style:width → çubuğun genişliğini skora göre ayarla
      Örnek: skor=75 → width: 75%
      style:background → renk
      transition → genişlik değişimini animasyonlu yap
    -->
    <div 
      class="cubuk-dolu"
      style="width: {skor}%; background: {renk};"
    ></div>
  </div>
  
  <!-- Skor metni -->
  <span class="skor-metin" style="color: {renk};">
    {skor}%
  </span>
</div>

<style>
  .kapsayici {
    display: flex;
    align-items: center;
    gap: 6px;
    /* min-width: component'in minimum genişliği
       Çok dar olursa çubuk görünmez */
    min-width: 80px;
  }

  .cubuk-arkaplan {
    /* flex: 1 → kalan tüm alanı kapla */
    flex: 1;
    height: 4px;
    background: #e5e7eb;
    border-radius: 2px;
    /* overflow: hidden → dolu çubuk dışarı taşmasın */
    overflow: hidden;
  }

  .cubuk-dolu {
    height: 100%;
    border-radius: 2px;
    /* transition → genişlik değişimini 0.3 saniyede yap
       (animasyonlu geçiş — UX için güzel) */
    transition: width 0.3s ease;
  }

  .skor-metin {
    font-size: 11px;
    font-weight: 600;
    /* min-width → yüzde değeri hizalı görünsün
       "100%" ve "5%" aynı genişlikte yer kaplasın */
    min-width: 32px;
    text-align: right;
  }
</style>
