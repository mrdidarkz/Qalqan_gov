(async () => {
  const tab = new URLSearchParams(location.search).get("tab");
  const key = "block:" + tab;
  const data = (await chrome.storage.session.get(key))[key];
  if (!data) { document.getElementById("host").textContent = "Мекенжай белгісіз"; return; }
  document.getElementById("host").textContent = data.url;
  const ul = document.getElementById("signs");
  for (const s of data.signs.filter(s => !s.good)) {
    const li = document.createElement("li"); li.textContent = s.t; ul.appendChild(li);
  }
  document.getElementById("back").onclick = () => {
    if (history.length > 2) history.go(-2); else location.href = "https://www.google.com";
  };
  document.getElementById("go").onclick = () => chrome.runtime.sendMessage({ type: "proceed", url: data.url, host: data.host });
})();
