const fs = require("node:fs");
const path = require("node:path");

// 文件对话框与替换确认仅在 Main 执行；Renderer 只能请求命名动作。
class PortableBackupService {
  constructor({ core, dialog, profile, env = process.env }) {
    Object.assign(this, { core, dialog, profile, env });
  }

  testPath(variable, { existing }) {
    const chosen = this.env[variable];
    if (!chosen || !path.isAbsolute(chosen)) throw new Error("隔离验收没有提供私有备份文件路径");
    const root = fs.realpathSync(this.profile.root);
    const parent = fs.realpathSync(path.dirname(chosen));
    const relative = path.relative(root, parent);
    if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative))
      throw new Error("隔离验收只能读写当前测试资料目录内的文件");
    if (existing) {
      if (
        !fs.existsSync(chosen) ||
        fs.lstatSync(chosen).isSymbolicLink() ||
        !fs.statSync(chosen).isFile()
      )
        throw new Error("隔离验收备份文件不存在或不是普通文件");
      const source = fs.realpathSync(chosen);
      const sourceRelative = path.relative(root, source);
      if (
        sourceRelative === ".." ||
        sourceRelative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(sourceRelative)
      )
        throw new Error("隔离验收只能读取当前测试资料目录内的文件");
    }
    return chosen;
  }

  async export() {
    const chosen =
      this.profile.name === "test"
        ? this.testPath("LEXIMEET_TEST_BACKUP_EXPORT", { existing: false })
        : (
            await this.dialog.showSaveDialog({
              title: "保存词遇完整备份",
              defaultPath: `leximeet-backup-${new Date().toISOString().slice(0, 10)}.sqlite`,
              filters: [{ name: "词遇 SQLite 备份", extensions: ["sqlite"] }],
            })
          ).filePath;
    if (!chosen) return { ok: true, action: "exportArchive", cancelled: true };
    // 禁止把导出目标设为正在使用的数据库、日志或词典缓存。
    const coreDir = this.profile.coreDir || path.join(this.profile.root, "core");
    const parent = fs.realpathSync(path.dirname(chosen));
    if (fs.existsSync(coreDir)) {
      const relative = path.relative(fs.realpathSync(coreDir), parent);
      if (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
        throw new Error("请在核心资料目录之外保存备份");
    }
    const result = await this.core.exportArchiveTo(chosen);
    return {
      ok: true,
      action: "exportArchive",
      bytes: result.bytes,
      message: "完整备份已保存。文件含个人资料，请妥善保管。",
    };
  }

  async restore() {
    const chosen =
      this.profile.name === "test"
        ? this.testPath("LEXIMEET_TEST_BACKUP_IMPORT", { existing: true })
        : (
            await this.dialog.showOpenDialog({
              title: "选择词遇完整备份",
              properties: ["openFile"],
              filters: [{ name: "词遇 SQLite 备份", extensions: ["sqlite"] }],
            })
          ).filePaths?.[0];
    if (!chosen) return { ok: true, action: "restoreArchive", cancelled: true };
    const preview = await this.core.previewArchive(chosen);
    const confirmed =
      this.profile.name === "test"
        ? this.env.LEXIMEET_TEST_BACKUP_CONFIRM === "1"
        : (
            await this.dialog.showMessageBox({
              type: "warning",
              title: "恢复预览",
              message: "用所选备份替换当前词库、语境与学习记录？",
              detail: [
                path.basename(chosen),
                `${preview.words} 个词条 · ${preview.encounters} 条语境 · ${preview.practiceFacts} 条练习记录`,
                "确认后先在资料目录的 core 文件夹保留当前库，再整体替换。设备隐私授权会关闭，插件须重新配对。",
              ].join("\n"),
              buttons: ["取消", "替换并恢复"],
              defaultId: 0,
              cancelId: 0,
              noLink: true,
            })
          ).response === 1;
    if (!confirmed) return { ok: true, action: "restoreArchive", cancelled: true };
    const counts = await this.core.restoreArchiveFrom(chosen, preview.sha256);
    return {
      ok: true,
      action: "restoreArchive",
      ...counts,
      message: `备份已恢复。原资料副本位于资料目录的 core/${counts.retainedFile}。插件须重新配对。`,
    };
  }
}

module.exports = { PortableBackupService };
