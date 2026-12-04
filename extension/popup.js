(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const box = document.getElementById("box"), title = document.getElementById("title");
  const url = tab && tab.url || "";
  if (!/^https?:/i.test(url)) {
    box.className = "box ok"; title.textContent = "Бұл бетті тексерудің қажеті жоқ"; return;
  }
  const r = analyzeUrl(url);
  const lvl = r.score >= 50 ? "bad" : r.score >= 25 ? "warn" : "ok";
  box.className = "box " + lvl;
  title.textContent = r.official ? "Ресми сайт" : { bad: "Қауіпті сайт", warn: "Күмәнді сайт", ok: "Қауіп белгісі табылмады" }[lvl];
  document.getElementById("host").textContent = r.host;
  const ul = document.getElementById("signs");
  for (const s of r.signs) { const li = document.createElement("li"); li.textContent = s.t; ul.appendChild(li); }
})();
