import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    cors: true,
    port: 4174,
  },
  preview: {
    cors: true,
    port: 4174,
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        modulo: 'src/modulo-pago.ts',
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === 'modulo' ? 'modulo-pago.js' : 'assets/[name]-[hash].js',
      },
    },
  },
});