import { defineConfig } from '@playwright/test'

export default defineConfig({
 testDir:'./tests',
 testMatch:'**/*.e2e.spec.ts',
 workers:1,
 use:{
  baseURL:'http://localhost:3000',
  launchOptions:process.env.YALLA_CHROMIUM?{executablePath:process.env.YALLA_CHROMIUM}:undefined,
  viewport:{width:1440,height:900}
 },
 webServer:{command:'npm run preview -- --port 3000 --strictPort',url:'http://localhost:3000',reuseExistingServer:true}
})
