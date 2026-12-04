// Drives every screen and action of the app and collects each visible Cyrillic text segment and
// attribute. Used to find strings that still need a Russian translation.
// Usage: node tests/collect-strings.js [ru]   -> prints JSON array of untranslated segments
const { chromium } = require("playwright");
const path = require("path");
const root = path.join(__dirname, "..");
const lang = process.argv[2] || "kk";

async function driveAll(p) {
  const click = async s => { const el = await p.$(s); if (el) await el.click().catch(() => {}); await p.waitForTimeout(60); };
  const go = async h => { await p.evaluate(h => { location.hash = h }, h); await p.waitForTimeout(80); };
  // sign-in screen: every message it can show, then sign in for real
  await click("#lgSend"); await collect(p);
  await p.fill("#lgPhone", "123"); await click("#lgSend"); await collect(p);
  await click('#lgSeg [data-k="email"]'); await p.fill("#lgEmail", "bad"); await click("#lgSend"); await collect(p);
  await p.fill("#lgEmail", "test@mail.kz"); await click("#lgSend"); await collect(p);
  await click("#lgBack"); await click('#lgSeg [data-k="phone"]');
  await p.fill("#lgPhone", "+7 701 555 01 99"); await click("#lgSend"); await collect(p);
  await p.fill("#lgCodeIn", "12"); await click("#lgVerify"); await collect(p);
  await p.fill("#lgCodeIn", "000000"); await collect(p);
  const code = await p.textContent("#lgCode");
  await p.fill("#lgCodeIn", code); await p.waitForTimeout(150); await collect(p);
  // screen 0: onboarding
  await click('#obRoles [data-role="child"]'); await click("#obNext1"); await collect(p);
  await collect(p); await click("#obDone"); await collect(p);
  await go("profile"); await collect(p); await click("#pLogout"); await collect(p); await click("#pLogoutNo");
  await click("#pTestSound"); await click("#pBig"); await collect(p); await click("#pBig");
  // home: SOS, sheets, tools
  await go("home"); await click("#sosBtn"); await collect(p); await click("#sosCall"); await collect(p); await click("#mClose");
  await click("#tileEgov"); await click("#cBtn"); await collect(p); await click("#mClose");
  await go("radar"); await p.fill("#rText", "Тест хабарлама +7 701 555 01 99 туралы"); await click("#rSend"); await click("#rSend"); await collect(p);
  await go("profile"); await collect(p);
  // student shield: dropper check (all samples), claim presets, privacy policy, quest 4
  await go("student"); await collect(p);
  for (const b of await p.$$("#s-student [data-fill]")) { await b.click(); await click("#dpBtn"); await collect(p); }
  await click("#dpBtn"); await collect(p);
  for (const d of await p.$$("#s-student details")) { await d.evaluate(e => e.open = true); } await collect(p);
  await click('#s-student [data-claim="7"]'); await click("#cBtn"); await collect(p); await click("#mClose");
  await click('#s-student [data-claim="8"]'); await click("#cBtn"); await collect(p); await click("#mClose");
  await go("profile"); await click('[data-modal="privacy"]'); await collect(p); await click("#mClose");
  for (const path of [[0, 2], [0, 0], [0, 1], [1], [2]]) { await go("home"); await go("quest-drop"); for (const k of path) { await click(`#qdArea .answers button >> nth=${k}`); } await collect(p); }
  await go("audit"); await click("#apBtn"); await collect(p); await p.selectOption("#apType", "bank"); await click("#apBtn"); await collect(p);
  await go("home");
  for (const b of await p.$$(".hchips [data-fill]")) { await b.click(); await p.waitForTimeout(80); await collect(p); }
  // run every rule-bearing sample through the visible checkers
  const samples = require(path.join(root, "tests", "cases.json"));
  for (const c of samples.text) { await p.fill("#qIn", c.v); await click("#qBtn"); await collect(p); }
  for (const c of samples.url) { await p.fill("#qIn", c.v); await click("#qBtn"); await collect(p); }
  for (const v of ["+234 803 123 4567", "+7 495 123 45 67", "+7 727 250 00 00", "7111", "123", "+7 701 555 0199"]) { await p.fill("#qIn", v); await click("#qBtn"); await collect(p); }
  await p.setInputFiles("#shotIn", { name: "s.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64") });
  await p.waitForTimeout(800); await collect(p);
  // assistant
  await go("help");
  for (const b of await p.$$("#chips button")) { await b.click(); await collect(p); }
  await p.fill("#chatIn", "маған банктен қоңырау шалды"); await click("#chatForm button");
  await p.fill("#chatIn", "абвгд"); await click("#chatForm button"); await collect(p);
  // learn: audiences, quick test, quests
  await go("learn");
  for (const a of ["parent", "student", "teen", "biz", "old", "all"]) { await click(`#audSeg [data-a=${a}]`); await collect(p); }
  // CyberBilim tests: every topic, all 20 questions (right and wrong answers), then the certificate
  await collect(p);
  for (const t of await p.evaluate(() => QUIZ.topics.map(x => x.id))) {
    await p.evaluate(t => { document.querySelector("#qStart").hidden = false; document.querySelector("#qArea").innerHTML = ""; startTopic(t); }, t);
    for (let i = 0; i < 20; i++) { await collect(p); const k = await p.evaluate(i => (Q.list[Q.i].ok + (i % 2)) % 3, i); await click(`.answers button[data-k="${k}"]`); await collect(p); await click("#qNext"); }
    await collect(p); await click("#qAgain"); await collect(p);
  }
  await p.evaluate(() => { for (const x of QUIZ.topics) state.topics[x.id] = 20; state.cert = null; state.topics.life = 0; renderTopics(); startTopic("life"); });
  for (let i = 0; i < 20; i++) { const k = await p.evaluate(() => Q.list[Q.i].ok); await click(`.answers button[data-k="${k}"]`); await click("#qNext"); }
  await collect(p); await click("#qAgain"); await collect(p);
  for (const steps of [[1, 1, 1, 1], [3], [2, 2, 1], [2, 2, 2, 1], [2, 2, 2, 2]]) {
    await go("learn"); await go("quest-call"); await collect(p);
    for (const k of steps) { await click(`#qcArea .answers button:nth-child(${k})`); await collect(p); }
  }
  await go("quest-olx"); await collect(p); await click('#qoArea [data-s="logo"]'); await collect(p);
  for (const id of ["url", "cvv", "timer"]) { await click(`#qoArea [data-s="${id}"]`); await collect(p); }
  for (const steps of [[1], [2], [3], [4, 1], [4, 2]]) {
    await go("learn"); await go("quest-tg"); await collect(p);
    for (const k of steps) { await click(`#qtArea .answers button:nth-child(${k})`); await collect(p); }
  }
  await go("learn"); await collect(p);
  // family
  await go("family"); await click("#addRel"); await p.waitForTimeout(200); await collect(p); await click("#mClose");
  await click("#famSeg [data-k=kids]"); await collect(p);
  await click("#kidBtn"); await collect(p);
  for (const c of samples.kid) { await p.fill("#kidIn", c.v); await click("#kidBtn"); await collect(p); }
  await click('[data-modal="advice"]'); await collect(p); await click("#mClose");
  await go("profile"); await click("#ftBtn"); await collect(p);
  await p.evaluate(() => showPairRequest("abc123")); await collect(p); await click("#pairYes"); await collect(p);
}

