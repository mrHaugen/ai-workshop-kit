// Exits with one line when app/ has no dependencies installed yet, so `pnpm
// start`, `tunnel`, `dev` and `check` stop before they start anything (the
// database included) instead of failing on a missing module. Used by the
// root package.json and tools/watcher.sh.

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = join(dirname(fileURLToPath(import.meta.url)), "..", "app");

// vite is what failed when nothing was installed; a stopped install may leave
// node_modules without it.
if (!existsSync(join(app, "node_modules", "vite", "bin", "vite.js"))) {
  console.error(
    "Avhengighetene er ikke installert. Kjør: node tools/setup.mjs <navn>",
  );
  process.exit(1);
}
