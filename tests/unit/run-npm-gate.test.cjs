"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_BUDGET_MS } = require("../../scripts/lib/run-npm-gate.cjs");
const {
  dumpProcessTree,
  formatUnixProcesses,
  WINDOWS_PROCESS_TREE_SCRIPT,
} = require("../../scripts/lib/dump-process-tree.cjs");

test("门禁脚本都有单步超时，避免静默挂死", () => {
  for (const script of [
    "test:unit",
    "test:core",
    "test:integration",
    "test:lmcp:transport",
    "test:mcp",
    "test:desktop",
  ]) {
    assert.ok(DEFAULT_BUDGET_MS[script] > 0, script);
  }
  assert.ok(DEFAULT_BUDGET_MS["test:integration"] <= 180000);
  assert.equal(DEFAULT_BUDGET_MS["test:lmcp:transport"], 420000);
  const hostedMac =
    process.platform === "darwin" && process.env.RUNNER_ENVIRONMENT === "github-hosted";
  assert.equal(DEFAULT_BUDGET_MS["test:desktop"], (hostedMac ? 22 : 15) * 60000);
});

test("Windows 进程树诊断带 ParentProcessId", () => {
  assert.match(WINDOWS_PROCESS_TREE_SCRIPT, /ParentProcessId/);
  assert.match(WINDOWS_PROCESS_TREE_SCRIPT, /ProcessId/);
  assert.match(WINDOWS_PROCESS_TREE_SCRIPT, /-First 64/);
  assert.doesNotMatch(WINDOWS_PROCESS_TREE_SCRIPT, /CommandLine|ExecutablePath/i);
});

test("Unix 超时日志只列有限个运行时名称，丢弃路径、无关进程和参数", () => {
  const rows = [
    "1 0 S 03:20 /usr/bin/unrelated",
    "2 1 Sl 00:31 /private/test/runtime/java",
    "3 1 S+ 00:07 /private/test/runtime/java --token synthetic-only",
    ...Array.from({ length: 70 }, (_, n) => `${n + 4} 2 S 00:01 /app/Electron Helper (Renderer)`),
  ];
  const result = formatUnixProcesses(rows.join("\n"));
  assert.match(result, /2 1 Sl 00:31 java/);
  assert.doesNotMatch(result, /private|unrelated|synthetic|--token/);
  assert.equal(result.split("\n").length, 65);
});

test("进程树诊断失败时不抛，只写 stderr", () => {
  assert.doesNotThrow(() =>
    dumpProcessTree("单元测试夹具", () => {
      throw new Error("tasklist missing");
    }),
  );
});
