"use strict";
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { execFileSync } = require("node:child_process");
const { createInstallation } = require("./lib/installer.cjs");
const { hashFile } = require("../electron/services/text-dictionary-index.cjs");

// 正式 1.1.0 的三端发行附件。摘要来自该 Release，升级验收只读下载。
const baseline = {
  darwin: ["mac-arm64.dmg", "4358208b18f4f54b48e95734472b6a141a53e7687eeff2ed9bc4d8cdbf224baa"],
  win32: ["win-x64.exe", "7552ae1b6977b58ecdb971f07939f34cda0698f4e6175be2a35c0628386a5128"],
  linux: ["linux-x64.AppImage", "7f3aab71ff71d13810dc0eb84e471410171bc419f3d9ca3cb66673cc938dbc23"],
};
async function main() {
  const [suffix, digest] = baseline[process.platform];
  const name = `LexiMeet-1.1.0-${suffix}`;
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "leximeet-baseline-"));
  const file = path.join(temp, name);
  const env = { ...process.env, LEXIMEET_PREVIOUS_INSTALLER: file };
  const run = (suite) =>
    execFileSync(process.execPath, ["scripts/test-desktop.cjs", suite], { env, stdio: "inherit" });
  try {
    execFileSync(
      "curl",
      [
        "--fail",
        "--location",
        "--retry",
        "2",
        "--output",
        file,
        `https://github.com/leximeet/leximeet-desktop/releases/download/1.1.0/${name}`,
      ],
      { stdio: "inherit" },
    );
    if ((await hashFile(file)) !== digest) throw new Error("旧安装包与正式发行摘要不符");
    const installation = createInstallation();
    try {
      env.LEXIMEET_UPGRADE_FROM = installation.install(file);
      run("upgrade");
    } finally {
      installation.cleanup();
    }
    run("install-upgrade");
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
