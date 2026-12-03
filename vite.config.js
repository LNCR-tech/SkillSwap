import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    watch: { ignored: ['**/.edge-smoke/**'] },
    proxy: {
      '/api': 'http://127.0.0.1:3000',
    },
  },
});
