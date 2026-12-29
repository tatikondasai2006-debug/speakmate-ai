/* global process */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev proxy keeps API keys on the backend: the browser only ever talks to /api.
const backend = process.env.BACKEND_URL || "http://127.0.0.1:8000";
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": backend },
    watch: {
      // Large binary GLB avatars can trigger EBUSY watch errors on Windows.
      ignored: ["**/public/models/**"],
    },
  },
  optimizeDeps: {
    include: ["react-reconciler", "react-reconciler/constants"],
  },
});
