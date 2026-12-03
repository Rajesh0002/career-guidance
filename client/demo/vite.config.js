import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

// Swap the real API layer for the in-browser fake one.
const mockApi = {
  name: 'mock-api',
  enforce: 'pre',
  resolveId(source, importer) {
    if (importer && /(^|\/)api\.js$/.test(source) && !importer.includes('node_modules')) return path.join(here, 'mockApi.js');
  },
};

// Inline JS and CSS into index.html so the result is one file that opens by double-click.
const inlineAll = {
  name: 'inline-all',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    let src = html.source;
    for (const [name, f] of Object.entries(bundle)) {
      if (name.endsWith('.css')) {
        src = src.replace(new RegExp(`<link[^>]*href="[^"]*${name.split('/').pop()}"[^>]*>`), () => `<style>${f.source}</style>`);
        delete bundle[name];
      }
    }
    for (const [name, f] of Object.entries(bundle)) {
      if (name.endsWith('.js')) {
        src = src.replace(new RegExp(`<script[^>]*src="[^"]*${name.split('/').pop()}"[^>]*></script>`), () => '');
        src = src.replace('</body>', () => `<script type="module">${f.code.replace(/<\/script/g, '<\\/script')}</script></body>`);
        delete bundle[name];
      }
    }
    html.source = src;
  },
};

export default defineConfig({
  root: here,
  base: './',
  plugins: [mockApi, react(), inlineAll],
  build: { outDir: path.join(here, 'dist'), emptyOutDir: true, modulePreload: false, assetsInlineLimit: 100000000 },
  server: { fs: { allow: [path.join(here, '..')] } },
});
