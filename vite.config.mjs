import { defineConfig } from 'vite';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: './',
  
  build: {
    // Output to dist/ folder for production
    outDir: 'dist',
    emptyOutDir: true,
    
    // Optimize for production
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
      },
    },
    
    // Source maps for debugging
    sourcemap: false,
    
    // Optimize chunks
    rollupOptions: {
      output: {
        manualChunks: {
          // Keep vendor code separate if needed
          'shift-domain': ['./assets/js/shift-domain.js'],
          'shift-repositories': [
            './assets/js/shift-repository.js',
            './assets/js/shift-draft-repository.js',
          ],
        },
      },
    },
  },
  
  server: {
    // Local dev server
    port: 5173,
    strictPort: false,
    open: false,
  },
  
  // Handle module resolution
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './assets/js'),
      '@components': path.resolve(__dirname, './assets/js'),
      '@storage': path.resolve(__dirname, './assets/js/storage'),
    },
  },
  
  // Optimize dependencies
  optimizeDeps: {
    include: [
      // Pre-bundle if using any npm packages
    ],
  },
});
