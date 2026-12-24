const modes = document.querySelectorAll("nav button");
const site = document.getElementById("site");
const description = document.getElementById("description");
const error = document.getElementById("error");
let host = "";

for (const button of modes) {
  button.addEventListener("click", () => requestAction(button.id));
}
site.addEventListener("click", () => requestAction(site.dataset.action));
document.getElementById("reload").addEventListener("click", () => chrome.runtime.reload());
document.getElementById("domains").addEventListener("click", openDomainList);

async function openDomainList() {
  const url = chrome.runtime.getURL("domains.html");
  const [existing] = await chrome.tabs.query({ url, windowType: "popup" });
  if (existing) {
    await chrome.windows.update(existing.windowId, { focused: true });
  } else {
    await chrome.windows.create({ url, type: "popup", width: 720, height: 700 });
  }
}

async function openPopup() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (/^https?:\/\//.test(tab?.url)) host = new URL(tab.url).hostname;
  document.getElementById("host").textContent = host || "Служебная вкладка";
  await requestAction("status");
}

async function requestAction(action) {
  error.textContent = "";
  for (const button of [...modes, site]) button.disabled = true;
  try {
    const state = await chrome.runtime.sendMessage({ action, host });
    if (state.error) throw new Error(state.error);
    showState(state);
  } catch (failure) {
    error.textContent = failure.message;
  } finally {
    for (const button of [...modes, site]) button.disabled = false;
  }
}

function showState({ mode, preset, added }) {
  for (const button of modes) {
    button.setAttribute("aria-pressed", button.id === mode);
  }

  site.hidden = !host || preset;
  site.dataset.action = added ? "remove" : "add";
  site.classList.toggle("remove", added);
  site.textContent = added ? "Убрать из списка Proxy" : "Добавить в список Proxy";

  const membership = preset ? "В основном списке" : added ? "В вашем списке" : "Вне списка";
  const routes = {
    off: "Настройки Chrome",
    proxyman: "Через Proxyman",
    proxy: preset || added ? "Через прокси" : "Напрямую",
  };
  description.textContent = host ? `${membership} · ${routes[mode]}` : "Откройте сайт по HTTP или HTTPS";
}

openPopup();
