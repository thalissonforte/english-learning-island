import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// No GitHub Pages o site fica em /english-learning-island/, então o build usa esse caminho base.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/english-learning-island/' : '/',
}));
