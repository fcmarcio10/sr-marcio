// Gera uma página única (dist-unico/index.html) com o jogo inteiro dentro.
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { outDir: 'dist-unico', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 4000, cssCodeSplit: false }
});
