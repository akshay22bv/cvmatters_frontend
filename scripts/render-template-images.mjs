/**
 * Render every offered resume template to a static image so the gallery and
 * /templates pages can show real <img> files that Google Images can index.
 *
 *   npm run dev            # in another terminal (or set BASE_URL to a deployed site)
 *   npm run template-images
 *
 * Env: BASE_URL (default http://localhost:3000), CHROME_PATH, OUT_DIR, SCALE, FORMAT (webp|png), IDS (comma list of template ids)
 */
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const OUT_DIR = process.env.OUT_DIR || path.join(here, "..", "public", "resume-templates");
const SCALE = Number(process.env.SCALE || 1.6);
const FORMAT = process.env.FORMAT === "png" ? "png" : "webp";
const CHROME_PATH =
  process.env.CHROME_PATH ||
  [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].find((p) => existsSync(p));

/** Templates + keyword slugs come from lib/templateSeo.data.json (filenames matter for Google Images). */
async function templates() {
  const list = JSON.parse(await fs.readFile(path.join(here, "..", "lib", "templateSeo.data.json"), "utf8"));
  if (!process.env.IDS) return list;
  const wanted = new Set(process.env.IDS.split(",").map((s) => s.trim()));
  return list.filter((item) => wanted.has(item.id));
}

const list = await templates();
await fs.mkdir(OUT_DIR, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: SCALE });
  for (const { id, slug } of list) {
    await page.goto(`${BASE_URL}/embed/resume?template=${encodeURIComponent(id)}&mode=image`, {
      waitUntil: "networkidle0",
      timeout: 60_000,
    });
    await page.evaluate(() => document.fonts.ready);
    // mode=image trims the sample until the page is exactly full (components/FitResumeSheet).
    await page.waitForFunction(() => document.documentElement.dataset.fit === "done", { timeout: 120000 });
    // Give the column balancer and pagination a few frames to settle.
    await new Promise((resolve) => setTimeout(resolve, 600));
    await page.waitForSelector(".paper", { timeout: 20_000 });
    // Let photo portraits finish decoding.
    await page.evaluate(() =>
      Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; })))),
    );
    const file = path.join(OUT_DIR, `${slug}.${FORMAT}`);
    await page.screenshot({
      path: file,
      type: FORMAT,
      ...(FORMAT === "webp" ? { quality: 86 } : {}),
      clip: { x: 0, y: 0, width: 794, height: 1123 },
    });
    const { size } = await fs.stat(file);
    console.log(`${id.padEnd(10)} → ${path.relative(process.cwd(), file)} (${Math.round(size / 1024)} KB)`);
  }
  // New version stamp → new image URLs (?v=…), so browsers and CDNs drop the
  // week-long cached copies of the old pictures.
  const version = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);
  await fs.writeFile(path.join(here, "..", "lib", "templateImages.version.json"), `${JSON.stringify({ version }, null, 2)}\n`);
  console.log(`image version → ${version}`);
} finally {
  await browser.close();
}
