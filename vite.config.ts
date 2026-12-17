
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    // Relative base works on both root hosting (AI Studio) and subpath hosting (GitHub Pages /granite/)
    base: './',

    plugins: [
      react(),
      tailwindcss(),

      // Serves & copies ONNX Runtime Web WASM/JSEP binaries under ./ort-wasm/
      // Works seamlessly on root hosting and GitHub Pages subpath (/granite/ort-wasm/)
      {
        name: 'onnxruntime-web-wasm-assets',
        configureServer(server) {
          const ortDist = path.resolve(__dirname, 'node_modules/onnxruntime-web/dist');
          server.middlewares.use('/ort-wasm', (req, res, next) => {
            const cleanName = (req.url || '').split('?')[0].replace(/^\/+/, '');
            if (!cleanName || cleanName.includes('..')) {
              return next();
            }
            const filePath = path.join(ortDist, cleanName);
            if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
              return next();
            }
            if (cleanName.endsWith('.wasm')) {
              res.setHeader('Content-Type', 'application/wasm');
            } else if (cleanName.endsWith('.mjs') || cleanName.endsWith('.js')) {
              res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            }
            fs.createReadStream(filePath).pipe(res);
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const ortDist = path.resolve(__dirname, 'node_modules/onnxruntime-web/dist');
          const targetDir = path.resolve(distDir, 'ort-wasm');
          const runtimeFiles = [
            'ort-wasm-simd-threaded.mjs',
            'ort-wasm-simd-threaded.wasm',
            'ort-wasm-simd-threaded.jsep.mjs',
            'ort-wasm-simd-threaded.jsep.wasm',
          ];
          if (fs.existsSync(distDir) && fs.existsSync(ortDist)) {
            fs.mkdirSync(targetDir, { recursive: true });
            runtimeFiles.forEach((f) => {
              const src = path.join(ortDist, f);
              if (fs.existsSync(src)) {
                fs.copyFileSync(src, path.join(targetDir, f));
              }
            });
          }
        },
      },

      // Copies src/assets into dist/
      // Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }

          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');

          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {
              recursive: true,
              force: true,
            });
          }
        },
      },
    ],

    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },

    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // Do not modify HMR settings.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});