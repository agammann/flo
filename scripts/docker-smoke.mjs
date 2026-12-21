import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

// Run only against a disposable Compose demo, never a live shop.
const base = process.env.FLO_SMOKE_URL ?? "http://127.0.0.1:4200";
let browserHeaders = {};
const request = async (path, body) => {
  const response = await globalThis.fetch(`${base}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...browserHeaders },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: globalThis.AbortSignal.timeout(15000)
  });
  const result = await response.json();
  assert.equal(response.ok, true, JSON.stringify(result));
  assert.equal(result.ok, true, JSON.stringify(result));
  return result;
};
let health;
for (let attempt = 0; attempt < 60; attempt++) {
  try { health = await request("/api/health"); break; }
  catch (error) { if (attempt === 59) throw error; await delay(1000); }
}
assert.equal(health.protocol, "2025-11-25");
assert.equal(health.toolCount, 28);
const session = await globalThis.fetch(`${base}/api/browser-session`);
assert.equal(session.status, 200);
const { csrfToken } = await session.json();
browserHeaders = { Origin: new URL(base).origin, Cookie: session.headers.getSetCookie()[0].split(';')[0], 'X-Flo-CSRF': csrfToken };
await request("/api/reset", {});
const run = command => request("/api/command", { command });
const reject = async (command, reason, tools = []) => {
  const response = await globalThis.fetch(`${base}/api/command`, {
    method: "POST", headers: { "content-type": "application/json", ...browserHeaders }, body: JSON.stringify({ command })
  });
  assert.equal(response.status, 400, command);
  const result = await response.json();
  assert.equal(result.ok, false);
  assert.match(result.voice, reason, command);
  assert.deepEqual(result.invocations.map(call => call.tool), tools, command);
};
const checkApproval = async expected => {
  const result = await run("What is the customer approval status?");
  assert.deepEqual(result.invocations.map(call => call.tool), ["get_job_status"]);
  assert.equal(result.data.approval.status, expected);
  assert.equal(result.data.estimate.approvalStatus, expected);
  assert.match(result.voice, new RegExp(expected));
  return result.data;
};

await run("Open job 1843");
await reject("Open work order 12", /12.*not found/i, ["get_work_order"]);
await reject("Open work order 1842 or 1843", /one work order/i);
assert.equal((await run("Job status")).data.workOrder.workOrderNumber, "1843");
await run("Open work order 1842");
await reject("The alternator failed. Find compatible replacements under $180 or $300", /one price/i);
assert.equal((await run("Job status")).data.workOrder.diagnosis, "");
for (const constraint of ["under $180.001", "under -$180", "under $180 today", "under $180 and over $220"]) {
  await reject("Find compatible replacements " + constraint, /one price/i);
}
const budget = await run("Find compatible replacements under $180 that can arrive tomorrow");
assert.equal(budget.data.recommendation.landedCostCents, 17100);
assert.ok(budget.data.ranked.every(row => row.landedCostCents < 18000));
assert.equal((await run("Best margin?")).data.recommendation.landedCostCents, 17100);
assert.equal((await run("Find compatible replacements under $171.01")).data.recommendation.landedCostCents, 17100);
assert.equal((await run("Find compatible replacements under $171")).data.recommendation, null);
await reject("Add it to the estimate and request approval", /no supplier part/i, ["create_estimate"]);
await request("/api/reset", {});

const commands = [
  ["Open work order 1842", "work-order"],
  ["The alternator failed", "job"],
  ["Find compatible replacements under $300 that can arrive tomorrow", "parts"],
  ["Which gives us the best margin without using the cheapest part?", "parts"],
  ["Add it to the estimate and request approval", "estimate"],
  ["Simulate customer approval", "approval"]
];
for (const [command, view] of commands) {
  if (command === "Simulate customer approval") {
    const pending = await checkApproval("pending");
    for (const phrase of ["The customer did not approve", "Did you simulate customer approval?", "Do not simulate customer approval", "Simulate customer approval?", "Simulate customer approval and confirm"]) {
      await reject(phrase, /no approval was changed/i);
    }
    assert.deepEqual((await checkApproval("pending")).approval, pending.approval);
    await reject("Order the alternator and schedule Bay 2 tomorrow morning", /pending/i, ["get_demo_time_window", "prepare_purchase_and_schedule"]);
    await reject("Confirm", /no prepared transaction/i);
  }
  const result = await run(command);
  assert.equal(result.view, view, command);
  assert.ok(result.invocations.some(call => call.kind === "mcp" && call.ok), command);
  if (command.includes("best margin")) {
    assert.equal(result.data.recommendation.grossPartMarginCents, 10115);
    assert.match(result.voice, /gross part profit in dollars, not margin percentage/);
  }
}
const approved = await checkApproval("approved");
await reject("The customer did not approve", /no approval was changed/i);
assert.deepEqual((await checkApproval("approved")).approval, approved.approval);
await request("/api/new-conversation", {});
const resumed = await request("/api/command", { command: "What happened with the Ford?" });
assert.match(resumed.voice, /approved/i);
for (const bay of ["9", "10", "1 or Bay 2"]) {
  await reject("Order the alternator and schedule the truck in Bay " + bay + " tomorrow morning", /one bay/i);
}
await reject("Order the alternator and schedule Bay 2 tomorrow afternoon", /tomorrow morning/i);
await reject("Order the alternator and schedule Bay 1 tomorrow morning", /occupied/i, ["get_demo_time_window", "prepare_purchase_and_schedule"]);
await reject("Confirm", /no prepared transaction/i);
assert.equal((await checkApproval("approved")).purchaseOrder, null);
const prepared = await request("/api/command", { command: "Order the alternator and schedule Bay 2 tomorrow morning" });
assert.equal(prepared.view, "confirmation");
assert.ok(prepared.data.confirmationToken);
const completed = await request("/api/command", { command: "Confirm" });
assert.equal(completed.view, "schedule");
assert.equal(completed.data.scheduleSlot.bayId, "bay-2");
assert.ok(completed.invocations.some(call => call.tool === "confirm_transaction" && call.ok));
assert.equal((await checkApproval("approved")).workOrder.status, "scheduled");
const ownerStatus = await request("/api/customer/command", { command: "Status of repair 1842", demoConsent: true });
assert.deepEqual(ownerStatus.tools, ["get_my_repair"]);
assert.equal(ownerStatus.data.repairNumber, "1842");
const ownerEstimate = await request("/api/customer/command", { command: "Review estimate 1842", demoConsent: true });
assert.deepEqual(ownerEstimate.tools, ["get_my_estimate"]);
assert.equal(ownerEstimate.data.approvalStatus, "approved");
assert.doesNotMatch(JSON.stringify(ownerEstimate.data), /supplier|markup|margin|shopCost/);
const ownerDenied = await request("/api/customer/command", { command: "Approve repair 1842", demoConsent: true });
assert.deepEqual(ownerDenied.tools, []);
assert.match(ownerDenied.voice, /Nothing has been changed/);
const duplicate = await globalThis.fetch(`${base}/api/command`, {
  method: "POST", headers: { "content-type": "application/json", ...browserHeaders }, body: JSON.stringify({ command: "Confirm" })
});
assert.equal(duplicate.status, 400);
console.log("Demo HTTP smoke passed: real MCP, gross-profit ranking, approval, resumed context, confirmed purchase/schedule, owner-only review, rejected duplicate. Container startup must be verified separately by the runner.");
