import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from 'node:url';
export default defineConfig({
 base:"./",plugins:[react(),tailwindcss()],
 build:{rollupOptions:{input:{
  app:fileURLToPath(new URL("./index.html",import.meta.url)),
  rift:fileURLToPath(new URL("./rift.html",import.meta.url))
 }}}
});
