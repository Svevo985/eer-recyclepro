import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================
// Vite Config per ambiente Docker
// Il proxy API deve puntare al container 'backend' (non localhost)
// Variabile VITE_BACKEND_TARGET sovrascrivibile via env
// ============================================================

const backendTarget = process.env.VITE_BACKEND_TARGET || 'http://backend:3000';

export default defineConfig({
  plugins: [react(), tailwindcss({ darkMode: 'class' }), viteSingleFile()],
  server: {
    host: '0.0.0.0',    // Necessario per essere accessibile fuori dal container
    port: 5173,
    allowedHosts: ['.example.local', '.ts.net', 'app.example.local'],
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
    },
    // HMR su 0.0.0.0 per funzionare dentro Docker
    hmr: { overlay: false },
  },
});
