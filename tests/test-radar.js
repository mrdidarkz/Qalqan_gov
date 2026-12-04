// Tests the shared radar against an in-page mock of the Claude artifact db and user capabilities.
// Usage: node tests/test-radar.js
const { chromium } = require("playwright");
const path = require("path");
const root = path.join(__dirname, "..");

// a tiny in-memory stand-in for claude.use("db") / claude.use("user"), shared by every page of the context
const mock = (opts) => {
  const store = (window.__mockStore = window.__mockStore || new Map());
  const listeners = [];
  const snapOf = coll => {
    const docs = [...store.entries()].filter(([p]) => p.split("/").length === 2 && p.startsWith(coll + "/"))
      .map(([p, d]) => ({ id: p.split("/")[1], exists: true, data: () => d, metadata: {} }));
    return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] };
  };
  const fire = () => listeners.forEach(([c, cb]) => cb(snapOf(c)));
  const db = {
    collection: c => ({ onSnapshot: (cb) => { listeners.push([c, cb]); setTimeout(() => cb(snapOf(c)), 10); return () => {}; } }),
    doc: p => ({ set: async d => { window.__writes = (window.__writes || []).concat([[p, d]]);
      if (opts.rejectOthers && p.startsWith("radar/") && p !== "radar/" + opts.uid) throw { code: "invalid_argument" };
      if (p.startsWith("verified/") && !opts.admin) throw { code: "invalid_argument" };
      store.set(p, JSON.parse(JSON.stringify(d))); fire(); } })
  };
  const user = { id: async () => opts.uid, can: async () => true, canEdit: async () => opts.admin, isOwner: async () => opts.admin };
  window.claude = { use: async n => (n === "db" ? db : n === "user" ? user : null) };
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
  await ctx.addInitScript(() => { localStorage.setItem("qalqan:session", JSON.stringify({ kind: "phone", value: "77015550199", name: "", since: Date.now() })); localStorage.setItem("qalqan:onboarded", "true"); });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  let fails = 0; const ok = (name, pass, info) => { if (!pass) fails++; console.log(`${pass ? "ok  " : "FAIL"} ${name}${info !== undefined ? " (" + info + ")" : ""}`); };

  // viewer A: ordinary contributor
  await p.addInitScript(mock, { uid: "userA", admin: false, rejectOthers: true });
  await p.goto("file://" + path.join(root, "index.html")); await p.waitForTimeout(600);
  ok("shared mode shown", (await p.textContent("#radarMode")).includes("Ортақ"), await p.textContent("#radarMode"));
  ok("empty shared radar shows empty state, not local examples", (await p.textContent("#feed")).includes("Әзірге ескерту жоқ"));
  await p.evaluate(() => { location.hash = "radar"; }); await p.waitForTimeout(100);
  await p.fill("#rText", "Қоңырау шалды +7 702 111 22 33, картаға 4400 4301 2345 6789 аударуды сұрады");
  await p.fill("#rCity", "Алматы");
  await p.click("#rSend"); await p.waitForTimeout(300);
  const writes = await p.evaluate(() => window.__writes);
  ok("report written only to the viewer's own document", writes.length === 1 && writes[0][0] === "radar/userA", writes.map(w => w[0]).join(","));
  ok("card number masked before sending", !JSON.stringify(writes).includes("2345") && JSON.stringify(writes).includes("4400 **** **** 6789"));
  ok("new report shows as pending", (await p.textContent("#feed")).includes("тексерілуде"));
  ok("non-moderator sees no confirm button", (await p.$$("#feed [data-mod]")).length === 0);
  await p.evaluate(() => { location.hash = "home"; }); await p.fill("#qIn", "+7 702 111 22 33"); await p.click("#qBtn");
  ok("unconfirmed number is only flagged on the reporter's own device", (await p.textContent("#qOut")).includes("базасында"));

  // viewer B (moderator) in a fresh page that shares the same mock store
  const store = await p.evaluate(() => [...window.__mockStore.entries()]);
  const p2 = await ctx.newPage(); p2.on("pageerror", e => errs.push(e.message));
  await p2.addInitScript(([st, m]) => { window.__mockStore = new Map(st); }, [store, null]);
  await p2.addInitScript(mock, { uid: "modB", admin: true, rejectOthers: true });
  await p2.goto("file://" + path.join(root, "index.html") + "#radar"); await p2.waitForTimeout(600);
  ok("moderator sees confirm button", (await p2.$$('#feed [data-mod="ok"]')).length === 1);
  await p2.click('#feed [data-mod="ok"]'); await p2.waitForTimeout(300);
  const w2 = await p2.evaluate(() => window.__writes || []);
  ok("confirmation written to verified/, not to the reporter's document", w2.length === 1 && w2[0][0] === "verified/userA__" + JSON.parse(JSON.stringify(writes[0][1])).items[0].id, w2.map(w => w[0]).join(","));
  ok("confirmed report shows as confirmed", (await p2.textContent("#feed")).includes("расталды"));
  await p2.evaluate(() => { location.hash = "home"; }); await p2.fill("#qIn", "8 702 111 22 33"); await p2.click("#qBtn");
  ok("confirmed number flagged for other users", (await p2.textContent("#qOut")).includes("қолданушылар хабарлаған"));

  // no claude, no firebase: local mode with examples
  const p3 = await ctx.newPage(); p3.on("pageerror", e => errs.push(e.message));
  await p3.goto("file://" + path.join(root, "index.html")); await p3.waitForTimeout(400);
  ok("standalone without Firebase falls back to local radar", (await p3.textContent("#radarMode")).includes("Тек осы"));
  ok("no console errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} failure(s)` : "radar: all checks passed");
  process.exit(fails ? 1 : 0);
})();
