"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const {
  MANIFEST_SHA,
  INDEX_VERSION,
  RELEASE_URL,
  digest,
  hashFile,
  manifest,
  assetsFor,
  buildIndex,
} = require("../electron/services/text-dictionary-index.cjs");
const root = path.resolve(__dirname, "..");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function downloadOnce(url, destination) {
  const temporary = `${destination}.download`;
  try {
    // 只走当前 HTTPS；失败由外层重试，不回退本机代理端口。
    const status = await new Promise((resolve, reject) => {
      const child = spawn(
        "curl",
        ["-fL", "--connect-timeout", "10", "--max-time", "240", url, "-o", temporary],
        { stdio: "inherit" },
      );
      child.once("error", reject);
      child.once("exit", resolve);
    });
    if (status !== 0) throw new Error("词典下载失败，请检查网络");
    fs.renameSync(temporary, destination);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

async function download(url, destination, { attempts = 3 } = {}) {
  if (!url.startsWith("https://")) throw new Error("词典下载只接受 HTTPS");
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await downloadOnce(url, destination);
      return;
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        console.warn(`词典下载第 ${attempt} 次失败，准备重试：${error.message}`);
        await sleep(1500 * attempt);
      }
    }
  }
  throw lastError;
}
async function prepareSource(edition = "core-text") {
  const local =
    process.env.LEXIMEET_DICTIONARY_SOURCE ||
    path.resolve(root, "../leximeet-dictionary/dist/v0.0.5");
  const bundled = path.join(root, "resources/dictionary");
  const sources = [local, bundled];
  for (const candidate of sources) {
    if (!fs.existsSync(path.join(candidate, "release.json"))) continue;
    // 上一版随包资源可与其他候选并存，只复用本版清单。
    if (digest(fs.readFileSync(path.join(candidate, "release.json"))) !== MANIFEST_SHA) continue;
    const release = manifest(candidate);
    let complete = true;
    for (const name of assetsFor(release, edition)) {
      const file = path.join(candidate, name),
        asset = release.assets[name];
      if (
        !fs.existsSync(file) ||
        fs.statSync(file).size !== asset.bytes ||
        (await hashFile(file)) !== asset.sha256
      ) {
        complete = false;
        break;
      }
    }
    if (complete) return candidate;
  }
  const source = path.join(root, ".runtime/dictionary-source/v0.0.5");
  fs.mkdirSync(source, { recursive: true });
  const releaseFile = path.join(source, "release.json");
  if (!fs.existsSync(releaseFile) || digest(fs.readFileSync(releaseFile)) !== MANIFEST_SHA) {
    const existing = sources
      .map((item) => path.join(item, "release.json"))
      .find((file) => fs.existsSync(file) && digest(fs.readFileSync(file)) === MANIFEST_SHA);
    if (existing) fs.copyFileSync(existing, releaseFile);
    else await download(`${RELEASE_URL}release.json`, releaseFile);
  }
  const release = manifest(source);
  for (const name of assetsFor(release, edition)) {
    const file = path.join(source, name),
      asset = release.assets[name];
    if (
      fs.existsSync(file) &&
      fs.statSync(file).size === asset.bytes &&
      (await hashFile(file)) === asset.sha256
    )
      continue;
    let copied = false;
    for (const candidate of sources) {
      const existing = path.join(candidate, name);
      if (
        fs.existsSync(existing) &&
        fs.statSync(existing).size === asset.bytes &&
        (await hashFile(existing)) === asset.sha256
      ) {
        fs.copyFileSync(existing, file);
        copied = true;
        break;
      }
    }
    if (!copied) {
      console.log(`准备词典资源：${name}`);
      await download(`${RELEASE_URL}${name}`, file);
    }
    if (fs.statSync(file).size !== asset.bytes || (await hashFile(file)) !== asset.sha256)
      throw new Error(`词典资源校验失败：${name}`);
  }
  return source;
}
async function prepare({ edition = "core-text" } = {}) {
  const destination = path.join(root, "resources/dictionary");
  fs.mkdirSync(destination, { recursive: true });
  const source = await prepareSource(edition);
  const index = path.join(destination, `${edition}.sqlite`),
    infoFile = `${index}.json`;
  // 即使索引可复用，也要补齐中断构建遗失的清单、来源锁和离线资源。
  const release = manifest(source);
  for (const name of ["release.json", ...assetsFor(release, "core-text")]) {
    const from = path.join(source, name),
      to = path.join(destination, name);
    if (
      path.resolve(from) !== path.resolve(to) &&
      (!fs.existsSync(to) ||
        (await hashFile(to)) !== (release.assets[name]?.sha256 ?? MANIFEST_SHA))
    ) {
      fs.copyFileSync(from, to);
    }
  }
  if (fs.existsSync(infoFile) && fs.existsSync(index)) {
    const existing = JSON.parse(fs.readFileSync(infoFile));
    if (
      existing.manifestSha === MANIFEST_SHA &&
      existing.indexVersion === INDEX_VERSION &&
      (await hashFile(index)) === existing.indexSha
    ) {
      console.log(`${edition} 索引已校验，无需重建。`);
      return existing;
    }
  }
  let last = 0;
  const info = await buildIndex({
    source,
    output: index,
    edition,
    onProgress: (progress) => {
      if (progress.entries - last >= 20000) {
        last = progress.entries;
        console.log(`建立词典索引 ${progress.entries} / ${progress.total}`);
      }
    },
  });
  fs.writeFileSync(infoFile, JSON.stringify(info, null, 2) + "\n");
  console.log(`词典已准备：${info.entryCount} 词，索引 ${(info.indexBytes / 1e6).toFixed(1)} MB`);
  return info;
}
if (require.main === module)
  prepare({
    edition: process.argv.includes("--full") ? "full-text" : "core-text",
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { prepare, prepareSource, download };
