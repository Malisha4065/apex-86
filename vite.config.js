import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works from any folder on a web server.
  base: './',
  server: { port: 8686, strictPort: true },
  preview: { port: 8687, strictPort: true },
  build: { chunkSizeWarningLimit: 900 },
});
