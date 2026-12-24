export function parseDomain(input) {
  const address = input.trim();
  const invalidAddress = new Error("Введите домен или ссылку HTTP или HTTPS.");
  const withoutProtocol = address.replace(/^https?:\/\//i, "");
  const [authority] = withoutProtocol.split(/[/?#]/, 1);
  if (authority.includes("*")) throw new Error("Введите точный домен без маски, например orca.dev.");
  if (!authority || authority.endsWith(":") || /[\s\\@]/.test(authority)) throw invalidAddress;

  let url;
  try {
    url = new URL(`https://${authority}`);
  } catch {
    throw invalidAddress;
  }
  const host = url.hostname;
  if (host.startsWith("[")) return host;
  const labels = host.split(".");
  if (host.length > 253 || labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
    throw invalidAddress;
  }
  return host;
}
