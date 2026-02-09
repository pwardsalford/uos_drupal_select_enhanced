import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: resolve(__dirname, 'dist'),
    lib: {
      entry: resolve(__dirname, 'src/main.jsx'),
      name: 'UosReactSelect',
      fileName: () => 'react-select-widget.js',
      formats: ['iife'],
    },
    rollupOptions: {
      output: {
        assetFileNames: 'react-select-widget.[ext]',
        intro: "typeof globalThis !== 'undefined' && (globalThis.process = globalThis.process || { env: { NODE_ENV: 'production' } });",
      },
    },
    sourcemap: true,
  },
});
