import { defineConfig } from 'vite';
// Relative paths, so the site works from any folder, GitHub Pages included.
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1500 } });
