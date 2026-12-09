import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const expectedSources = [
  { file: "graphics/01-reddit-cover.png", widths: [400, 800] },
  { file: "graphics/01-reddit-infographic.png", widths: [400, 800, 1400] },
  { file: "graphics/02-xueqiu-cover.png", widths: [400, 800] },
  { file: "graphics/02-xueqiu-infographic.png", widths: [400, 800, 1400] },
  { file: "graphics/03-x-cover.png", widths: [400, 800] },
  { file: "graphics/03-x-infographic.png", widths: [400, 800, 1400] },
  { file: "graphics-aigym-style/01-reddit-cover.png", widths: [400, 800] },
  { file: "graphics-aigym-style/01-reddit-infographic.png", widths: [400, 800, 1400] },
  { file: "graphics-aigym-style/02-xueqiu-cover.png", widths: [400, 800] },
  { file: "graphics-aigym-style/02-xueqiu-infographic.png", widths: [400, 800, 1400] },
  { file: "graphics-aigym-style/03-x-cover.png", widths: [400, 800] },
  { file: "graphics-aigym-style/03-x-infographic.png", widths: [400, 800, 1400] },
];

const formats = ["avif", "webp", "jpg"];

// 1. Verify all generated responsive variants exist and are <= 1400px wide.
let checkedVariants = 0;
for (const { file, widths } of expectedSources) {
  const sourceAbs = path.join(__dirname, file);
  assert.ok(fs.existsSync(sourceAbs), `Master PNG missing: ${file}`);

  const parsed = path.posix.parse(file);
  for (const width of widths) {
    for (const ext of formats) {
      const rel = path.posix.join("graphics-optimized", parsed.dir, `${parsed.name}-${width}w.${ext}`);
      const abs = path.join(__dirname, rel);
      assert.ok(fs.existsSync(abs), `Generated variant missing: ${rel}`);

      const meta = await sharp(abs).metadata();
      assert.equal(meta.width, width, `Expected ${rel} width ${width}, got ${meta.width}`);
      assert.ok(meta.width <= 1400, `Variant exceeds 1400px max width: ${rel} (${meta.width}px)`);
      assert.ok(meta.height > 0, `Variant height invalid: ${rel}`);
      checkedVariants += 1;
    }
  }
}

// 2. Verify index.html does not reference raw master PNGs in rendered markup or JSON payloads.
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
assert.ok(
  !/(?:graphics|graphics-aigym-style)\/[^"'\s]+\.png/.test(html),
  "index.html must not reference raw master PNG files from graphics/ or graphics-aigym-style/",
);

// 3. Verify all 3 static hero <picture> elements exist with avif/webp sources and width/height.
const heroPictures = html.match(/<figure class="cover-card [^"]+"><picture>[\s\S]*?<\/picture><\/figure>/g) || [];
assert.equal(heroPictures.length, 3, `Expected 3 hero <picture> elements, found ${heroPictures.length}`);
for (const block of heroPictures) {
  assert.ok(block.includes('type="image/avif"'), "Hero <picture> missing AVIF <source>");
  assert.ok(block.includes('type="image/webp"'), "Hero <picture> missing WebP <source>");
  assert.ok(/width="\d+"/.test(block) && /height="\d+"/.test(block), "Hero <img> missing explicit width/height");
}

// 4. Verify embedded JSON payloads only reference existing relative graphics-optimized/ files.
function extractJsonScript(id) {
  const match = html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)<\\/script>`));
  assert.ok(match, `Missing embedded JSON script #${id}`);
  return JSON.parse(match[1]);
}

function assertAsset(asset, label) {
  assert.ok(asset && typeof asset === "object", `${label} must be an optimized asset object`);
  assert.ok(asset.width > 0 && asset.width <= 1400, `${label} width out of bounds: ${asset.width}`);
  assert.ok(asset.height > 0, `${label} height invalid: ${asset.height}`);
  assert.ok(asset.src.startsWith("graphics-optimized/"), `${label} src must be relative under graphics-optimized/: ${asset.src}`);
  assert.ok(fs.existsSync(path.join(__dirname, asset.src)), `${label} fallback file missing: ${asset.src}`);

  for (const field of ["avifSrcset", "webpSrcset", "fallbackSrcset"]) {
    assert.ok(typeof asset[field] === "string" && asset[field].length > 0, `${label} missing ${field}`);
    for (const candidate of asset[field].split(",")) {
      const [relPath, descriptor] = candidate.trim().split(/\s+/);
      assert.ok(relPath.startsWith("graphics-optimized/"), `${label} ${field} must be relative under graphics-optimized/: ${relPath}`);
      assert.ok(fs.existsSync(path.join(__dirname, relPath)), `${label} ${field} file missing: ${relPath}`);
      const w = Number.parseInt(descriptor, 10);
      assert.ok(w > 0 && w <= 1400, `${label} ${field} descriptor exceeds 1400w: ${descriptor}`);
    }
  }
}

const articleData = extractJsonScript("article-data");
assert.equal(articleData.length, 3, "Expected 3 articles in #article-data");
for (const article of articleData) {
  assertAsset(article.cover, `article ${article.id} cover`);
  assertAsset(article.infographic, `article ${article.id} infographic`);
}

const retroData = extractJsonScript("retro-comic-data");
assert.equal(retroData.length, 6, "Expected 6 retro comic references in #retro-comic-data");
for (const item of retroData) {
  assertAsset(item.image, `retro ${item.id}`);
}

console.log(`Build verification passed: ${checkedVariants} variants verified across 12 master images.`);
