import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Relative base: the same build works at a project page, a custom domain or a sub-folder.
export default defineConfig({ base: './', plugins: [react()], build: { target: 'es2022', chunkSizeWarningLimit: 700 } });
