import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    open: false,
  },
  build: {
    target: "es2022",
    sourcemap: false,
  },
});
