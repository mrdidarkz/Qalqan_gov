// Sign-in gate and profile page (demo one-time codes). Usage: node tests/test-login.js
const { chromium } = require("playwright");
const path = require("path");
const root = path.join(__dirname, "..");

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 } });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  let fails = 0; const ok = (name, pass, info) => { if (!pass) fails++; console.log(`${pass ? "ok  " : "FAIL"} ${name}${info !== undefined ? " (" + info + ")" : ""}`); };
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); return !!e && !e.closest("[hidden]") && getComputedStyle(e).display !== "none"; }, s);
  const url = "file://" + path.join(root, "index.html");

  // 1. a new visitor sees only the sign-in screen, whatever the address says
  await p.goto(url + "#check"); await p.waitForTimeout(300);
  ok("sign-in screen shown to a new visitor", await vis("#s-login"));
  ok("app screens hidden before sign-in", !(await vis("#s-check")) && !(await vis("#s-home")));
  ok("bottom navigation hidden before sign-in", !(await vis("nav.tabs")));

  // 2. input checks
  await p.fill("#lgPhone", "12345"); await p.click("#lgSend");
  ok("bad phone number rejected", (await p.textContent("#lgErr1")).includes("+7 7XX"));
  await p.click('#lgSeg [data-k="email"]'); await p.fill("#lgEmail", "not-an-email"); await p.click("#lgSend");
  ok("bad email rejected", (await p.textContent("#lgErr1")).includes("name@mail.kz"));
  await p.fill("#lgEmail", "Aliya@Mail.kz"); await p.click("#lgSend");
  ok("email accepted, code step shown", await vis("#lgStep2"));
  ok("code sent to the normalised address", (await p.textContent("#lgTo")) === "aliya@mail.kz", await p.textContent("#lgTo"));
  ok("resend is locked for 30 s", await p.isDisabled("#lgResend"), await p.textContent("#lgResend"));
  await p.click("#lgBack"); await p.click('#lgSeg [data-k="phone"]');

  // 3. phone: wrong codes, lock-out, then a fresh code works
  await p.fill("#lgPhone", "8 701 555 01 99"); await p.click("#lgSend");
  ok("phone normalised to +7", (await p.textContent("#lgTo")) === "+7 701 555 01 99", await p.textContent("#lgTo"));
  const code = (await p.textContent("#lgCode")).trim();
  ok("demo code is 6 digits", /^\d{6}$/.test(code), code);
  const wrong = code === "000000" ? "111111" : "000000";
  await p.fill("#lgCodeIn", "12"); await p.click("#lgVerify");
  ok("short code rejected", (await p.textContent("#lgErr2")).includes("6"));
  for (let i = 0; i < 4; i++) { await p.fill("#lgCodeIn", wrong); await p.waitForTimeout(50); }
  ok("wrong code keeps the gate shut and counts down", (await vis("#s-login")) && (await p.textContent("#lgErr2")).includes("1"), await p.textContent("#lgErr2"));
  await p.fill("#lgCodeIn", wrong); await p.waitForTimeout(50);
  await p.fill("#lgCodeIn", code); await p.waitForTimeout(100);
  ok("after 5 wrong tries even the right code is refused", (await vis("#s-login")) && (await p.textContent("#lgErr2")).includes("Жаңа код"), await p.textContent("#lgErr2"));
  await p.evaluate(() => { AUTH.pending && (AUTH.pending.exp = 0); });
  await p.click("#lgBack"); await p.fill("#lgPhone", "+77015550199"); await p.click("#lgSend");
  const code2 = (await p.textContent("#lgCode")).trim();
  await p.fill("#lgCodeIn", code2); await p.waitForTimeout(200);
  // first sign-in on this device: screen 0 onboarding (3 steps) before the app
  ok("right code opens onboarding first", (await vis("#s-onboard")) && !(await vis("#s-login")) && !(await vis("#s-home")));
  ok("navigation and SOS hidden during onboarding", !(await vis("nav.tabs")) && !(await vis("#sosBtn")));
  await p.click('#obRoles [data-role="parents"]'); await p.click("#obNext1");
  ok("role step goes straight to the last step (no fake permission switches)", (await vis("#ob3")) && !(await p.$("#ob2")));
  await p.click("#obDone"); await p.waitForTimeout(150);
  ok("onboarding done opens the app", (await vis("#s-home")) && !(await vis("#s-onboard")));
  ok("navigation and SOS visible after sign-in", (await vis("nav.tabs")) && (await vis("#sosBtn")));
  ok("role choice shows a hint on the home screen", (await vis("#roleHint")) && (await p.textContent("#roleHint")).includes("QR"));

  // 4. expired code
  // (covered by AUTH.verify: a code older than 5 minutes returns "expired")
  const exp = await p.evaluate(async () => { await AUTH.send("phone", "77015550199"); AUTH.pending.exp = Date.now() - 1; return (await AUTH.verify(AUTH.pending.code)).err; });
  ok("expired code refused", exp === "expired", exp);

  // 5. stays signed in after reload; profile works
  await p.reload(); await p.waitForTimeout(300);
  ok("still signed in after reload, no second onboarding", await vis("#s-home"));
  await p.click('nav.tabs a[data-tab="profile"]'); await p.waitForTimeout(150);
  ok("profile opens from the 5th tab", await vis("#s-profile"));
  ok("contact shown masked", (await p.textContent("#pContact")).includes("+7 701 ••• •• 99"), await p.textContent("#pContact"));
  await p.fill("#pName", "Әлия"); await p.click("#pSave"); await p.waitForTimeout(100);
  ok("name saved", (await p.textContent("#pTitle")) === "Әлия" && (await p.textContent("#pAva")) === "Ә");
  ok("stats shown", (await p.$$("#pStats .pstat")).length === 6);
  ok("verification and badge shown", (await p.textContent("#pVerify")).includes("Телефон") && (await p.textContent("#pBadge")).includes("Кибер-hunter"));

  // 6. sign out with in-page confirmation, sign back in, name remembered
  await p.click("#pLogout"); ok("sign-out asks first", await vis("#pConfirm"));
  await p.click("#pLogoutNo"); ok("cancel keeps you signed in", await vis("#s-profile"));
  await p.click("#pLogout"); await p.click("#pLogoutYes"); await p.waitForTimeout(150);
  ok("signed out returns to the gate", (await vis("#s-login")) && !(await vis("nav.tabs")));
  await p.reload(); await p.waitForTimeout(300);
  ok("still signed out after reload", await vis("#s-login"));
  await p.fill("#lgPhone", "+7 701 555 01 99"); await p.click("#lgSend");
  await p.fill("#lgCodeIn", (await p.textContent("#lgCode")).trim()); await p.waitForTimeout(200);
  await p.evaluate(() => { location.hash = "profile"; }); await p.waitForTimeout(150);
  ok("name remembered for the same number", (await p.textContent("#pTitle")) === "Әлия");

  const width = await p.evaluate(() => document.documentElement.scrollWidth);
  ok("no horizontal scroll at 400px", width <= 400, width);
  ok("no console errors", errs.length === 0, errs.join(" | "));
  await p.screenshot({ path: path.join(__dirname, "..", "tests", "profile.png") });
  await b.close();
  console.log(fails ? `${fails} failure(s)` : "login: all checks passed");
  process.exit(fails ? 1 : 0);
})();
