const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path");
const W = process.env.W,
  session = fs.readFileSync(path.join(W, "current"), "utf8").trim();
const vault = path.join(session, "Field notebook");
async function run(fn) {
  const port = fs
    .readFileSync(session + "/config/obsidian/DevToolsActivePort", "utf8")
    .split("\n")[0];
  const browser = await chromium.connectOverCDP("http://127.0.0.1:" + port);
  try {
    const p = browser
      .contexts()[0]
      .pages()
      .find((p) => p.url().startsWith("app://obsidian.md/"));
    if (!p) throw Error("No demonstration window");
    p.setDefaultTimeout(4500);
    await p.waitForFunction(
      (base) => window.app?.vault?.adapter?.basePath === base,
      vault,
      { timeout: 15000 },
    );
    const client = await p.context().newCDPSession(p);
    const pause = (ms) => p.waitForTimeout(ms);
    const shot = async (name = "preview") => {
      await pause(200);
      await p.screenshot({ path: W + "/" + name + ".png" });
    };
    await fn({ p, W, session, vault, client, pause, shot, browser });
  } finally {
    await browser.close();
  }
}
module.exports = run;
