import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const sentinel = process.env.SUPABASE_SECRET_KEY;
if (!sentinel?.startsWith("synthetic-sentinel-")) {
  throw new Error("Use the same synthetic sentinel for build and check");
}
let count = 0;
for (const root of [".next/static", ".next/server/app"]) {
  for (const file of readdirSync(root, { withFileTypes: true, recursive: true })) {
    if (!file.isFile() || (root.endsWith("/app") && !/\.(html|rsc|body)$/.test(file.name))) continue;
    if (readFileSync(join(file.parentPath, file.name)).includes(sentinel)) {
      throw new Error("Synthetic secret found in " + file.name);
    }
    count++;
  }
}
if (!count) throw new Error("No client output found");
console.log("Inspected", count, "files. No synthetic secret found.");
