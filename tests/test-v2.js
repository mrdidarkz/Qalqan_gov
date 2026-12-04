// UI v2 blueprint features: 5 tabs, SOS, modals, quests, family QR, sound, weekly counter, OCR.
// Usage: node tests/test-v2.js
const { chromium } = require("playwright");
const path = require("path");
const root = path.join(__dirname, "..");

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => {
    localStorage.setItem("qalqan:session", JSON.stringify({ kind: "phone", value: "77015550199", name: "", since: Date.now() }));
    localStorage.setItem("qalqan:onboarded", "true");
  });
  // Offline sandboxes: set QALQAN_NPM to a node_modules folder holding tesseract.js, tesseract.js-core and
  // @tesseract.js-data/{kaz,rus,eng}; jsDelivr requests are then answered from it. Without it the real CDN is used.
  if (process.env.QALQAN_NPM) {
    const fs = require("fs");
    await ctx.route(/^https:\/\/cdn\.jsdelivr\.net\/npm\//, async r => {
      const rest = decodeURIComponent(new URL(r.request().url()).pathname.replace(/^\/npm\//, ""));
      const m = rest.match(/^((?:@[^/]+\/)?[^/@]+)(?:@[^/]+)?\/?(.*)$/);
      const f = path.join(process.env.QALQAN_NPM, m[1], m[2] || "");
      if (fs.existsSync(f) && fs.statSync(f).isFile()) {
        const type = f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream";
        return r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: type, headers: { "access-control-allow-origin": "*" } });
      }
      console.log("info no local file for", rest);
      return r.fulfill({ status: 404, body: "not found: " + rest });
    });
  }
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/tesseract|traineddata|Failed to load resource/i.test(m.text())) errs.push(m.text()); });
  let fails = 0; const ok = (name, pass, info) => { if (!pass) fails++; console.log(`${pass ? "ok  " : "FAIL"} ${name}${info !== undefined ? " (" + info + ")" : ""}`); };
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); return !!e && !e.closest("[hidden]") && getComputedStyle(e).display !== "none"; }, s);
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(120); };
  await p.goto("file://" + path.join(root, "index.html")); await p.waitForTimeout(400);

  // navigation: the blueprint's 5 tabs
  const tabs = await p.$$eval("nav.tabs a", as => as.map(a => a.dataset.tab));
  ok("5 tabs: Қалқан, Көмекші, Білім, Отбасы, Профиль", tabs.join(",") === "home,help,learn,family,profile", tabs.join(","));
  ok("header shows the On-device AI badge", await vis(".aibadge"));
  await go("radar"); ok("sub-page keeps its tab highlighted", (await p.getAttribute('nav.tabs a[data-tab="home"]', "aria-current")) === "page");
  await go("home");

  // weekly counter counts real checks; a dangerous result plays the warning sound
  const before = await p.textContent("#weekStat");
  await p.fill("#qIn", "https://halyk-bank.com-kz.online/oplata/compensaciya"); await p.click("#qBtn"); await p.waitForTimeout(150);
  const after = await p.textContent("#weekStat");
  ok("weekly counter grows with each check", before !== after && after.includes("1 тексеру") && after.includes("1 қауіп"), after);
  ok("dangerous result plays the warning sound", (await p.evaluate(() => window.__alertPlayed || 0)) >= 1);
  await p.evaluate(() => { state.sound = false; window.__alertPlayed = 0; });
  await p.fill("#qIn", "https://vavada-casino-kz.xyz/x"); await p.click("#qBtn"); await p.waitForTimeout(100);
  ok("sound switch off silences it", (await p.evaluate(() => window.__alertPlayed || 0)) === 0);
  await p.evaluate(() => { state.sound = true; });

  // SOS and modals
  ok("SOS button visible", await vis("#sosBtn"));
  await p.click("#sosBtn"); ok("SOS sheet opens", await vis('#modal [data-m="sos"]'));
  await p.click('#modal [data-m="sos"] [data-modal="banks"]');
  ok("SOS → bank list", (await vis('#modal [data-m="banks"]')) && (await p.textContent("#nums")).includes("9999"));
  await p.keyboard.press("Escape"); ok("Escape closes the sheet", !(await vis("#modal")));
  await p.click("#tileEgov"); ok("eGov / 102 tile opens the claim form", await vis("#cBtn"));
  await p.click("#cBtn"); ok("claim text generated in the sheet", (await p.textContent("#cOut")).includes("190"));
  await p.click("#mClose");
  await p.click("#sosBtn"); await p.click("#sosChat"); await p.waitForTimeout(200);
  ok("SOS → assistant answers the bank-code scenario", (await vis("#s-help")) && (await p.textContent("#chat")).includes("1414"));

  // assistant: blueprint chips, blackmail scenario, action buttons inside answers
  const chips = await p.$$eval("#chips button", bs => bs.map(b => b.textContent));
  ok("chips include the blueprint's four scenarios", ["1414", "аударып", "Ұтыс", "бопсалап"].every(w => chips.some(c => c.includes(w))), chips.slice(0, 5).join(" | "));
  await p.click('#chips button[data-s="blackmail"]');
  await p.click('#chat .msg.bot:last-child [data-modal="claim"]');
  ok("answer button opens the eOtinish sheet", await vis("#cBtn"));
  await p.click("#mClose");
  ok("disclaimer is shown", (await p.textContent(".disclaimer")).includes("Заң кеңесі емес"));

  // learn: level card, lessons by audience, 3 quests
  await go("learn");
  ok("level card shows «Кибер-hunter N деңгей»", /Кибер-hunter \d+ деңгей/.test(await p.textContent("#lvName")));
  const allLessons = (await p.$$("#lessons .lesson")).length;
  await p.click('#audSeg [data-a="biz"]');
  const bizLessons = (await p.$$("#lessons .lesson")).length;
  ok("audience tabs filter the lessons", allLessons === 9 && bizLessons > 0 && bizLessons < allLessons, allLessons + " → " + bizLessons);
  const pts0 = await p.evaluate(() => state.points);
  // quest 1: giving the code loses, hanging up wins (+30 once)
  await go("quest-call");
  ok("call quest shows a 2-minute timer", (await p.textContent("#qcTimer")) === "2:00");
  await p.click("#qcArea .answers button:nth-child(2)"); await p.click("#qcArea .answers button:nth-child(2)"); await p.click("#qcArea .answers button:nth-child(1)");
  ok("giving the code loses", (await p.textContent("#qcArea")).includes("Алаяқ жеңді"));
  await p.click("#qcArea [data-again]"); await p.click("#qcArea .answers button:nth-child(3)");
  ok("hanging up wins", (await p.textContent("#qcArea")).includes("жеңдіңіз"));
  await p.click("#qcArea [data-again]"); await p.click("#qcArea .answers button:nth-child(3)");
  ok("quest points awarded once", (await p.evaluate(() => state.points)) - pts0 === 30, (await p.evaluate(() => state.points)) - pts0);
  // quest 2: 3 phishing signs
  await go("quest-olx");
  await p.click('#qoArea [data-s="logo"]'); ok("normal element counts as a miss", (await p.textContent("#qoArea")).includes("қате басу: 1"));
  for (const id of ["url", "cvv", "timer"]) await p.click(`#qoArea [data-s="${id}"]`);
  ok("3 signs found wins", (await p.textContent("#qoArea")).includes("Барлық 3 белгі"));
  // quest 3: deepfake friend
  await go("quest-tg");
  await p.click("#qtArea .answers button:nth-child(2)");
  ok("trusting the voice loses with a deepfake explanation", (await p.textContent("#qtArea")).includes("ЖИ дауысты"));
  await p.click("#qtArea [data-again]"); await p.click("#qtArea .answers button:nth-child(4)"); await p.click("#qtArea .answers button:nth-child(2)");
  ok("question then calling back wins", (await p.textContent("#qtArea")).includes("дипфейкті таныдыңыз"));
  await go("learn");
  ok("finished quests are marked", (await vis("#qdone-call")) && (await vis("#qdone-olx")) && (await vis("#qdone-tg")));
  await go("quest-call"); await go("home"); await p.waitForTimeout(1300);
  ok("leaving the call quest stops its timer", await p.evaluate(() => !qc.timer));

  // family: relative switches persist, QR pairing, child alerts feed
  await go("family");
  ok("relative card with consent badge", (await p.textContent("#relList")).includes("Ортақ келісіммен"));
  await p.click('#relList label.switch:has([data-k="tx"])');
  ok("switch saved", await p.evaluate(() => JSON.parse(localStorage.getItem("qalqan:fam")).rels[0].tx === false));
  await p.click("#addRel"); await p.waitForSelector("#qrBox img", { timeout: 8000 }).catch(() => {});
  const qr = await p.$("#qrBox img");
  ok("QR code generated", !!qr && (await qr.getAttribute("src")).startsWith("data:image"), qr ? "img" : await p.textContent("#qrBox"));
  const link = await p.textContent("#qrLink"); await p.click("#mClose");
  ok("QR link carries a pairing token", /#pair-[a-z0-9]+$/.test(link), link.slice(-20));
  await p.goto(link); await p.waitForTimeout(400);
  ok("opening the link asks for consent", await vis('#modal [data-m="pairReq"]'));
  await p.click("#pairYes"); await p.waitForTimeout(150);
  ok("accepting adds the relative", (await p.textContent("#relList")).includes("QR арқылы қосылған"));
  await p.click('#famSeg [data-k="kids"]');
  ok("empty child feed says no threat", (await p.textContent("#kidFeed")).includes("Қауіп анықталған жоқ"));
  await p.click("#kidBtn"); await p.waitForTimeout(100);
  ok("analysis adds an alert to the feed", (await p.textContent("#kidFeed")).includes("Груминг"));


  // profile: privacy counters, my reports, sound controls
  await go("radar"); await p.fill("#rText", "Жалған QR тұрақта, Абай даңғылы"); await p.click("#rSend"); await p.waitForTimeout(100);
  await go("profile");
  ok("my radar reports listed", (await p.textContent("#pReports")).includes("Абай"));
  ok("privacy card shows 0 МБ for private chats", (await p.textContent("#pPrivacy")).includes("0 МБ"));
  const window_ = await p.evaluate(() => { window.__alertPlayed = 0; document.querySelector("#pTestSound").click(); return window.__alertPlayed; });
  ok("test sound button plays", window_ === 1);

  // screenshot OCR (needs network to cdn.jsdelivr.net for the library and kaz/rus/eng data)
  await go("home");
  const png = await p.evaluate(() => { const c = document.createElement("canvas"); c.width = 900; c.height = 160; const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, 900, 160); g.fillStyle = "#000"; g.font = "32px Arial";
    g.fillText("Срочно переведите деньги на безопасный счет", 20, 60); g.fillText("и назовите код из SMS", 20, 110); return c.toDataURL("image/png").split(",")[1]; });
  await p.setInputFiles("#shotIn", { name: "shot.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await p.waitForFunction(() => !/талданып|танылып/.test(document.querySelector("#shotOut").textContent), null, { timeout: 120000 }).catch(() => {});
  const shot = await p.textContent("#shotOut");
  if (/жүктелмеді/.test(shot)) console.log("info OCR library could not be downloaded here (network), the page showed the fallback message");
  else ok("OCR reads the screenshot and flags it", shot.includes("Қауіпті"), shot.slice(0, 80));

  const width = await p.evaluate(() => document.documentElement.scrollWidth);
  ok("no horizontal scroll at 390px", width <= 390, width);
  ok("no console errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} failure(s)` : "v2: all checks passed");
  process.exit(fails ? 1 : 0);
})();
