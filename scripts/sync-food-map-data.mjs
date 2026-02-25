import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptPath = fileURLToPath(import.meta.url);
const rootDir = resolve(dirname(scriptPath), "..");
const defaultSourcePath = "/Users/robertstephens/code/GitHub/5050/data/food-map-data.json";
const sourcePath = process.env.FOOD_MAP_SOURCE_PATH || defaultSourcePath;
const targetPath = resolve(rootDir, "public/data/food-map-data.json");

async function main() {
  const raw = await readFile(sourcePath, "utf8");
  const payload = JSON.parse(raw);

  if (!payload || typeof payload !== "object" || !Array.isArray(payload.rows)) {
    throw new Error("Source JSON must contain a rows array.");
  }

  await mkdir(dirname(targetPath), { recursive: true });
  await writeFile(targetPath, JSON.stringify(payload, null, 2), "utf8");

  console.log(`Synced ${payload.rows.length} rows`);
  console.log(`Source: ${sourcePath}`);
  console.log(`Target: ${targetPath}`);
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
