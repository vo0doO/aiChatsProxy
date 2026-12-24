import { domains } from "./domains.js";

const exactHosts = new Set(domains.filter(domain => !domain.startsWith("*.")));
const subdomainParents = new Set(
  domains.filter(domain => domain.startsWith("*.")).map(domain => domain.slice(2))
);

export function matchesDomain(host) {
  if (exactHosts.has(host)) return true;

  let separator = host.indexOf(".");
  while (separator !== -1) {
    host = host.slice(separator + 1);
    if (subdomainParents.has(host)) return true;
    separator = host.indexOf(".");
  }
  return false;
}

export function createProxyScript(proxy, addedHosts) {
  const destination = `PROXY ${proxy.host}:${proxy.port}`;
  return `
    const exactHosts = new Set(${JSON.stringify([...exactHosts, ...addedHosts])});
    const subdomainParents = new Set(${JSON.stringify([...subdomainParents])});
    ${matchesDomain.toString()}
    function FindProxyForURL(url, host) {
      return matchesDomain(host) ? ${JSON.stringify(destination)} : "DIRECT";
    }
  `;
}
