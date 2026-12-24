import { matchesDomain } from "./routing.js";

export function mergeDomainBackup(addedHosts, backup) {
  let hosts;
  try {
    hosts = JSON.parse(backup);
  } catch {
    throw new Error("Не удалось прочитать JSON. Проверьте файл.");
  }
  if (!Array.isArray(hosts)) throw new Error("Ожидается JSON со списком доменов.");

  const merged = new Set(addedHosts);
  for (const [index, entry] of hosts.entries()) {
    const host = typeof entry === "string" ? entry.trim().toLowerCase() : "";
    if (!isExactHost(host)) {
      throw new Error(`Строка списка № ${index + 1} должна содержать только домен без маски, протокола и пути.`);
    }
    if (!matchesDomain(host)) merged.add(host);
  }
  return merged;
}

function isExactHost(host) {
  if (!host || host.includes("*")) return false;
  try {
    return new URL(`https://${host}`).hostname === host;
  } catch {
    return false;
  }
}
