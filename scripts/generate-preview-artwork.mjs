import { createHash } from "node:crypto";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

// Use the image encoder already installed for Next's image optimization.
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve("next/package.json"))("sharp");
const root = new URL("../public/", import.meta.url);
const destination = new URL("preview-art/", root);
const entries = {};
await mkdir(destination, { recursive: true });
for (const folder of ["backgrounds", "frames"]) {
  for (const file of (await readdir(new URL(`${folder}/`, root))).sort()) {
    if (!/\.(?:png|jpe?g|webp)$/i.test(file)) continue;
    const original = new URL(`${folder}/${encodeURIComponent(file)}`, root);
    const { size } = await stat(original);
    if (size < 250_000) continue;
    const source = sharp(fileURLToPath(original));
    const { width, height, orientation = 1 } = await source.metadata();
    if (!width || !height || width <= 640 || orientation !== 1) continue;
    const { data, info } = await source.resize({ width: 640 }).webp({ lossless: true, effort: 5 })
      .toBuffer({ resolveWithObject: true });
    if (data.length > size * 0.7) continue;
    const name = `${folder}-${file.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${createHash("sha256").update(data).digest("hex").slice(0, 12)}.webp`;
    await writeFile(new URL(name, destination), data);
    entries[`/${folder}/${file}`] = { path: `/preview-art/${name}`, width: info.width, original: { width, height } };
  }
}
await writeFile(new URL("../src/components/preview/preview-artwork-manifest.json", import.meta.url),
  `${JSON.stringify(entries, null, 2)}\n`);
console.log(`Generated ${Object.keys(entries).length} preview assets.`);
