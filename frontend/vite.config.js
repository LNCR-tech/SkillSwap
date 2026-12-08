import os from 'node:os';
import { defineConfig } from 'vite';

const lanHost = os.hostname();
const allowedHosts = [...new Set(['.local', lanHost, lanHost.toLowerCase()])];
const proxy = {
  '/api': 'http://127.0.0.1:3000',
};

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts,
    watch: { ignored: ['**/.edge-smoke/**'] },
    proxy,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
    allowedHosts,
    proxy,
  },
});
