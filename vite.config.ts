import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const host = process.env.TAURI_DEV_HOST;

// Tauri хөгжүүлэлтийн серверт зориулсан тохиргоо
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    target: "safari15",
    minify: !process.env.TAURI_ENV_DEBUG,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    // Апп локал файлаас ачаалагдана: үндсэн хэсэг 500 KB-аас бага зэрэг том байхад асуудалгүй
    chunkSizeWarningLimit: 800,
  },
  test: {
    environment: "node",
  },
});
