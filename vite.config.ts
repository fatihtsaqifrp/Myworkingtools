import { viteStaticCopy } from 'vite-plugin-static-copy';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: {
    proxy: {
      '/api': { target: 'http://localhost:10000' },
      '/ws': { target: 'ws://localhost:10000', ws: true },
    },
  },
  plugins: [
    // Match the ONNX runtime embedded in PaddleOCR.js's prebuilt worker.
    viteStaticCopy({ targets: [{
      src: 'node_modules/@paddleocr/paddleocr-js/dist/assets/worker-entry-*.js',
      dest: 'assets/paddle-ort-1.24.3',
      rename: { stripBase: true, name: 'paddle-0.4.2.js' },
    }, {
      rename: { stripBase: true }, src: 'node_modules/paddle-ort/dist/ort-wasm-simd-threaded.jsep.{mjs,wasm}',
      dest: 'assets/paddle-ort-1.24.3',
    }, {
      rename: { stripBase: true }, src: 'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm*.{js,wasm}',
      dest: 'assets/video-effects-0.10.14',
    }] }),
    react(),
    tailwindcss(),
    VitePWA({
      // Activate when tabs close or the user chooses to update from the dashboard.
      registerType: 'prompt',
      injectRegister: null,
      filename: 'sw-v6.js',
      includeAssets: ['favicon.svg', 'seasonal/*'],
      manifest: {
        name: 'fatihworkingtools — PDF, Office & Productivity Tools',
        short_name: 'fatihworkingtools',
        description: 'PDF, spreadsheet, image, QR, mail merge, media, and OCR tools.',
        theme_color: '#2563eb',
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          {
            src: '/favicon.svg?v=2',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icon-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 70 * 1024 * 1024,
        globPatterns: ['**/*.{html,css,ico,png,svg,webmanifest}', 'fonts/{instrument-sans,fredoka}/*.woff2', 'assets/index-*.js', 'assets/PhotoboxTool-*.js',
          // Keep the offline remover and its UI dependencies together across SW updates.
          'assets/{background-removal.worker,AIStudioTool,useOfficeWorker,OcrEnginePicker,image-plus,loader-circle,natural-sort}-*.js',
          'assets/{LanguageContext,createLucideIcon,preload-helper,rolldown-runtime,jsx-runtime}-*.js',
        ],
        navigateFallbackDenylist: [/^\/downloads\//, /^\/templates\//, /^\/(?:third-party-licenses|fonts\/(?:smart-mailing|instrument-sans|fredoka)\/OFL)\.txt$/, /^\/web-arcade\/?(?:\?|$)/, /^\/ilogbook-automation(?:\/.*)?$/, /^\/[a-z0-9][a-z0-9_-]{2,31}\/?$/i, /^\/\?[^#]*\bvideoRoom(?:=|&|$)/],
        runtimeCaching: [
          {
            urlPattern: /\/fonts\/smart-mailing\/NotoSans-Regular\.ttf$|\/assets\/(?:smart-mailing-(?:import|pdf)\.worker-[^/]+\.js|pdf\.worker\.min-[^/]+\.mjs)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'smart-mailing-worker-assets',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /\/assets\/(?:[^/]*worker-[^/]*\.(?:js|mjs)|ffmpeg-core-[^/]*\.js)$/,
            handler: 'NetworkOnly',
          },
          {
            urlPattern: /\/assets\/.+\.(?:js|mjs|wasm|tar|gz)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'on-demand-tool-assets',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: /^https:\/\/unpkg\.com\/@imgly\/background-removal@1\.1\.5\/dist\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'background-removal-model',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    target: 'es2022',
    license: { fileName: 'third-party-licenses.txt' },
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/pdf-lib')) return 'pdf-lib';
          if (id.includes('node_modules/pdfjs-dist')) return 'pdfjs';
          if (id.includes('node_modules/jszip')) return 'jszip';
          if (id.includes('node_modules/xlsx')) return 'spreadsheet';
        },
      },
    },
  },
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    include: ['pdfjs-dist', 'pdf-lib', 'jszip'],
  },
});
