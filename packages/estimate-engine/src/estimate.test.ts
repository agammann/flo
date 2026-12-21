import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createDemoState } from "@flo/domain";
import { applyMarkup, calculateEstimate } from "./index.js";

describe("estimate engine", () => {
  it("calculates the seeded $219 part with an exact 35 percent markup", () => {
    assert.equal(applyMarkup(21900, 3500), 29565);
  });

  it("uses discounted pre-tax revenue for the gross margin on work order 1842", () => {
    const state = createDemoState();
    const part = state.parts.find((item) => item.id === "part-alt-oem-289")!;
    const offer = state.supplierParts.find((item) => item.partId === part.id && item.supplierId === "supplier-c")!;
    const input = { id: "estimate-test", workOrderId: "wo-1842", part, offer };
    const original = calculateEstimate(input);
    assert.equal(original.totalCents, 56133);
    assert.equal(original.grossMarginCents, 23915);

    const discounted = calculateEstimate({ ...input, discountCents: 1000 });
    assert.equal(discounted.totalCents, 55050);
    assert.equal(discounted.grossMarginCents, 22915);

    const free = calculateEstimate({ ...input, discountCents: original.subtotalCents + 1 });
    assert.equal(free.discountCents, original.subtotalCents);
    assert.equal(free.grossMarginCents, -free.shopCostCents);
  });

  it("rejects invalid part quantities, labor hours and discounts", () => {
    const state = createDemoState();
    const offer = state.supplierParts[0]!;
    const part = state.parts.find((item) => item.id === offer.partId)!;
    const input = { id: "estimate-test", workOrderId: "wo-1842", part, offer };
    for (const invalid of [
      { quantity: 0 }, { quantity: 1.5 }, { laborHours: -1 },
      { discountCents: -100 }, { discountCents: 0.5 }
    ]) {
      assert.throws(() => calculateEstimate({ ...input, ...invalid }));
    }
    assert.equal(calculateEstimate({ ...input, laborHours: 0 }).laborItems[0]?.totalCents, 0);
  });

  it("calculates money entirely in integer cents", () => {
    const state = createDemoState(new Date("2026-09-03T12:00:00.000Z"));
    const part = state.parts.find((item) => item.id === "part-alt-premium-219")!;
    const offer = state.supplierParts.find((item) => item.supplierId === "supplier-b")!;
    const estimate = calculateEstimate({ id: "estimate-test", workOrderId: "wo-1842", part, offer, now: new Date("2026-09-03T12:00:00.000Z") });
    assert.equal(estimate.partItems[0]?.unitCustomerPriceCents, 29565);
    assert.equal(estimate.laborItems[0]?.totalCents, 12600);
    assert.equal(estimate.subtotalCents, 43365);
    assert.equal(estimate.taxCents, 2538);
    assert.equal(estimate.totalCents, 45903);
    assert.equal(Number.isInteger(estimate.totalCents), true);
  });
});
