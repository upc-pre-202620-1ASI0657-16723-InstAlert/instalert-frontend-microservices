const { defineConfig } = require('@playwright/test');
const {execFileSync}=require('node:child_process');
const hostIP=process.env.E2E_DIRECT_HOST === 'true' ? '' : execFileSync('getent',['ahostsv4','host.docker.internal'],{encoding:'utf8'}).trim().split(/\s+/)[0];
module.exports = defineConfig({
 testDir:'.',testMatch:'*.spec.cjs',workers:1,retries:0,timeout:90000,expect:{timeout:20000},
 reporter:[['list'],['json',{outputFile:'artifacts/results.json'}],['html',{outputFolder:'artifacts/report',open:'never'}]],
 use:{actionTimeout:20000,navigationTimeout:30000,baseURL:process.env.E2E_BASE_URL || 'http://localhost:4202',browserName:'chromium',headless:true,launchOptions:{args:hostIP ? [`--host-resolver-rules=MAP localhost ${hostIP}`] : []},viewport:{width:1440,height:1000},locale:'es-PE',timezoneId:'America/Lima',geolocation:{latitude:-12.0464,longitude:-77.0428,accuracy:25},permissions:['geolocation'],trace:'off',video:'off'},
 outputDir:'artifacts/test-results',
});
