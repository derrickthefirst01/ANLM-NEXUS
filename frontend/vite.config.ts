import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Injects the production asset list into the hand-written service worker so the
 * whole app shell (including lazy route chunks and fonts) is precached. The
 * cache version changes whenever the emitted files change, which triggers the
 * in-app update prompt.
 */
function pwaPrecachePlugin(): Plugin {
  let emittedFiles: string[] = [];
  return {
    name: 'anlm-nexus-precache',
    apply: 'build',
    generateBundle(_options, bundle) {
      emittedFiles = Object.keys(bundle)
        .filter((file) => !file.endsWith('.map'))
        .map((file) => `/${file}`)
        .sort();
    },
    closeBundle() {
      const distDir = fileURLToPath(new URL('./dist/', import.meta.url));
      const swPath = resolve(distDir, 'sw.js');
      let sw = readFileSync(swPath, 'utf8');

      const precache = [
        '/',
        '/manifest.webmanifest',
        '/favicon.svg',
        '/brand/favicon.png',
        '/brand/anlm-logo.png',
        '/brand/anlm-mark.png',
        '/icons/icon-192.png',
        '/icons/icon-512.png',
        '/icons/icon-maskable-512.png',
        '/icons/apple-touch-icon.png',
        ...emittedFiles,
      ];
      const buildHash = createHash('sha256')
        .update(sw.replace(/const VERSION = '[^']*';/, ''))
        .update(precache.join('\n'))
        .digest('hex')
        .slice(0, 12);

      sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = 'anlm-nexus-${buildHash}';`);
      sw = sw.replace(
        /\/\/ __PRECACHE_START__[\s\S]*?\/\/ __PRECACHE_END__/,
        `// __PRECACHE_START__\nconst PRECACHE_URLS = ${JSON.stringify(precache, null, 2)};\n// __PRECACHE_END__`,
      );
      writeFileSync(swPath, sw);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pwaPrecachePlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: false,
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: false,
      },
    },
  },
  build: {
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    css: false,
  },
});
