import { cpSync, mkdirSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
      },
    },
  },
  plugins: [
    react(),
    {
      name: "copy-legacy-weather-modules",
      closeBundle() {
        const outputDirectory = path.resolve("dist", "js");
        mkdirSync(outputDirectory, { recursive: true });
        cpSync(path.resolve("js"), outputDirectory, { recursive: true });
      },
    },
  ],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve("index.html"),
        login: path.resolve("login.html"),
        adminLogin: path.resolve("admin-login.html"),
        admin: path.resolve("admin.html"),
      },
    },
  },
});
