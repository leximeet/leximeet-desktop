"use strict";
const { execFileSync } = require("node:child_process");
const { basename } = require("node:path");

const maxProcesses = 64;
const runtimeName =
  /^(?:javaw?|node|npm|mvn|(?:Electron|LexiMeet)(?: Helper(?: \((?:Renderer|GPU|Plugin|Utility)\))?)?)$/i;
// 进程参数可能携带本机 Core 的短期凭据。只查询名称和调度信息。
const WINDOWS_PROCESS_TREE_SCRIPT =
  "Get-CimInstance -ClassName Win32_Process | Where-Object { $_.Name -in 'java.exe','javaw.exe','node.exe','electron.exe','LexiMeet.exe' } | " +
  `Select-Object -First ${maxProcesses} -Property ProcessId,ParentProcessId,Name | Format-Table -AutoSize | Out-String -Width 100`;

function formatUnixProcesses(output) {
  const rows = ["PID PPID STAT ELAPSED NAME"];
  for (const line of output.split("\n")) {
    const fields = /^\s*(\d+)\s+(\d+)\s+([\w<+>-]+)\s+([\d:-]+)\s+(.+?)\s*$/.exec(line);
    if (!fields) continue;
    const name = basename(fields[5]);
    if (!runtimeName.test(name)) continue;
    rows.push(`${fields[1]} ${fields[2]} ${fields[3]} ${fields[4]} ${name}`);
    if (rows.length > maxProcesses) break;
  }
  return rows.join("\n");
}

function dumpProcessTree(reason = "进程仍在运行", run = execFileSync) {
  console.error(`\n[进程树诊断] ${reason}`);
  try {
    if (process.platform === "win32") {
      const { encodePowerShell } = require("../../electron/services/platform/powershell.cjs");
      const { windowsPowerShellBinary } = require("../../electron/services/platform/identity.cjs");
      run(
        windowsPowerShellBinary(),
        [
          "-NoProfile",
          "-NonInteractive",
          "-EncodedCommand",
          encodePowerShell(
            `$ProgressPreference = 'SilentlyContinue'; ${WINDOWS_PROCESS_TREE_SCRIPT}`,
          ),
        ],
        { stdio: "inherit", windowsHide: true, timeout: 15000 },
      );
      return;
    }
    const rows = run("ps", ["-ax", "-o", "pid=,ppid=,stat=,etime=,comm="], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 2 * 1024 * 1024,
      timeout: 10000,
    });
    console.error(formatUnixProcesses(rows));
  } catch {
    console.error("无法读取进程状态");
  }
}

module.exports = { dumpProcessTree, formatUnixProcesses, WINDOWS_PROCESS_TREE_SCRIPT };
