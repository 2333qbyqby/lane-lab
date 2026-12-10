import { defineConfig, devices } from '@playwright/test';
const url=process.env.PREVIEW_URL??'http://127.0.0.1:4173';
export default defineConfig({
 testDir:'./tests/e2e', timeout:45000,workers:2,retries:process.env.CI?1:0,
 use:{...devices['Desktop Chrome'],baseURL:url,trace:'retain-on-failure',launchOptions:{
  executablePath:process.env.CHROMIUM_PATH,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']
 }},
 webServer:process.env.PREVIEW_URL?undefined:{command:'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',url,reuseExistingServer:!process.env.CI}
});
