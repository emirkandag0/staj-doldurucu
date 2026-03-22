// ============================================================
// popup/main.js — Popup giriş noktası
// ============================================================
// Bu dosya Svelte uygulamasını HTML sayfasına monte eder.
// Vite build sırasında bu dosyayı alır, Popup.svelte'i derler
// ve tek bir JS bundle'ı oluşturur.
// ============================================================

import Popup from "./Popup.svelte";

// Svelte uygulamasını #app div'ine monte et
const app = new Popup({
  target: document.getElementById("app"),
});

// Modül sistemi için varsayılan dışa aktarma
export default app;
