import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['icon.svg'],
    manifest: {
      id: './', scope: './', start_url: './', name: 'YALLA! — يلّا', short_name: 'YALLA!',
      description: 'Aprende árabe levantino y Fusha', lang: 'es', display: 'standalone',
      theme_color: '#101416', background_color: '#101416',
      icons: [{ src:'icon-192.png', sizes:'192x192',type:'image/png' }, { src:'icon-512.png',sizes:'512x512',type:'image/png' }, { src:'icon-maskable.png', sizes:'512x512',type:'image/png',purpose:'maskable' }]
    },
    workbox:{globPatterns:['**/*.{js,css,html,svg,png,woff2,wasm,wav,ogg,json}'], globIgnores:['**/ocr/**','**/*pdf.worker*','**/ort-wasm-*.wasm'], runtimeCaching:[{urlPattern:({url,sameOrigin})=>sameOrigin&&(url.pathname.includes('/ocr/')||/\/ort-wasm-[^/]+\.wasm$/.test(url.pathname)||/\/pdf\.worker[^/]*\.mjs$/.test(url.pathname)),handler:'CacheFirst', options:{cacheName:'yalla-local-ocr'}}], maximumFileSizeToCacheInBytes:4*1024*1024}
  })]
})
