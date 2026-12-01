"use strict";
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { execFileSync, spawnSync } = require("node:child_process");
const { createInstallation } = require("./lib/installer.cjs");
const { hashFile } = require("../electron/services/text-dictionary-index.cjs");

// 正式 1.1.0 的三端发行附件。摘要来自该 Release，升级验收只读下载。
const baseline = {
  darwin: ["mac-arm64.dmg", "4358208b18f4f54b48e95734472b6a141a53e7687eeff2ed9bc4d8cdbf224baa"],
  win32: ["win-x64.exe", "7552ae1b6977b58ecdb971f07939f34cda0698f4e6175be2a35c0628386a5128"],
  linux: ["linux-x64.AppImage", "7f3aab71ff71d13810dc0eb84e471410171bc419f3d9ca3cb66673cc938dbc23"],
};
async function downloadPreviousRelease(directory) {
  const [suffix, digest] = baseline[process.platform];
  const name = `LexiMeet-1.1.0-${suffix}`;
  const file = path.join(directory, name);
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
    { stdio: "inherit", timeout: 180000 },
  );
  if ((await hashFile(file)) !== digest) throw new Error("旧安装包与正式发行摘要不符");
  return file;
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "leximeet-baseline-"));
  try {
    const file = await downloadPreviousRelease(temp);
    const env = { ...process.env, LEXIMEET_PREVIOUS_INSTALLER: file };
    const run = (suite) =>
      execFileSync(process.execPath, ["scripts/test-desktop.cjs", suite], {
        env,
        stdio: "inherit",
      });
    const failed = [];
    const installation = createInstallation();
    try {
      env.LEXIMEET_UPGRADE_FROM = installation.install(file);
      try {
        run("upgrade");
      } catch (error) {
        if (process.platform !== "win32") throw error;
        failed.push("upgrade");
      }
    } finally {
      installation.cleanup();
    }
    try {
      run("install-upgrade");
    } catch (error) {
      if (process.platform !== "win32") throw error;
      failed.push("install-upgrade");
    }
    if (failed.length) {
      // 两套升级断言独立执行；同一 runner 再从默认位置普通启动同一个旧安装包作对照。
      // 只输出结果及固定错误类别，不转发 MCP 描述符、路径或原始 stderr。
      const control = spawnSync(process.execPath, ["scripts/install-smoke.cjs"], {
        env: { ...env, LEXIMEET_INSTALLER: file, LEXIMEET_INSTALL_KIND: "nsis" },
        encoding: "utf8",
        timeout: 300000,
        maxBuffer: 1024 * 1024,
      });
      console.log(
        "[Windows 1.1.0 native control]",
        JSON.stringify({
          exitCode: control.status,
          timeout: control.error?.code === "ETIMEDOUT",
          coreQueryPassed: control.status === 0 && /"ok": true/.test(control.stdout || ""),
          pipeAclError: /NAMED_PIPE_ACL_FAILED/.test(control.stderr || ""),
          descriptorTimeout: /Core \/ MCP 描述符 超时/.test(control.stderr || ""),
        }),
      );
      throw new Error("Windows 升级验收失败：" + failed.join(", "));
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
module.exports = { downloadPreviousRelease };
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
