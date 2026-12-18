// Run after snapshots.mjs --out so the original SVGs survive a browser failure.
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { sha256, SNAPSHOT_FILE } from "./snapshots.mjs";

const dir = process.argv[2] ?? "snapshots";
const expected = JSON.parse(await readFile(SNAPSHOT_FILE, "utf8"));
const changed = [];
for (const file of await readdir(dir)) {
  if (!file.endsWith(".svg")) continue;
  const name = file.slice(0, -4);
  const svg = await readFile(join(dir, file), "utf8");
  if (sha256(svg) !== expected[name]) changed.push({ name, svg });
}

if (changed.length) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const page = await browser.newPage({ reducedMotion: "reduce", javaScriptEnabled: false, offline: true });
    for (const { name, svg } of changed) {
      const src = Buffer.from(svg).toString("base64");
      await page.goto(`data:image/svg+xml;base64,${src}`);
      await page.locator("svg").screenshot({ path: join(dir, `${name}.png`), animations: "disabled" });
      console.log(`Rendered ${name}.png`);
    }
  } finally {
    await browser.close();
  }
}
