import { createDemoState } from "../packages/domain/src/seed.ts";

const { workOrders, assets } = createDemoState();
const repair = workOrders.find(order => order.workOrderNumber === "1842");
const vehicle = assets.find(asset => asset.id === repair.assetId);

console.log(`Fictional work order ${repair.workOrderNumber} · ${vehicle.year} ${vehicle.make} ${vehicle.model}`);
console.log(`Status: ${repair.status}`);
console.log(`Reported problem: ${repair.complaint}`);
console.log("Read-only preview. No changes saved or requests sent.");
