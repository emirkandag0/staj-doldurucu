// ============================================================
// vite.config.js — Build yapılandırması
// ============================================================
// Bu dosya Vite'a şunu söylüyor:
// 1. Svelte bileşenlerini derle (.svelte → .js)
// 2. Extension yapısını oluştur (manifest.json'u oku, entry point'leri bul)
// 3. Çıktıyı dist/ klasörüne yaz (tarayıcıya yüklenecek klasör)
// ============================================================

import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import webExtension from "vite-plugin-web-extension";

export default defineConfig({
  plugins: [
    // ---- Svelte Derleyicisi ----
    // .svelte dosyalarını normal JavaScript'e çevirir
    // emitCss: false → CSS'i ayrı dosya olarak çıkarmaz,
    // JS içine gömer (extension'larda daha pratik)
    svelte({
      emitCss: false,
    }),

    // ---- Web Extension Eklentisi ----
    // manifest.json'u okur ve otomatik olarak:
    // - popup HTML'ini oluşturur
    // - options HTML'ini oluşturur
    // - content script'leri paketler
    // - service worker'ı paketler
    webExtension({
      manifest: "manifest.json",
      // Ek giriş noktalarını burada tanımlayabiliriz
      // (şimdilik manifest.json yeterli)
    }),
  ],

  build: {
    // Çıktı klasörü — tarayıcıya bu klasör yüklenir
    outDir: "dist",
    // Her build'de önceki dosyaları temizle
    emptyOutDir: true,
    // Kaynak haritası — hata ayıklamak için gerekli
    sourcemap: process.env.NODE_ENV === "development" ? "inline" : false,
  },
});
