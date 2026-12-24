import assert from "node:assert/strict";
import test from "node:test";
import { mergeDomainBackup } from "../domain-backup.js";

test("Импорт сохраняет мои сайты и пропускает повторы и основные правила", () => {
  const backup = JSON.stringify(["orca.dev", "ORCA.DEV", "app.orca.dev", "chatgpt.com", "saved.test"]);
  const merged = mergeDomainBackup(["saved.test", "other.test"], backup);
  assert.deepEqual([...merged], ["saved.test", "other.test", "orca.dev"]);
});

test("Некорректный импорт не меняет существующий список", () => {
  const hosts = ["saved.test"];
  for (const backup of ["{", "{}", "[null]", '["ok.test", "*.test"]', '["https://site.test/"]', '["site.test:9000"]']) {
    assert.throws(() => mergeDomainBackup(hosts, backup));
    assert.deepEqual(hosts, ["saved.test"]);
  }
});
