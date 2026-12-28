
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rootDir = __dirname;
const distDir = path.resolve(rootDir, 'dist');

const ortDist = path.resolve(
  rootDir,
  'node_modules/onnxruntime-web/dist'
);

// Automatically configure base path
const basePath = process.env.VITE_BASE_PATH || './';

const runtimeFiles = [
  'ort-wasm-simd-threaded.mjs',
  'ort-wasm-simd-threaded.wasm',
  'ort-wasm-simd-threaded.jsep.mjs',
  'ort-wasm-simd-threaded.jsep.wasm',
];

// ONNX Runtime WASM/JSEP plugin
function onnxRuntimeAssetsPlugin() {
  return {
    name: 'onnxruntime-web-wasm-assets',

    configureServer(server: any) {
      server.middlewares.use(
        '/ort-wasm',
        (req: any, res: any, next: any) => {
          const cleanName = (req.url || '')
            .split('?')[0]
            .replace(/^\/+/, '');

          if (
            !cleanName ||
            cleanName.includes('..') ||
            cleanName.includes('\\')
          ) {
            return next();
          }

          const filePath = path.resolve(
            ortDist,
            cleanName
          );

          if (
            !filePath.startsWith(ortDist + path.sep) ||
            !fs.existsSync(filePath) ||
            !fs.statSync(filePath).isFile()
          ) {
            return next();
          }

          if (cleanName.endsWith('.wasm')) {
            res.setHeader(
              'Content-Type',
              'application/wasm'
            );
          } else if (
            cleanName.endsWith('.mjs') ||
            cleanName.endsWith('.js')
          ) {
            res.setHeader(
              'Content-Type',
              'application/javascript; charset=utf-8'
            );
          }

          fs.createReadStream(filePath).pipe(res);
        }
      );
    },

    closeBundle(error?: Error) {
      if (error) return;

      if (!fs.existsSync(ortDist)) {
        console.warn('ONNX Runtime directory not found.');
        return;
      }

      const targetDir = path.join(
        distDir,
        'ort-wasm'
      );

      fs.mkdirSync(targetDir, {
        recursive: true,
      });

      runtimeFiles.forEach((file) => {
        const source = path.join(ortDist, file);
        const destination = path.join(
          targetDir,
          file
        );

        if (fs.existsSync(source)) {
          fs.copyFileSync(source, destination);
          console.log(`Copied ONNX: ${file}`);
        } else {
          console.warn(`Missing ONNX file: ${file}`);
        }
      });
    },
  };
}

// Copy src/assets into dist/src/assets
function copySourceAssetsPlugin() {
  return {
    name: 'copy-unbundled-src-assets',
    apply: 'build' as const,

    closeBundle(error?: Error) {
      if (error) return;

      const srcAssets = path.resolve(
        rootDir,
        'src/assets'
      );

      const distAssets = path.resolve(
        distDir,
        'src/assets'
      );

      if (fs.existsSync(srcAssets)) {
        fs.cpSync(srcAssets, distAssets, {
          recursive: true,
          force: true,
        });

        console.log('src/assets copied successfully.');
      }
    },
  };
}

export default defineConfig(() => {
  return {
    // Supports root, subpath and relative hosting
    base: basePath,

    plugins: [
      react(),
      tailwindcss(),

      onnxRuntimeAssetsPlugin(),

      // Do not remove: required for unbundled assets
      copySourceAssetsPlugin(),
    ],

    resolve: {
      alias: {
        '@': rootDir,
      },
    },

    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,

      // Original HMR settings preserved
      hmr: process.env.DISABLE_HMR !== 'true',

      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {},
    },

    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
  };
});
