"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { assetsFor, manifest } = require("../../electron/services/text-dictionary-index.cjs");

// 测试只能使用已准备的固定公共资源；不会在 Electron 用例内临时请求外网。
function dictionarySource() {
  const root = path.resolve(__dirname, "../..");
  const candidates = [
    process.env.LEXIMEET_DICTIONARY_TEST_SOURCE,
    process.env.LEXIMEET_DICTIONARY_SOURCE,
    path.resolve(root, "../leximeet-dictionary/dist/v0.0.5"),
    path.join(root, ".runtime/dictionary-source/v0.0.5"),
  ];
  const selected = candidates.filter(Boolean).find((directory) => {
    try {
      // 只选当前已锁定的发行清单和完整 Full 分片，避免复用旧版或只有 Core 的目录。
      return assetsFor(manifest(directory), "full-text").every((asset) =>
        fs.existsSync(path.join(directory, asset)),
      );
    } catch {
      return false;
    }
  });
  if (!selected)
    throw new Error(
      "缺少 Full 测试物料，请先运行 bash scripts/test-desktop.sh --verify 准备固定资源",
    );
  return selected;
}
module.exports = { dictionarySource };
