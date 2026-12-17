import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// Use the image encoder already installed for Next's image optimization.
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const root = new URL("../public/", import.meta.url);
const destination = new URL("preview-art/", root);
const entries = {};

async function writeArtwork(data, folder, file, variant = "") {
  const stem = file.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const hash = createHash("sha256").update(data).digest("hex").slice(0, 12);
  const name = `${folder}-${stem}${variant}-${hash}.webp`;
  await writeFile(new URL(name, destination), data);
  return `/preview-art/${name}`;
}

await mkdir(destination, { recursive: true });
for (const folder of ["backgrounds", "frames"]) {
  for (const file of (await readdir(new URL(`${folder}/`, root))).sort()) {
    if (!/\.(?:png|jpe?g|webp)$/i.test(file)) continue;
    const original = new URL(`${folder}/${encodeURIComponent(file)}`, root);
    const { size } = await stat(original);
    const source = sharp(fileURLToPath(original));
    const { format, width, height, orientation = 1 } = await source.metadata();
    if (!width || !height) continue;
    const thumbnail = await source.clone().autoOrient().resize({ width: 256, withoutEnlargement: true })
      .webp({ quality: 75, alphaQuality: 100, effort: 5 }).toBuffer();
    const thumbnailData = format === "webp" && orientation === 1 && size < thumbnail.length ? await readFile(original) : thumbnail;
    const entry = { thumbnail: await writeArtwork(thumbnailData, folder, file, "-thumb") };
    entries[`/${folder}/${file}`] = entry;
    if (size < 250_000 || width <= 640 || orientation !== 1) continue;
    const encoding = folder === "frames" ? { lossless: true } : { quality: 94, alphaQuality: 100, smartSubsample: true };
    const { data, info } = await source.resize({ width: 640 }).webp({ ...encoding, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    if (data.length <= size * 0.7) {
      entry.path = await writeArtwork(data, folder, file);
      entry.width = info.width;
      entry.original = { width, height };
    }
  }
}
await writeFile(new URL("../src/components/preview/preview-artwork-manifest.json", import.meta.url),
  `${JSON.stringify(entries, null, 2)}\n`);
console.log(`Generated ${Object.values(entries).filter(({ path }) => path).length} previews and ${Object.keys(entries).length} thumbnails.`);
