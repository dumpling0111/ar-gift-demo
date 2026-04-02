import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  base: '/ar-gift/',
  plugins: [vue()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // 如果引用的包来自 node_modules，就统一打包成一个叫 vendor 依赖模块
          if (id.includes('node_modules')) {
            return 'vendor';
          }
        }
      }
    }
  }
})




