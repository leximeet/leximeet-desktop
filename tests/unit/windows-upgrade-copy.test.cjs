const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { keepDatabase } = require("../../scripts/test-windows-installed-upgrade.cjs");

test("保留旧资料时包含尚未写回主文件的 WAL 事务", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leximeet-wal-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, "profile.sqlite");
  const copy = path.join(root, "copy.sqlite");
  const db = new DatabaseSync(file);
  try {
    db.exec("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; CREATE TABLE notes(body TEXT)");
    db.exec("PRAGMA user_version=100; INSERT INTO notes VALUES('旧版写入')");
    assert(fs.statSync(file + "-wal").size > 0);
    await keepDatabase(file, copy);
    const restored = new DatabaseSync(copy, { readOnly: true });
    try {
      assert.equal(restored.prepare("PRAGMA user_version").get().user_version, 100);
      assert.equal(restored.prepare("SELECT body FROM notes").get().body, "旧版写入");
    } finally {
      restored.close();
    }
  } finally {
    db.close();
  }
});
