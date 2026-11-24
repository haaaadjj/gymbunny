import { releaseAssets } from "./scripts/release-assets";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  build: { copyPublicDir: false },
  plugins: [
    releaseAssets(),
    react(),
    tailwind(),
    VitePWA({
      registerType: "prompt",
      injectRegister: null,
      includeAssets: ["icons/*.png", "art/*.webp"],
      manifest: {
        name: "GymBunny — Plan. Train. Progress.",
        short_name: "GymBunny",
        id: "/",
        start_url: "/",
        display: "standalone",
        background_color: "#f8f8fb",
        theme_color: "#f8f8fb",
        icons: [192, 512].map((size) => ({
          src: "/icons/icon-" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
          purpose: "any maskable",
        })),
      },
      workbox: {
        globPatterns: [
          "**/*.{js,css,html,woff2,png,webp}",
          "catalog/exercises.json",
          "catalog/credits.html",
        ],
        globIgnores: ["exercise-media/**"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/exercise-media\//, /^\/catalog\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
