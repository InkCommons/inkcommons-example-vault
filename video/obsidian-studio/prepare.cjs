const run = require("./connect.cjs");
const assert = require("node:assert/strict");
run(async ({ p, pause, vault }) => {
  await p.waitForFunction(
    () => window.app?.vault?.getName() === "Field notebook",
  );
  assert.equal(await p.evaluate(() => app.vault.adapter.basePath), vault);
  await p.evaluate(() => window.resizeTo(1600, 800));
  const trust = p.getByText("Trust author and enable plugins", { exact: true });
  await trust.waitFor();
  await trust.click();
  await p.waitForFunction(() => app.plugins.plugins.inkcommons);
  await p.evaluate(() => {
    app.workspace.rightSplit.collapse();
  });
  await pause(450);
  assert.deepEqual(
    await p.evaluate(() => [innerWidth, innerHeight]),
    [1600, 800],
  );
});
