"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { DatabaseSync, backup } = require("node:sqlite");
const { createInstallation } = require("./lib/installer.cjs");
const { downloadPreviousRelease } = require("./verify-previous-release.cjs");
const { findArtifact } = require("./artifacts.cjs");
const { hashFile } = require("../electron/services/text-dictionary-index.cjs");

const sample = {
  OLD_BOOK: "Windows upgrade sample",
  OLD_NOTE: "A note from the previous installation.",
  OLD_WORD: "preserve",
  OLD_CONTEXT: "We preserve a record from the public Windows installer.",
  NEW_WORD: "continue",
  NEW_CONTEXT: "We continue writing after replacing the Windows installer.",
};

// 旧版与新版本都从可见界面写资料。进程正常退出后只读核对，避免把造库当作升级。
function snapshot(filename) {
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 100);
    return Object.fromEntries(
      ["books", "words", "encounters", "word_books", "word_details", "settings"].map((table) => [
        table,
        db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all(),
      ]),
    );
  } finally {
    db.close();
  }
}

// Core 使用 WAL；旧版正常退出后主库仍可能有已提交的页留在 WAL 中。
async function keepDatabase(filename, copy) {
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    await backup(db, copy);
  } finally {
    db.close();
  }
}

async function verify() {
  const env = process.env;
  assert(process.platform === "win32" && process.arch === "x64");
  const hosted = env.GITHUB_ACTIONS === "true" && env.RUNNER_ENVIRONMENT === "github-hosted";
  assert(hosted || env.LEXIMEET_DISPOSABLE_MACHINE === "1", "需要一次性的 Windows 验收环境");
  const next = env.LEXIMEET_INSTALLER || findArtifact("installer", undefined, "exe");
  const version = env.LEXIMEET_BUILD_VERSION || require("../package.json").version;
  const testTemp = env.RUNNER_TEMP || os.tmpdir();
  const root = fs.mkdtempSync(path.join(testTemp, "leximeet-windows-upgrade-"));
  const profile = path.join(root, "profile");
  const db = path.join(profile, "core", "leximeet.sqlite");
  const appEnv = {
    ...env,
    ...sample,
    RUNNER_TEMP: testTemp,
    UPGRADE_PRODUCT_VERSION: version,
    LEXIMEET_PROFILE: "local",
    LEXIMEET_DATA_DIR: profile,
  };
  for (const name of Object.keys(appEnv))
    if (name.startsWith("LEXIMEET_TEST_") || name === "LEXIMEET_SEED_DEMO") delete appEnv[name];
  const open = (phase, exe) =>
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-STA",
        "-File",
        path.join(__dirname, "windows-upgrade-ui.ps1"),
        "-Phase",
        phase,
        "-Executable",
        exe,
      ],
      { stdio: "inherit", timeout: 300000, env: appEnv },
    );
  try {
    const previous = await downloadPreviousRelease(root);
    const installation = createInstallation();
    try {
      console.log(`Windows NSIS ${version} SHA-256 ${await hashFile(next)}`);
      const exe = installation.install(previous);
      const resources = path.join(path.dirname(exe), "resources");
      const appFile = path.join(resources, "app.asar"),
        jar = path.join(resources, "core", "leximeet-core.jar");
      const oldAsar = await hashFile(appFile),
        oldJar = await hashFile(jar);
      assert(!fs.existsSync(profile));
      open("old", exe);
      const before = snapshot(db);
      const book = before.books.find((row) => row.name === sample.OLD_BOOK);
      const word = before.words.find(
        (row) => row.word === sample.OLD_WORD && row.note === sample.OLD_NOTE,
      );
      assert(
        book &&
          word &&
          before.word_books.some((row) => row.word_id === word.id && row.book_id === book.id),
      );
      assert(
        before.encounters.some(
          (row) => row.word_id === word.id && row.context === sample.OLD_CONTEXT,
        ),
      );
      assert.equal(JSON.parse(before.settings[0].payload).theme, "dark");
      console.log("已核对公开旧版写入的资料、深色偏好和格式 100");
      const copy = path.join(root, "before-upgrade.sqlite");
      await keepDatabase(db, copy);
      assert.deepEqual(snapshot(copy), before);
      assert.equal(installation.install(next), exe, "新旧 NSIS 必须安装到同一位置");
      assert.notEqual(await hashFile(appFile), oldAsar);
      assert.notEqual(await hashFile(jar), oldJar);
      open("verify", exe);
      assert.deepEqual(snapshot(db), before, "升级必须原样保留词条、笔记、遇见、词本、归属和偏好");
      open("upgrade", exe);
      const after = snapshot(db);
      const newWord = after.words.find((row) => row.word === sample.NEW_WORD);
      assert(
        newWord &&
          after.encounters.some(
            (row) => row.word_id === newWord.id && row.context === sample.NEW_CONTEXT,
          ),
      );
      for (const row of before.encounters)
        assert(after.encounters.some((item) => item.id === row.id && item.context === row.context));
      open("reopen", exe);
      assert.deepEqual(snapshot(db), after, "重开后新旧资料及其身份均须保留");
      console.log(`通过：正式 1.1.0 → ${version}，原位替换、资料读回、追加、重启，SQLite 格式 100`);
    } finally {
      installation.cleanup();
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
if (require.main === module)
  verify().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { keepDatabase };
