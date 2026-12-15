import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("the read-only preview shows the fictional repair summary and local shop instructions", () => {
  const output = execFileSync(process.execPath, [fileURLToPath(new URL("./preview.mjs", import.meta.url))], { encoding: "utf8" });
  assert.deepEqual(output.trim().split(/\r?\n/), [
    "Fictional work order 1842 · 2019 Ford F-150",
    "Status: diagnosis",
    "Reported problem: Battery warning light and intermittent no start",
    "Read-only preview. No changes saved or requests sent.",
    'Next, once the local shop is running, open http://127.0.0.1:4200/shop and click "Open demo job".',
    "Look for WO 1842 and a DIAGNOSIS badge in the Work order panel."
  ]);
});
