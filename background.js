import { createProxyScript, matchesDomain } from "./routing.js";

const proxymanRoute = "PROXY 192.168.0.164:9090; DIRECT";
const badges = {
  proxy: { text: "ON", color: "#06775c", title: "Proxy по списку сайтов" },
  proxyman: { text: "PM", color: "#6741bc", title: "Proxyman" },
  off: { text: "OFF", color: "#526071", title: "Настройки Chrome" },
};

const maxRememberedRequests = 256;
const attemptedRequests = new Set();
let proxyConfig;

chrome.webRequest.onAuthRequired.addListener(
  (details, respond) => {
    if (!details.isProxy) return respond({});
    authorizeProxy(details).then(respond, () => respond({}));
  },
  { urls: ["<all_urls>"] },
  ["asyncBlocking"]
);

chrome.proxy.settings.onChange.addListener(updateBadge);
chrome.runtime.onStartup.addListener(updateBadge);
chrome.runtime.onInstalled.addListener(refreshSettings);
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url !== chrome.runtime.getURL("popup.html")) return;
  handleAction(message).then(respond, error => respond({ error: error.message }));
  return true;
});

async function readProxyConfig() {
  if (proxyConfig) return proxyConfig;

  try {
    const response = await fetch("proxy.local.json");
    const { host, port, username = "", password = "" } = await response.json();
    if (typeof host !== "string" || !/^[a-z0-9.-]+$/i.test(host)) throw new Error();
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error();
    if (typeof username !== "string" || typeof password !== "string") throw new Error();
    proxyConfig = { host: host.toLowerCase(), port, username, password };
    return proxyConfig;
  } catch {
    throw new Error("Проверьте proxy.local.json. Образец — proxy.example.json.");
  }
}

async function authorizeProxy({ challenger, requestId }) {
  const proxy = await readProxyConfig();
  if (challenger.host !== proxy.host || challenger.port !== proxy.port || !proxy.username) return {};
  if (await getMode() !== "proxy") return {};
  if (attemptedRequests.has(requestId)) return { cancel: true };

  if (attemptedRequests.size >= maxRememberedRequests) {
    const oldestRequest = attemptedRequests.values().next().value;
    attemptedRequests.delete(oldestRequest);
  }
  attemptedRequests.add(requestId);
  return { authCredentials: { username: proxy.username, password: proxy.password } };
}

async function getMode() {
  const { levelOfControl, value } = await chrome.proxy.settings.get({ incognito: false });
  if (levelOfControl !== "controlled_by_this_extension" || value.mode !== "pac_script") return "off";
  return value.pacScript.data.includes(proxymanRoute) ? "proxyman" : "proxy";
}

async function updateBadge() {
  const mode = await getMode();
  const { text, color, title } = badges[mode];
  await Promise.all([
    chrome.action.setBadgeBackgroundColor({ color }),
    chrome.action.setBadgeText({ text }),
    chrome.action.setTitle({ title: `aiChatsProxy · ${title}` }),
  ]);
  return mode;
}

async function setMode(mode, addedHosts) {
  if (mode === "off") {
    await chrome.proxy.settings.clear({ scope: "regular" });
    return;
  }

  const script = mode === "proxyman"
    ? `function FindProxyForURL(url, host) { return "${proxymanRoute}"; }`
    : createProxyScript(await readProxyConfig(), addedHosts);
  await chrome.proxy.settings.set({
    scope: "regular",
    value: { mode: "pac_script", pacScript: { data: script } },
  });
}

async function refreshSettings() {
  const mode = await getMode();
  const { addedHosts } = await chrome.storage.local.get({ addedHosts: [] });
  if (mode !== "proxyman") await setMode(mode, addedHosts);
  await updateBadge();
}

async function handleAction({ action, host }) {
  const { addedHosts } = await chrome.storage.local.get({ addedHosts: [] });
  const sites = new Set(addedHosts);
  const preset = matchesDomain(host);
  const switchingMode = Object.hasOwn(badges, action);

  if (switchingMode) {
    await setMode(action, sites);
  } else if (action === "add" || action === "remove") {
    if (!host || preset) throw new Error("Этот адрес нельзя изменить.");
    if (action === "add") sites.add(host);
    else sites.delete(host);
    if (await getMode() === "proxy") await setMode("proxy", sites);
    await chrome.storage.local.set({ addedHosts: [...sites] });
  }

  const mode = await getMode();
  if (switchingMode && mode !== action) {
    throw new Error("Chrome не разрешил сменить режим прокси.");
  }
  return { mode, preset, added: sites.has(host) };
}
