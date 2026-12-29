import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, renameSync } from "node:fs";
import { createRequire } from "node:module";
import { join, sep } from "node:path";

const require = createRequire(import.meta.url);
execFileSync(process.execPath, [require.resolve("next/dist/bin/next"), "build"], {
  stdio: "inherit",
  env: { ...process.env, PAGES_BASE_PATH: process.env.PAGES_BASE_PATH ?? "/OS-03-P" }
});

// Next 16.2 on Windows leaves nested RSC segments in __next.<route> directories.
// Static prefetch requests use dots between segments, as on the Linux runner.
if (process.platform === "win32") {
  for (const file of readdirSync("out", { recursive: true })) {
    const parts = file.split(sep);
    const start = parts.findIndex(part => part.startsWith("__next."));
    if (start < 0 || start === parts.length - 1 || !file.endsWith(".txt")) continue;
    const target = join("out", ...parts.slice(0, start), parts.slice(start).join("."));
    if (existsSync(target)) throw new Error("Duplicate static route segment " + target);
    renameSync(join("out", file), target);
  }
}
