import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite sert l'application en local (npm run dev) et la compile pour la mise en ligne (npm run build).
// Tailwind est branché via postcss.config.js.
export default defineConfig({
  plugins: [react()],
});
