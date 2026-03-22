// ============================================================
// options/main.js — Ayarlar sayfası giriş noktası
// ============================================================
// Popup ile aynı mantık: Svelte bileşenini HTML'e monte et.
// Bu sayfa tam sekmede açılır — daha fazla yer var.
// ============================================================

import Options from "./Options.svelte";

const app = new Options({
  target: document.getElementById("app"),
});

export default app;
