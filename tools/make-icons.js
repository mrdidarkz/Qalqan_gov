// Renders the Qalqan shield logo to PNG icons for the PWA and the browser extension.
// Usage: node tools/make-icons.js
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");

const shield = (bg, pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  ${bg ? `<rect width="32" height="32" fill="${bg}"/>` : ""}
  <g transform="translate(${pad} ${pad}) scale(${(32 - 2 * pad) / 32})">
    <path d="M16 2 4 6.5v8.2C4 22.3 9.1 28 16 30c6.9-2 12-7.7 12-15.3V6.5Z" fill="#0095b6"/>
    <path d="M16 7.5 9 10v5c0 4.5 3 8 7 9.4 4-1.4 7-4.9 7-9.4v-5Z" fill="none" stroke="#f5c542" stroke-width="2"/>
    <circle cx="16" cy="15.5" r="2.6" fill="#f5c542"/>
  </g></svg>`;

const jobs = [
  ["icons/icon-192.png", 192, shield("#eef4f8", 3)],
  ["icons/icon-512.png", 512, shield("#eef4f8", 3)],
  ["icons/icon-maskable-512.png", 512, shield("#0d2233", 7)],
  ["extension/icons/icon-16.png", 16, shield(null, 0)],
  ["extension/icons/icon-48.png", 48, shield(null, 0)],
  ["extension/icons/icon-128.png", 128, shield(null, 1)]
];

(async () => {
  const b = await chromium.launch();
  for (const [out, size, svg] of jobs) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<style>html,body{margin:0;background:transparent}</style><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" width="${size}" height="${size}">`);
    fs.mkdirSync(path.dirname(path.join(root, out)), { recursive: true });
    await p.screenshot({ path: path.join(root, out), omitBackground: true });
    await p.close();
  }
  await b.close();
  console.log("icons written:", jobs.map(j => j[0]).join(", "));
})();
