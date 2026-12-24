import { domains } from "./domains.js";
import { parseDomain } from "./domain-input.js";

const filters = document.querySelectorAll("nav button");
const search = document.getElementById("search");
const tableBody = document.querySelector("tbody");
const empty = document.getElementById("empty");
const status = document.getElementById("status");
const file = document.getElementById("file");
const importButton = document.getElementById("import");
const exportButton = document.getElementById("export");
const domainInput = document.getElementById("domain");
const addButton = document.getElementById("add");

let selectedList = "all";
let personalHosts = [];
let rules = [];

for (const button of filters) {
  button.addEventListener("click", () => {
    status.textContent = "";
    selectedList = button.value;
    renderRules();
  });
}

search.addEventListener("input", () => {
  status.textContent = "";
  renderRules();
});
exportButton.addEventListener("click", exportDomains);
importButton.addEventListener("click", () => file.click());
file.addEventListener("change", importDomains);
document.getElementById("add-domain").addEventListener("submit", addDomain);
domainInput.addEventListener("input", () => {
  status.textContent = "";
});

chrome.storage.local.onChanged.addListener(changes => {
  if (changes.addedHosts) updateRules(changes.addedHosts.newValue ?? []);
});
const { addedHosts } = await chrome.storage.local.get({ addedHosts: [] });
updateRules(addedHosts);

function updateRules(hosts) {
  personalHosts = hosts;
  exportButton.disabled = hosts.length === 0;
  rules = [
    ...domains.map(domain => ({ domain, source: "preset" })),
    ...hosts.map(domain => ({ domain, source: "personal" })),
  ].sort((first, second) =>
    first.domain.replace(/^\*\./, "").localeCompare(second.domain.replace(/^\*\./, ""))
  );
  renderRules();
}

function renderRules() {
  const query = search.value.trim().toLowerCase();
  const matches = rules.filter(rule => rule.domain.includes(query));
  const visible = matches.filter(rule => selectedList === "all" || rule.source === selectedList);
  for (const button of filters) {
    button.setAttribute("aria-pressed", button.value === selectedList);
    button.querySelector("span").textContent = button.value === "all"
      ? matches.length
      : matches.filter(rule => rule.source === button.value).length;
  }
  tableBody.replaceChildren(...visible.map(createRow));
  document.querySelector("main").scrollTop = 0;
  empty.hidden = visible.length > 0;
  empty.textContent = query
    ? "По этому запросу доменов нет."
    : "Здесь появятся ваши домены. Введите первый адрес внизу.";
}

async function addDomain(event) {
  event.preventDefault();
  if (addButton.disabled) return;
  addButton.disabled = true;
  domainInput.readOnly = true;
  try {
    const host = parseDomain(domainInput.value);
    const result = await chrome.runtime.sendMessage({ action: "add", host });
    if (result.error) throw new Error(result.error);
    domainInput.value = "";
    status.classList.remove("error");
    status.textContent = `${host} добавлен в «Мои».`;
    selectedList = "personal";
    search.value = "";
    renderRules();
  } catch (failure) {
    status.classList.add("error");
    status.textContent = failure.message;
    domainInput.select();
  } finally {
    domainInput.readOnly = false;
    addButton.disabled = false;
    domainInput.focus();
  }
}

function createRow({ domain, source }) {
  const row = document.createElement("tr");
  row.insertCell().textContent = domain;
  row.insertCell().textContent = domain.startsWith("*.") ? "Только поддомены" : "Точный адрес";
  const label = document.createElement("span");
  label.className = source;
  label.textContent = source === "personal" ? "Мой" : "Основной";
  row.insertCell().append(label);
  return row;
}

function exportDomains() {
  const backup = new Blob([JSON.stringify(personalHosts, null, 2)], { type: "application/json" });
  const download = document.createElement("a");
  download.href = URL.createObjectURL(backup);
  download.download = "domains.local.json";
  download.click();
  setTimeout(() => URL.revokeObjectURL(download.href), 1000);
}

async function importDomains() {
  const [selectedFile] = file.files;
  if (!selectedFile) return;
  importButton.disabled = true;
  try {
    const backup = await selectedFile.text();
    const result = await chrome.runtime.sendMessage({ action: "import", backup });
    if (result.error) throw new Error(result.error);
    status.classList.remove("error");
    status.textContent = result.imported ? `Добавлено доменов: ${result.imported}` : "Новых доменов нет.";
    selectedList = "personal";
    search.value = "";
    renderRules();
  } catch (failure) {
    status.classList.add("error");
    status.textContent = failure.message;
  } finally {
    file.value = "";
    importButton.disabled = false;
  }
}
