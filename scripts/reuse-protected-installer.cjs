"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { hashFile } = require("../electron/services/text-dictionary-index.cjs");
const { createInstallation } = require("./lib/installer.cjs");
const { findArtifact } = require("./artifacts.cjs");
const { resolvePackageOutput } = require("./lib/package-output.cjs");

// 此 NSIS 已在实时保护开启时完成安装、启动、Core/MCP 查词与卸载。
// 普通重建产物不能继承这份证据，必须复用原安装器并重新验证其落盘文件与实际行为。
const source = "7367dec65da0d8c654f86501c88e7f0700b8c575";
const core = "49fb883c9f09fd75eb3eb5d40f84c2d2277ff5c0";
const installerSha = "238c150885d9df01ab0c024a2cac984674120f214e7fbcdaea61497e4cc6056b";
const archiveSha = "9baa39a1648d25c01af6e6629930d54518111526c086f6ded03bc5b24039045f";
const installerName = "LexiMeet-1.2.0-win-x64.exe";
const json = (name) => JSON.parse(fs.readFileSync(name, "utf8"));
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

function names(root, directory = "") {
  return fs.readdirSync(path.join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) return names(root, file);
    assert(entry.isFile(), `程序目录含非常规文件：${file}`);
    return [file];
  });
}
async function verifyInstalledFiles(built, installed) {
  const files = names(built).sort();
  const actual = names(installed)
    .filter((f) => f !== "Uninstall LexiMeet.exe")
    .sort();
  assert.deepEqual(actual, files, "原 NSIS 安装后的程序清单须与本次完整重建一致");
  for (const file of files) {
    assert.equal(
      await hashFile(path.join(installed, file)),
      await hashFile(path.join(built, file)),
      `安装后的程序文件不同：${file}`,
    );
  }
  return files.length;
}
async function run() {
  assert(process.platform === "win32" && process.env.RUNNER_ENVIRONMENT === "github-hosted");
  assert.equal(
    process.env.LEXIMEET_BUILD_VERSION || require("../package.json").version,
    "1.2.0",
    "此版本需要自己的实时防护实装证据",
  );
  const changed = git("diff", "--name-only", "-z", source, "HEAD").split("\0").filter(Boolean);
  const verificationScript =
    /^scripts\/(?:reuse-protected-installer\.cjs|test-windows-installed-upgrade\.cjs|windows-upgrade-ui\.ps1|verify-defender\.ps1|verify-previous-release\.cjs)$/;
  for (const file of changed)
    assert(
      /^(?:\.github\/|docs\/|tests\/|CHANGELOG\.md$|git-commit-message\.txt$)/.test(file) ||
        verificationScript.test(file),
      `产品或打包输入已变更，不能复用原 NSIS：${file}`,
    );
  assert.equal(git("rev-parse", "HEAD:core-java"), core);
  const input = path.join(process.env.RUNNER_TEMP, "leximeet-protected-installer");
  const meta = json(path.join(input, "metadata.json")),
    job = json(path.join(input, "protected-job.json"));
  assert(
    meta.commit === source &&
      meta.runId === "46694324331" &&
      meta.version === "1.2.0" &&
      meta.platform === "win32" &&
      meta.arch === "x64",
  );
  assert(
    job.id === 142897088039 &&
      job.run_id === 46694324331 &&
      job.head_sha === source &&
      job.conclusion === "success",
  );
  for (const step of [
    "核对 Windows 安装期间 Defender 实时保护",
    "验证 Windows NSIS 的正常安装、启动、查词和卸载",
  ]) {
    assert(
      job.steps.some((s) => s.name === step && s.conclusion === "success"),
      "原安装物缺少开启实时保护的实装证据",
    );
  }
  const archive = path.join(input, "candidate.tar.gz");
  assert.equal(await hashFile(archive), archiveSha);
  execFileSync("tar.exe", ["-xzf", archive, `./${installerName}`], { cwd: input, timeout: 180000 });
  const original = path.join(input, installerName);
  assert.equal(await hashFile(original), installerSha);
  const directory = resolvePackageOutput(process.cwd());
  const target = findArtifact("installer", directory, "exe");
  assert.equal(path.basename(target), installerName);
  const manifestPath = path.join(directory, "BUILD-MANIFEST.json"),
    manifest = json(manifestPath);
  assert.equal(manifest.sources.desktop.commit, git("rev-parse", "HEAD"));
  const result = manifest.artifacts.find((item) => item.file === installerName);
  assert(result && (await hashFile(target)) === result.sha256, "本轮重建安装器与构建清单不符");
  const installation = createInstallation();
  let verifiedFiles;
  try {
    const installed = path.dirname(installation.install(original));
    verifiedFiles = await verifyInstalledFiles(
      path.dirname(findArtifact("executable", directory)),
      installed,
    );
  } finally {
    installation.cleanup();
  }
  fs.copyFileSync(original, target);
  assert.equal(await hashFile(target), installerSha);
  Object.assign(result, {
    sha256: installerSha,
    bytes: fs.statSync(target).size,
    builtFrom: source,
  });
  manifest.windowsInstallerEvidence = {
    candidateRunId: meta.runId,
    protectedInstallJob: job.html_url,
    installerSha256: installerSha,
    matchedProgramFiles: verifiedFiles,
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log(
    `已核对 ${verifiedFiles} 个落盘程序文件，接下来重新实装并升级原 NSIS ${installerSha}`,
  );
}
if (require.main === module)
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { verifyInstalledFiles };
