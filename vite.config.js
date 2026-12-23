import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src',
  base: './',
  publicDir: 'public',
  assetsInclude: ['**/*.vrm', '**/*.glb', '**/*.hdr', '**/*.wasm', '**/*.task'],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          vrm: ['@pixiv/three-vrm', '@pixiv/three-vrm-animation'],
          mediapipe: ['@mediapipe/tasks-vision']
        }
      }
    }
  },
  server: {
    host: true,
    port: 5173
  },
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision']
  }
});