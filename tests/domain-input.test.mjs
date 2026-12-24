import assert from "node:assert/strict";
import test from "node:test";
import { parseDomain } from "../domain-input.js";
import { mergeDomainBackup } from "../domain-backup.js";

test("Ручное добавление сохраняет только точное имя хоста", () => {
  assert.equal(parseDomain("  ORCA.Dev  "), "orca.dev");
  assert.equal(parseDomain("https://Docs.Example.test:9443/a?q=1#top"), "docs.example.test");
  assert.equal(parseDomain("example.test/path"), "example.test");
  assert.equal(parseDomain("http://localhost:8000"), "localhost");
  assert.equal(parseDomain("пример.рф"), "xn--e1afmkfd.xn--p1ai");
});

test("Ошибки ввода и маски не создают правил", () => {
  for (const input of ["", "  ", "a b", "*.test", "a..test", "-bad.test", "ftp://host.test", "user@host.test", "/path", "https://", "foo,bar.test"]) {
    assert.throws(() => parseDomain(input), input);
  }
});

test("Введённые домены можно перенести через JSON", () => {
  const hosts = ["ORCA.dev", "https://пример.рф/path", "docs.example.test"].map(parseDomain);
  assert.deepEqual([...mergeDomainBackup([], JSON.stringify(hosts))], hosts);
});
