import react from '@vitejs/plugin-react';
import {viteStaticCopy} from 'vite-plugin-static-copy';
import {defineConfig} from 'vite';

export default defineConfig({
  base: '/senda-viva/',
  plugins: [
    react(),
    viteStaticCopy({
      targets: [{src: 'assets/**/*', dest: 'assets'}],
    }),
  ],
});
