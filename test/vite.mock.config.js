import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const mock = fileURLToPath(new URL('./mock-supabase.js', import.meta.url));
export default defineConfig({
  root: fileURLToPath(new URL('..', import.meta.url)),
  plugins: [react(), { name: 'mock', enforce: 'pre', resolveId(src) { if ((src.endsWith('/supabase') || src.endsWith('/supabase.js')) && !src.includes('@supabase')) return mock; } }],
  build: { outDir: 'test/dist' },
});