const seen = new Set();
async function collect(p) {
  const segs = await p.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) {
      if (n.parentElement.closest("script,style,textarea,[data-no-tr]")) continue;
      const t = n.nodeValue.trim(); if (/[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/.test(t)) out.push(t);
    }
    for (const el of document.querySelectorAll("[placeholder]:not([data-no-tr]),[title]:not([data-no-tr]),[aria-label]:not([data-no-tr])"))
      for (const a of ["placeholder", "title", "aria-label"]) { const v = el.getAttribute(a); if (v && /[А-Яа-яӘәҒғҚқҢңӨөҰұҮүІі]/.test(v)) out.push(v.trim()); }
    for (const el of document.querySelectorAll("textarea,input[type=text],input[type=tel]")) if (/[А-Яа-яӘәҒғҚқҢңӨөҰұҮүІі]/.test(el.value)) out.push("VALUE#" + el.id + "#" + el.value);
    out.push("TITLE#" + document.title);
    return out;
  });
  segs.forEach(s => seen.add(s));
}

async function run(l) {
  seen.clear();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
  await ctx.addInitScript(l => { try { localStorage.setItem("qalqan:lang", JSON.stringify(l)); } catch (e) {} }, l);
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("file://" + path.join(root, "index.html")); await p.waitForTimeout(400);
  await collect(p);
  await driveAll(p);
  await collect(p);
  await b.close();
  return { list: [...seen], errs };
}
const userInput = s => /^VALUE#(chatIn|rText|qIn|kidIn)#(?!— )/.test(s) || s.startsWith("TITLE#");
const kkLetters = /[ӘәҒғҚқҢңӨөҰұҮүҺһІі]/;

(async () => {
  if (lang === "kk") { console.log(JSON.stringify((await run("kk")).list, null, 1)); return; }
  // "ru": Kazakh letters left in Russian mode (fails). "check": also lists text that is identical in both
  // modes, to review by eye (much of it is legitimately the same: Russian quest messages, brand names).
  const ru = await run("ru");
  const left = ru.list.filter(s => kkLetters.test(s.replace(/^VALUE#[^#]*#/, "")) && !userInput(s));
  const report = { errors: ru.errs, untranslated: left };
  if (lang === "check") {
    const kk = new Set((await run("kk")).list);
    report.sameInBoth = ru.list.filter(s => kk.has(s) && !userInput(s) && /[Ѐ-ӿ]/.test(s));
  }
  console.log(JSON.stringify(report, null, 1));
  process.exit(left.length || ru.errs.length ? 1 : 0);
})();
