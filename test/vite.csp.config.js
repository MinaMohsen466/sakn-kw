import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
const v = JSON.parse(fs.readFileSync('/home/user/sakn-kw/vercel.json', 'utf8'));
const headers = Object.fromEntries(v.headers[0].headers.filter(h => h.key !== 'Strict-Transport-Security').map(h => [h.key, h.value]));
export default defineConfig({ root: '/home/user/sakn-kw', plugins: [react()], preview: { headers, port: 4180 } });
