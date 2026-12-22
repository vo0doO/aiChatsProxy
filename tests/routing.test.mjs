import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { domains } from "../domains.js";
import { createProxyScript, matchesDomain } from "../routing.js";

const proxy = { host: "proxy.test", port: 8000 };
const script = createProxyScript(proxy, ["added.test"]);
const findProxy = runInNewContext(script + "\nFindProxyForURL");

test("Список в меню и PAC одинаково обрабатывают домены и маски", () => {
  for (const domain of domains) {
    const base = domain.replace(/^\*\./, "");
    const hosts = [base, `app.${base}`, `a.b.${base}`, `other${base}`, `${base}.invalid`];
    for (const host of hosts) {
      const expected = domains.some(rule =>
        rule.startsWith("*.") ? host.endsWith(rule.slice(1)) : host === rule
      );
      assert.equal(matchesDomain(host), expected, host);
      assert.equal(findProxy("", host), expected ? "PROXY proxy.test:8000" : "DIRECT", host);
    }
  }
});

test("Добавление сайта не затрагивает поддомены и основной список", () => {
  assert.equal(findProxy("", "added.test"), "PROXY proxy.test:8000");
  assert.equal(findProxy("", "sub.added.test"), "DIRECT");
  assert.equal(matchesDomain("added.test"), false);
});
