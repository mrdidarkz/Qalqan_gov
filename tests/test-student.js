// Student shield: dropper (money mule) offer check, claim presets, quest 4, privacy policy, Russian mode.
// Usage: node tests/test-student.js   (needs Playwright)
const { chromium } = require("playwright");
const path = require("path");
const url = "file://" + path.join(__dirname, "..", "index.html");
let fails = 0;
const ok = (name, cond, extra = "") => { console.log((cond ? "ok   " : "FAIL ") + name + (extra ? " (" + extra + ")" : "")); if (!cond) fails++; };

const CASES = [
  ["ru: receive and forward to USDT for a percent", "Подработка для студентов: на карту приходят переводы от клиентов, переводишь их дальше на USDT-кошелёк, 5% твои. Пиши куратору, никому не говори.", "bad"],
  ["kk: rent your card with PIN", "Картаңды 2 аптаға жалға бер, күніне 10 000 ₸ төлейміз. Тек карта мен PIN керек. Ешкімге айтпа.", "bad"],
  ["kk: money comes in, send it on", "Студенттерге жұмыс: картаңа ақша түседі, оны әрі қарай аударасың, 3% сенікі", "bad"],
  ["ru: open a sole proprietorship and hand over the digital signature", "Открой ИП на своё имя и дай ЭЦП на день, заплатим 50 000", "bad"],
  ["ru: cash out at an ATM", "Нужно снимать наличные в банкомате и передавать курьеру, платим процент", "bad"],
  ["kk: normal job with a labour contract", "Кофейняға бариста керек, кешкі ауысым. Еңбек шарты жасалады, жалақы айына екі рет картаға түседі. Түйіндемені enbek.kz арқылы жіберіңіз.", "ok"],
  ["ru: courier with official employment", "Ищем курьера, оплата еженедельно на карту, официальное трудоустройство, трудовой договор", "ok"],
  ["ru: tutoring job", "Требуется репетитор по математике для школьника, 2 раза в неделю, оплата 5000 тг за занятие", "ok"],
];

