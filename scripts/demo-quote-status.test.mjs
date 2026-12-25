import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("the offline estimate badge reflects the fictional decision while remaining unsent", () => {
  const html = readFileSync(new URL("../docs/try-it.html", import.meta.url), "utf8");
  const definition = html.match(/function quoteStatus\(discount, decided, approval\) \{[\s\S]*?\n\}/);
  assert.ok(definition, "standalone badge formatter is present");
  const quoteStatus = runInNewContext(definition[0] + "\nquoteStatus");
  assert.equal(quoteStatus(0, false, null), "Sample pending · unsent");
  assert.equal(quoteStatus(1000, true, true), "Sample approved · unsent");
  assert.equal(quoteStatus(1000, true, false), "Sample declined · unsent");
  assert.equal(quoteStatus(null, false, null), "Check discount");
});
