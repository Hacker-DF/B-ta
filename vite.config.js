import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" : le site fonctionne aussi bien à la racine qu'en sous-dossier (ex. GitHub Pages /B-ta/).
// Tailwind est branché via postcss.config.js.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
