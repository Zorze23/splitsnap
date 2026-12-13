import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The app is served from https://<user>.github.io/splitsnap/, so asset paths are relative.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { environment: 'node' },
});
