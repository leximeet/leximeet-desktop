"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const { hashFile } = require("../electron/services/text-dictionary-index.cjs");
const { createInstallation } = require("./lib/installer.cjs");

const oldName = "LexiMeet-1.1.0-win-x64.exe";
const newName = "LexiMeet-1.2.0-win-x64.exe";
const book = "Windows upgrade sample";
const note = "A note from the previous installation.";
const words = [
  ["preserve", "We preserve a record from the public Windows installer."],
  ["continue", "We continue writing after replacing the Windows installer."],
];

async function checkedFile(directory, file, sums) {
  const digest = await hashFile(path.join(directory, file));
  const lines = fs.readFileSync(path.join(directory, sums), "utf8").trim().split(/\r?\n/);
  assert(lines.includes(`${digest}  ${file}`), `候选清单与 ${file} 不符`);
  console.log(`${file} SHA-256 ${digest}`);
}

// 程序正常退出后才以只读模式核对记录身份。所有写入由安装物的可见界面完成。
function readRecords(profile, count) {
  const db = new DatabaseSync(path.join(profile, "core", "leximeet.sqlite"), { readOnly: true });
  try {
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 100);
    // 公共词条的 normalized 是 public:entryId。用页面显示的词和完整原句定位资料，再比对持久 ID。
    const query = db.prepare(
      "SELECT w.id AS wordId, e.id AS encounterId FROM words w JOIN encounters e ON e.word_id = w.id WHERE w.word = ? AND e.context = ?",
    );
    const membership = db
      .prepare(
        "SELECT b.id FROM books b JOIN word_books wb ON wb.book_id = b.id JOIN words w ON w.id = wb.word_id WHERE b.name = ? AND w.word = ? AND w.note = ?",
      )
      .all(book, words[0][0], note);
    assert.equal(membership.length, 1, "旧词本、笔记与归类应保留");
    return words.slice(0, count).map((word) => {
      const rows = query.all(...word);
      assert.equal(rows.length, 1, "已保存的合成遇见必须唯一");
      assert(rows[0].wordId && rows[0].encounterId);
      return { ...rows[0], oldBookId: membership[0].id };
    });
  } finally {
    db.close();
  }
}

async function main() {
  const env = process.env;
  assert(process.platform === "win32" && process.arch === "x64");
  assert(env.GITHUB_ACTIONS === "true" && env.RUNNER_ENVIRONMENT === "github-hosted");
  const candidate = path.join(env.RUNNER_TEMP, "leximeet-candidate");
  const metadata = JSON.parse(fs.readFileSync(path.join(candidate, "metadata.json"), "utf8"));
  assert.equal(metadata.version, "1.2.0");
  assert.equal(metadata.platform, "win32");
  assert.equal(metadata.arch, "x64");
  assert.equal(metadata.runId, env.CANDIDATE_RUN);
  assert.equal(metadata.commit, env.CANDIDATE_SHA);
  console.log(`候选 ${metadata.version}，来源 ${metadata.commit}，运行 ${metadata.runId}`);
  await checkedFile(candidate, "candidate.tar.gz", "SHA256SUMS");
  const temp = fs.mkdtempSync(path.join(env.RUNNER_TEMP, "leximeet-windows-upgrade-"));
  const profile = path.join(temp, "profile");
  const run = (cmd, args, options = {}) =>
    execFileSync(cmd, args, { stdio: "inherit", timeout: 180000, ...options });
  try {
    run("tar.exe", [
      "-xzf",
      path.join(candidate, "candidate.tar.gz"),
      "-C",
      temp,
      `./${newName}`,
      "./SHA256SUMS",
    ]);
    await checkedFile(temp, newName, "SHA256SUMS");
    const oldInstaller = path.join(temp, oldName);
    run("curl.exe", [
      "--fail",
      "--location",
      "--retry",
      "2",
      "--silent",
      "--show-error",
      "--output",
      oldInstaller,
      `https://github.com/leximeet/leximeet-desktop/releases/download/1.1.0/${oldName}`,
    ]);
    assert.equal(
      await hashFile(oldInstaller),
      "7552ae1b6977b58ecdb971f07939f34cda0698f4e6175be2a35c0628386a5128",
    );
    const appEnv = { ...env, LEXIMEET_PROFILE: "local", LEXIMEET_DATA_DIR: profile };
    for (const key of Object.keys(appEnv)) {
      if (key.startsWith("LEXIMEET_TEST_") || key === "LEXIMEET_SEED_DEMO") delete appEnv[key];
    }
    const open = (phase, exe) =>
      run(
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
        {
          timeout: 300000,
          env: {
            ...appEnv,
            OLD_BOOK: book,
            OLD_NOTE: note,
            OLD_WORD: words[0][0],
            OLD_CONTEXT: words[0][1],
            NEW_WORD: words[1][0],
            NEW_CONTEXT: words[1][1],
          },
        },
      );
    const installation = createInstallation();
    try {
      assert(!fs.existsSync(profile));
      const oldExe = installation.install(oldInstaller);
      open("old", oldExe);
      const before = readRecords(profile, 1);
      console.log("已核对旧安装物写入的词条、遇见、笔记与词本关系");
      const newExe = installation.install(path.join(temp, newName));
      assert.equal(newExe, oldExe, "新旧版必须安装到同一位置");
      open("upgrade", newExe);
      const after = readRecords(profile, 2);
      assert.deepEqual(after[0], before[0], "旧记录身份必须保留");
      open("reopen", newExe);
      assert.deepEqual(readRecords(profile, 2), after, "再次启动后两条记录及身份必须保留");
      console.log(
        "通过：正式旧包写入、同路径 NSIS 替换、候选界面读回与追加、再次启动保留两条记录。SQLite 格式 100。",
      );
    } finally {
      installation.cleanup();
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 4 });
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
