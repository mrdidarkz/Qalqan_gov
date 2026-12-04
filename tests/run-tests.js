// Runs the app's on-device risk engine against tests/cases.json in headless Chromium.
// Usage: node tests/run-tests.js   (needs Playwright; prints failures and exits 1 if any)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "cases.json"), "utf8"));

let modelReport = null;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 400, height: 860 } });
  const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  // already signed in: tests/test-login.js covers the sign-in screen itself
  await p.addInitScript(() => { localStorage.setItem("qalqan:session", JSON.stringify({ kind: "phone", value: "77015550199", name: "", since: Date.now() })); localStorage.setItem("qalqan:onboarded", "true"); });
  await p.goto("file://" + path.join(root, "index.html"));
  await p.waitForTimeout(500);

  const res = await p.evaluate(cases => {
    const lv = r => (r.score >= 50 ? "bad" : r.score >= 25 ? "warn" : "ok");
    const ok = (exp, r) => exp === "official" ? !!r.official
      : exp === "notbad" ? lv(r) !== "bad" : exp === "notok" ? lv(r) !== "ok" : lv(r) === exp;
    const out = [];
    for (const c of cases.text) { const r = analyzeText(c.v); out.push({ set: "text", c, got: lv(r), pass: ok(c.expect, r) }); }
    // model alone on the independent test texts (none of them are in the training corpus)
    let mOk = 0, mN = 0, mSkip = 0;
    for (const c of cases.text) {
      const p = nbProb(c.v); if (p === null) { mSkip++; continue; }
      const truth = c.expect === "bad" ? 1 : c.expect === "ok" || c.expect === "notbad" ? 0 : null;
      if (truth === null) continue; mN++; if ((p >= 0.5 ? 1 : 0) === truth) mOk++;
    }
    out.model = { mOk, mN, mSkip };
    for (const c of cases.url) { const r = analyzeUrl(c.v); out.push({ set: "url", c, got: r.official ? "official" : lv(r), pass: ok(c.expect, r) }); }
    for (const c of cases.kid) {
      document.querySelector("#kidIn").value = c.v; document.querySelector("#kidBtn").click();
      const v = document.querySelector("#kidOut .verdict").className.match(/v-(\w+)/)[1];
      out.push({ set: "kid", c, got: v, pass: c.expect === "bad" ? v === "bad" : v === "ok" });
    }
    return { out, model: out.model };
  }, cases).then(x => { modelReport = x.model; return x.out; });

  // quest: options must not always put the right answer in the same slot
  await p.evaluate(() => (location.hash = "learn"));
  const slots = new Set();
  let afterFirst = 0;
  for (let run = 0; run < 4; run++) {
    await p.evaluate(() => { document.querySelector("#qStart").hidden = false; document.querySelector("#qArea").innerHTML = ""; startTopic("call"); });
    for (let i = 0; i < 20; i++) {
      const s = await p.evaluate(() => [...document.querySelectorAll(".answers button")].findIndex(b => b.dataset.k === "1"));
      slots.add(s);
      await p.click('.answers button[data-k="1"]'); await p.click("#qNext");
    }
    if (run === 0) afterFirst = await p.evaluate(() => state.points);
  }
  const pointsAfterReplays = (await p.evaluate(() => state.points)) - afterFirst;

  // points: the same check twice gives points once
  const before = await p.evaluate(() => state.points);
  await p.evaluate(() => { location.hash = "home"; });
  await p.fill("#qIn", "https://halyk-bank.com-kz.online/oplata"); await p.click("#qBtn"); await p.click("#qBtn"); await p.click("#qBtn");
  const gained = (await p.evaluate(() => state.points)) - before;

  const width = await p.evaluate(() => document.documentElement.scrollWidth);
  await b.close();

  let fails = 0;
  for (const r of res) {
    if (!r.pass) { fails++; console.log(`FAIL [${r.set}] expected ${r.c.expect}, got ${r.got}: ${r.c.note || ""} ${r.c.v.slice(0, 80)}`); }
  }
  const checks = [
    ["quest answer position varies", slots.size > 1, [...slots].join(",")],
    ["test replays add no points beyond the best result", pointsAfterReplays === 0, pointsAfterReplays],
    ["repeated identical check gives points once", gained === 5, gained],
    ["no horizontal scroll at 400px", width <= 400, width],
    ["no console errors", errs.length === 0, errs.join(" | ")]
  ];
  for (const [name, pass, info] of checks) { if (!pass) fails++; console.log(`${pass ? "ok  " : "FAIL"} ${name} (${info})`); }
  if (modelReport) console.log(`info model alone on independent test texts: ${modelReport.mOk}/${modelReport.mN} correct (${modelReport.mSkip} too short to judge)`);
  console.log(`\n${res.filter(r => r.pass).length}/${res.length} classification cases passed, ${fails} failure(s) total`);
  process.exit(fails ? 1 : 0);
})();