(async () => {
  const b = await chromium.launch();
  for (const lang of ["kk", "ru"]) {
    const p = await b.newPage({ viewport: { width: 390, height: 860 } });
    const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
    await p.addInitScript(lang => {
      localStorage.setItem("qalqan:session", JSON.stringify({ kind: "phone", value: "77015550199", name: "", since: Date.now() }));
      localStorage.setItem("qalqan:onboarded", "true"); localStorage.setItem("qalqan:lang", JSON.stringify(lang));
    }, lang);
    await p.goto(url); await p.waitForTimeout(400);
    const vis = s => p.isVisible(s);

    if (lang === "kk") {
      for (const [name, text, exp] of CASES) {
        const got = await p.evaluate(t => { const r = analyzeOffer(t); return r.score >= 50 ? "bad" : r.score >= 25 ? "warn" : "ok"; }, text);
        ok("rules: " + name, got === exp, "got " + got);
      }
      ok("home shows the Student shield tile", await vis("#tileStudent"));
      ok("home has one search box instead of the status card", (await vis("#qIn")) && !(await p.textContent("#s-home")).includes("қорғаулысыз"));
      ok("deepfake page removed", !(await p.$("#s-deepfake")));
      await p.click("#tileStudent"); await p.waitForTimeout(150);
      ok("tile opens the Student shield", await vis("#dpBtn"));
      await p.click("#dpBtn"); await p.waitForTimeout(150);
      ok("default sample is a dropper scheme", (await p.textContent("#dpOut .vt")) === "Дроппер схемасы");
      await p.click('#s-student [data-v-ru*="кофейню"]'); await p.click("#dpBtn"); await p.waitForTimeout(150);
      ok("normal vacancy sample shows no dropper signs", (await p.textContent("#dpOut .vt")) === "Дроппер белгісі табылмады");
      await p.click('#s-student [data-claim="7"]'); await p.waitForTimeout(150);
      ok("claim preset: dropper type chosen", (await p.$eval("#cType", s => s.selectedIndex)) === 7);
      await p.click("#cBtn"); ok("dropper claim cites article 232-1", (await p.textContent("#cOut")).includes("232-1"));
      await p.click("#mClose");
      await p.click('#s-student [data-claim="8"]'); await p.click("#cBtn");
      ok("data leak claim cites article 147", (await p.textContent("#cOut")).includes("147-бабы"));
      await p.click("#mClose");
      await p.evaluate(() => { location.hash = "quest-drop"; }); await p.waitForTimeout(200);
      await p.click("#qdArea .answers button >> nth=0"); await p.click("#qdArea .answers button >> nth=2");
      ok("quest 4: refusing wins", (await p.textContent("#qdArea .vt")).includes("таныдыңыз"));
      await p.evaluate(() => { location.hash = "learn"; }); await p.waitForTimeout(200);
      ok("quest 4 marked as done on CyberBilim", await vis("#qdone-drop"));
      await p.evaluate(() => { location.hash = "help"; }); await p.waitForTimeout(150);
      await p.fill("#chatIn", "мне предложили сдать карту в аренду за процент"); await p.click("#chatForm button"); await p.waitForTimeout(200);
      ok("assistant answers the dropper scenario", (await p.textContent("#chat .msg.bot:last-child")).includes("232-1"));
      await p.evaluate(() => { location.hash = "learn"; }); await p.waitForTimeout(150);
      ok("5 topics listed", (await p.$$("#topics .topic")).length === 5);
      const bank = await p.evaluate(() => QUIZ.topics.map(t => [t.id, QUIZ.items.filter(q => q.t === t.id).length, QUIZ.items.filter(q => q.t === t.id && q.l === "h").length]));
      ok("every topic has 20 questions, 10 of them hard", bank.every(([, n, h]) => n === 20 && h === 10), JSON.stringify(bank));
      await p.click('#topics [data-topic="drop"]');
      ok("a topic run has 20 questions, medium first, hard last", await p.evaluate(() => Q.list.length === 20 && Q.list[0].l === "m" && Q.list[19].l === "h"));
      await p.evaluate(() => { for (const x of QUIZ.topics) state.topics = { ...(state.topics || {}), [x.id]: 20 }; state.topics.drop = 0; state.cert = null; });
      for (let i = 0; i < 20; i++) { const k = await p.evaluate(() => Q.list[Q.i].ok); await p.click(`.answers button[data-k="${k}"]`); await p.click("#qNext"); }
      ok("passing all 5 topics gives the certificate", (await p.textContent("#qArea")).includes("СЕРТИФИКАТ"));
      ok("and the bonus: gold shield", await p.evaluate(() => state.gold === 1));
      await p.evaluate(() => { location.hash = "radar"; }); await p.waitForTimeout(150);
      ok("report page: police first, then warning others", (await p.textContent("#s-radar h2")) === "Жауапты органға хабарлау" && await vis("#rCall"));
      await p.evaluate(() => { location.hash = "profile"; }); await p.waitForTimeout(150);
      await p.click('[data-modal="privacy"]'); await p.waitForTimeout(150);
      ok("privacy policy opens from the profile", await vis('[data-m="privacy"]'));
    } else {
      await p.evaluate(() => { location.hash = "student"; }); await p.waitForTimeout(200);
      ok("ru: page is translated", (await p.textContent("#s-student h2")) === "Студенческий щит");
      await p.click('#s-student [data-v-ru*="Сдай карту"]');
      ok("ru: sample buttons fill Russian text", (await p.inputValue("#dpIn")).startsWith("Привет! Сдай карту"));
      await p.click("#dpBtn"); await p.waitForTimeout(150);
      ok("ru: verdict translated", (await p.textContent("#dpOut .vt")) === "Схема дропперства");
    }
    const w = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(lang + ": no horizontal scroll at 390px", w <= 390, String(w));
    ok(lang + ": no console errors", errs.length === 0, errs.join("; "));
    await p.close();
  }
  await b.close();
  console.log(fails ? `student: ${fails} failure(s)` : "student: all checks passed");
  process.exit(fails ? 1 : 0);
})();
