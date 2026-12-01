"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createInstallation } = require("./lib/installer.cjs");
const { hashFile } = require("../electron/services/text-dictionary-index.cjs");
const { normalizeLinuxArtifactNames, validateCandidate } = require("./prepare-github-release.cjs");

async function main() {
  assert(["darwin", "linux"].includes(process.platform));
  assert(
    process.env.GITHUB_ACTIONS === "true" && process.env.RUNNER_ENVIRONMENT === "github-hosted",
  );
  const root = path.join(process.env.RUNNER_TEMP, "leximeet-frozen");
  const archive = path.join(root, "candidate.tar.gz");
  const read = (name) => JSON.parse(fs.readFileSync(path.join(root, name), "utf8"));
  const metadata = read("metadata.json");
  assert.equal(metadata.runId, "46694324331");
  assert.equal(metadata.platform, process.platform);
  assert.equal(metadata.arch, process.arch);
  const digest = await hashFile(archive);
  assert.equal(
    fs.readFileSync(path.join(root, "SHA256SUMS"), "utf8").trim(),
    `${digest}  candidate.tar.gz`,
  );
  const tar = (...args) => execFileSync("tar", args, { cwd: root, timeout: 180000 });
  const manifest = JSON.parse(tar("-xzOf", archive, "./BUILD-MANIFEST.json"));
  const tag = "1.2.0";
  validateCandidate({
    tag,
    commit: "7367dec65da0d8c654f86501c88e7f0700b8c575",
    coreCommit: "49fb883c9f09fd75eb3eb5d40f84c2d2277ff5c0",
    metadata,
    manifest: normalizeLinuxArtifactNames(manifest, tag),
    source: read("SOURCE_METADATA.json"),
  });
  const candidates = manifest.artifacts.filter(({ file }) =>
    /^LexiMeet-1\.2\.0-(?:mac-arm64\.dmg|linux-(?:x64|x86_64)\.AppImage)$/.test(file),
  );
  assert.equal(candidates.length, 1, "必须有唯一的本平台安装物");
  const { file, sha256 } = candidates[0];
  tar("-xzf", archive, `./${file}`);
  const installer = path.join(root, file);
  assert.equal(await hashFile(installer), sha256);
  console.log(
    `Desktop ${metadata.commit} / Core ${manifest.sources.core.commit} / 候选运行 ${metadata.runId}`,
  );
  for (const item of manifest.artifacts)
    console.log(`候选文件 ${item.file} SHA-256 ${item.sha256}`);
  // 两个现有用例分别验证应用与安装器替换。使用归档中的原件，测试期间不重建。
  const installation = createInstallation();
  try {
    const executable = installation.install(installer);
    execFileSync(process.execPath, ["scripts/verify-previous-release.cjs"], {
      stdio: "inherit",
      timeout: 420000,
      env: {
        ...process.env,
        LEXIMEET_PACKAGED_EXECUTABLE: executable,
        LEXIMEET_INSTALLER: installer,
      },
    });
    console.log(`通过：正式 1.1.0 → ${tag}，同目录读写并重启，安装物 ${sha256}`);
  } finally {
    installation.cleanup();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
