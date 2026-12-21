// Vorschau-Bilder mit dem ausgedachten Musterhaus: npm run build && node test/preview.mjs  → docs/vorschau*.png
// Optional: node test/preview.mjs <config.json> <ausgabe-präfix>  für eine eigene Hausdatei (als JSON).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { CONFIG, demoStates } from './musterhaus.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const card = readFileSync('dist/ha-eg-card.js', 'utf8');
const NOW = new Date(process.env.NOW || '2026-12-16T19:44:00+01:00');
const [cfgFile, prefix = 'docs/vorschau', statesFile] = process.argv.slice(2);
const config = cfgFile ? JSON.parse(readFileSync(cfgFile, 'utf8')) : CONFIG;
const states = statesFile ? JSON.parse(readFileSync(statesFile, 'utf8')) : demoStates(NOW, process.env.DAY === '1'); // DAY=1: sonniger Vormittag (dazu NOW passend setzen)
const menu = process.env.MENU; // z. B. MENU=0-6 öffnet das Rollo-Menü der Nadel 6 im Geschoss 0; CTL=0 lässt das Steuermenü weg

const shots = [[`${prefix}.png`, false], [`${prefix}-dunkel.png`, true]];
if (menu) shots.push([`${prefix}-rollo-menue.png`, false, menu]);
if (process.env.CTL !== '0') shots.push([`${prefix}-steuern.png`, false, 'ctl'], [`${prefix}-steuern-dunkel.png`, true, 'ctl']);
const browser = await chromium.launch();
for (const [file, dark, open] of shots) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1024 }, deviceScaleFactor: Number(process.env.DSF || 1), timezoneId: 'Europe/Berlin', locale: 'de-DE' });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(NOW);
  page.on('pageerror', (e) => console.log('Seitenfehler:', e.message));
  page.on('console', (m) => m.type() === 'warning' && console.log('Warnung:', m.text()));
  await page.route('**/*', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta charset="utf-8"><body></body>' }));
  await page.goto('http://preview.local/');
  await page.setContent(`<html><head><meta charset="utf-8"></head><body style="margin:0"><div id="w" style="width:1280px;height:1024px"></div>
    <script>${card}</script><script>
    const el = document.createElement('ha-eg-card');
    el.setConfig(${JSON.stringify({ ...config, theme: dark ? 'dark' : 'light', height: '1024px' })});
    document.getElementById('w').appendChild(el);
    el.hass = { states: ${JSON.stringify(states)}, themes: { darkMode: ${dark} }, callService: async () => {} };
    </script></body></html>`);
  await page.waitForTimeout(600);
  if (open) {
    await page.evaluate((key) => {
      const el = document.querySelector('ha-eg-card');
      if (key === 'ctl') el._openControl();
      else el._openMenu(el._marker(key));
    }, open);
    await page.waitForTimeout(200);
  }
  await page.screenshot({ path: file });
  await ctx.close();
  console.log(file);
}
await browser.close();
