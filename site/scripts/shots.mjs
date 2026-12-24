// The pictures of the site: every model in examples/ becomes a page with the plugin's own assembler, and the page is
// photographed in Chromium, light and dark. Run it after a change to an example or a release that changes the pages:
//   node scripts/shots.mjs [name…]      needs python3, the network (layout library) and Playwright's Chromium
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";
import { DETAILS, POSES } from "./details.mjs";

const SITE = dirname(dirname(fileURLToPath(import.meta.url)));
const EXAMPLES = join(SITE, "examples");
const SHOTS = join(SITE, "src/assets/shots");
const ASSEMBLER = join(SITE, "../plugins/artifacts/shared/scripts/artifact_page.py");
const VIEW = { width: 1200, height: 750 };
const AT_ONCE = 4;

const only = process.argv.slice(2);
const models = readdirSync(EXAMPLES, { recursive: true }).filter((file) => file.endsWith(".json") && (only.length === 0 || only.some((name) => file.includes(name))));

/** en/shop.risks.json → en/shop-risks */
const nameOf = (model) => join(dirname(model), basename(model, ".json").replaceAll(".", "-"));

async function save(buffer, file) {
  mkdirSync(dirname(file), { recursive: true });
  await sharp(buffer).webp({ quality: 88, smartSubsample: true }).toFile(file);
}

async function shoot(browser, model, folder) {
  const name = nameOf(model);
  const html = join(folder, `${name}.html`);
  mkdirSync(dirname(html), { recursive: true });
  execFileSync("python3", [ASSEMBLER, join(EXAMPLES, model), "--theme", "default", "--out", html], { stdio: ["ignore", "ignore", "inherit"] });
  for (const mode of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 2, colorScheme: mode });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(pathToFileURL(html).href, { waitUntil: "networkidle" });
    await page.waitForTimeout(900);
    const notices = await page.locator(".notice").allTextContents();
    if (errors.length > 0 || notices.length > 0) throw new Error(`${model}: ${[...errors, ...notices].join("; ")}`);
    const { zoom = 0, closePanel = false } = POSES[basename(name)] ?? {};
    for (let i = 0; i < zoom; i++) await page.getByRole("button", { name: "+", exact: true }).or(page.getByRole("button", { name: /zoom in/i })).first().click();
    if (closePanel) await page.getByRole("button", { name: /^(×|close.*|chiudi.*)$/i }).first().click();
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.activeElement?.blur());
    await page.waitForTimeout(500);
    await save(await page.screenshot(), join(SHOTS, `${name}-${mode}.webp`));
    const clip = DETAILS[basename(name)];
    if (clip) await save(await page.screenshot({ clip }), join(SHOTS, `${name}-detail-${mode}.webp`));
    await page.close();
  }
  console.log(relative(SITE, join(SHOTS, name)));
}

const folder = mkdtempSync(join(tmpdir(), "shots-"));
const browser = await chromium.launch();
try {
  const queue = [...models];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let model = queue.shift(); model; model = queue.shift()) await shoot(browser, model, folder);
  }));
} finally {
  await browser.close();
  rmSync(folder, { recursive: true, force: true });
}
