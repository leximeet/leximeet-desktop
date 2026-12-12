const { test, expect } = require("../helpers/electron-fixture.cjs");
test("真实词卡支持键盘排序、预览、重启保留与恢复预设", async ({ desktopFactory }, info) => {
  const profileDir = desktopFactory.newProfile();
  let desktop = await desktopFactory.start({ profileDir });
  let page = desktop.page;
  const settings = () => page.locator('[data-guide="nav-settings"]').click();
  const read = async () => {
    await page.locator('[data-guide="nav-library"]').click();
    await page.getByRole("row").filter({ hasText: "run" }).click();
    const tab = page.getByRole("tab", { name: "释义", exact: true });
    if (await tab.count()) await tab.click();
  };
  await page.getByRole("button", { name: "跳过教学", exact: true }).click();
  await page.evaluate(() =>
    window.leximeet.desktopCommand({
      action: "capture",
      word: "run",
      context: "I usually run beside the river.",
    }),
  );
  await page.reload();
  await read();
  await expect(page.locator(".word-summary")).toHaveText("奔跑；跑步");
  await expect(page.locator(".sense-entry").first()).toContainText("n.");
  await expect(page.locator('[data-field="examples"]')).not.toContainText("beside the river");
  await page.getByRole("button", { name: "展开全部 77 个义项" }).click();
  await expect(page.locator(".sense-entry")).toHaveCount(77);
  await page.getByRole("tab", { name: "释义", exact: true }).press("ArrowRight");
  const contextTab = page.getByRole("tab", { name: /语境/ });
  await expect(contextTab).toBeFocused();
  await expect(contextTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".context-entry")).toBeVisible();
  await expect(page.locator(".context-entry")).toContainText("beside the river");
  await contextTab.press("End");
  await expect(page.getByRole("tabpanel", { name: "记录" })).toBeVisible();
  await page.getByRole("tab", { name: "记录", exact: true }).press("Home");
  await expect(page.getByRole("tab", { name: "释义", exact: true })).toBeFocused();
  await settings();
  await page.getByRole("button", { name: "自定义词卡面板", exact: true }).click();
  await page.getByRole("button", { name: "上移词形变化" }).press("Space");
  const order = async () =>
    page
      .locator(".dictionary-entry [data-field]")
      .evaluateAll((groups) => groups.map((item) => item.dataset.field));
  await expect.poll(order).toEqual(["senses", "forms", "examples"]);
  await page.getByRole("checkbox", { name: "显示音标与发音" }).uncheck();
  await expect(page.locator(".card-preview .phonemes")).toHaveCount(0);
  await page.getByRole("button", { name: "保存词卡排布" }).click();
  await expect(page.locator(".card-layout-editor")).toHaveCount(0);
  await desktop.close();
  desktop = await desktopFactory.start({ profileDir });
  page = desktop.page;
  await read();
  await expect.poll(order).toEqual(["senses", "forms", "examples"]);
  await expect(page.locator(".word-pronunciation")).toHaveCount(0);
  await page.locator(".card-credits summary").click();
  await expect(page.locator(".card-credits")).toContainText("CC BY-SA 4.0");
  await page.locator(".card-credits summary").click();
  for (const level of ["简约", "完整", "适中"]) {
    if (level === "完整")
      await page.getByRole("button", { name: "切换黑暗主题", exact: true }).click();
    await settings();
    await page.locator(".card-level-choice").filter({ hasText: level }).click();
    await expect(page.locator(".card-level-choice.active")).toContainText(level);
    await read();
    await expect(page.locator(".sense-entry")).toHaveCount(level === "简约" ? 1 : 3);
    await expect(page.locator(".word-pronunciation")).toHaveCount(level === "简约" ? 0 : 1);
    await expect(page.locator(".card-credits")).toHaveCount(1);
    await page.screenshot({ path: info.outputPath("desktop-card-" + level + ".png") });
  }
  expect(desktop.pageErrors).toEqual([]);
});
