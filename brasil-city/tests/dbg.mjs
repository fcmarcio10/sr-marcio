import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
p.on('console', m => console.log(m.type(), m.text().slice(0,300)));
p.on('pageerror', e => console.log('PAGEERR', e.message, (e.stack||'').slice(0,500)));
await p.goto('http://localhost:5173/');
await p.waitForTimeout(8000);
console.log(await p.evaluate(() => window.__frames));
await b.close();
