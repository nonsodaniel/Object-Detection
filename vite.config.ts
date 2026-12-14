import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: [
      '@tensorflow-models/hand-pose-detection',
      '@tensorflow-models/pose-detection',
    ],
  },
  build: {
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: {
        manualChunks: {
          'tf-core': ['@tensorflow/tfjs'],
          'tf-coco': ['@tensorflow-models/coco-ssd'],
          'vendor': ['react', 'react-dom', 'react-webcam', 'recharts', 'lucide-react'],
        },
      },
    },
  },
  server: {
    port: 3000,
  },
});
