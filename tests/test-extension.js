// Loads the unpacked extension in Chromium and checks that a phishing address is stopped
// and an official one is not. Usage: node tests/test-extension.js
const { chromium } = require("playwright");
const path = require("path"), os = require("os"), fs = require("fs");
const ext = path.join(__dirname, "..", "extension");

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "qalqan-ext-"));
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: true, channel: "chromium",
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`]
  });
  // answer every request locally so no real site is contacted
  await ctx.route(/^https?:\/\//, r => r.fulfill({ status: 200, contentType: "text/html", body: "<h1>test page</h1>" }));
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 10000 });
  const id = sw.url().split("/")[2];

  const p = await ctx.newPage();
  let fails = 0;
  const check = async (url, expectBlocked) => {
    await p.goto(url).catch(() => {});
    await p.waitForTimeout(1500);
    const blocked = p.url().startsWith(`chrome-extension://${id}/blocked.html`);
    const pass = blocked === expectBlocked;
    if (!pass) fails++;
    console.log(`${pass ? "ok  " : "FAIL"} ${expectBlocked ? "blocks" : "allows"} ${url} -> ${p.url().slice(0, 70)}`);
    return blocked;
  };
  await check("https://kaspi.kz/shop", false);
  await check("https://example.org/news", false);
  if (await check("http://kaspi-bonus.kz-secure.top/login", true)) {
    const signs = await p.$$eval("#signs li", l => l.map(x => x.textContent));
    console.log("     signs shown:", signs.length, "|", signs[0]);
    await p.screenshot({ path: path.join(__dirname, "blocked-page.png") });
    await p.click("#go"); await p.waitForTimeout(1500);
    const through = p.url().includes("kaspi-bonus");
    if (!through) fails++;
    console.log(`${through ? "ok  " : "FAIL"} "open anyway" goes through -> ${p.url().slice(0, 70)}`);
  }
  await check("https://vavada-casino-kz.xyz/bonus", true);

  const pop = await ctx.newPage();
  await pop.goto(`chrome-extension://${id}/popup.html`);
  await pop.waitForTimeout(500);
  console.log("     popup renders:", (await pop.textContent("#title")).trim());
  await ctx.close();
  console.log(fails ? `${fails} failure(s)` : "extension: all checks passed");
  process.exit(fails ? 1 : 0);
})();
