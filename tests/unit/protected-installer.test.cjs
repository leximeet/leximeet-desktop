"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { verifyInstalledFiles } = require("../../scripts/reuse-protected-installer.cjs");

test("复用受防护安装器必须逐文件一致，额外文件或同名内容变化均拒绝", async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "leximeet-installer-compare-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const dirs = ["rebuilt", "installed"].map((n) => path.join(temp, n));
  for (const directory of dirs) {
    fs.mkdirSync(path.join(directory, "resources"), { recursive: true });
    fs.writeFileSync(path.join(directory, "resources", "app.asar"), "approved content");
  }
  fs.writeFileSync(path.join(dirs[1], "Uninstall LexiMeet.exe"), "test uninstaller");
  assert.equal(await verifyInstalledFiles(...dirs), 1);
  fs.writeFileSync(path.join(dirs[1], "resources", "app.asar"), "modified content");
  await assert.rejects(verifyInstalledFiles(...dirs), /程序文件不同/);
  fs.writeFileSync(path.join(dirs[1], "unexpected.dll"), "other");
  await assert.rejects(verifyInstalledFiles(...dirs), /程序清单/);
});
