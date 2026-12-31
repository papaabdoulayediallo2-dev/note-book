import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import process from "node:process";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig(() => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@shared": path.resolve(process.cwd(), "src/shared"),
      "@modules": path.resolve(process.cwd(), "src/modules"),
      "@api": path.resolve(process.cwd(), "src/api"),
      "@app-types": path.resolve(process.cwd(), "src/types"),
    },
  },
  clearScreen: false,
  optimizeDeps: {
    include: [
      "pptx-preview",
      "docx-preview",
      "jszip",
      "mermaid",
      "nerdamer",
      "pdfjs-dist",
      "lucide-react",
      "katex",
    ],
  },
  build: {
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-cas', test: /node_modules[\\/]nerdamer/ },
            { name: 'vendor-mermaid', test: /node_modules[\\/](?:mermaid|d3|cytoscape|elkjs|dagre|katex)/ },
            { name: 'vendor-office', test: /node_modules[\\/](?:pptx-preview|docx-preview|jszip)/ },
            { name: 'vendor-pdf', test: /node_modules[\\/]pdfjs-dist/ },
          ],
        },
      },
    },
  },
  server: {
    port: 1428,
    strictPort: false,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1429,
        }
      : undefined,
  },
}));
