import { createDemoState } from "../packages/domain/src/seed.ts";

const { workOrders, assets } = createDemoState();
const repair = workOrders.find(order => order.workOrderNumber === "1842");
const vehicle = assets.find(asset => asset.id === repair.assetId);

console.log(`Fictional work order ${repair.workOrderNumber} · ${vehicle.year} ${vehicle.make} ${vehicle.model}`);
console.log(`Status: ${repair.status}`);
console.log(`Reported problem: ${repair.complaint}`);
console.log("Read-only preview. No changes saved or requests sent.");
console.log('Next, once the local shop is running, open http://127.0.0.1:4200/shop and click "Open demo job".');
console.log(`Look for WO ${repair.workOrderNumber} and a ${repair.status.toUpperCase()} badge in the Work order panel.`);
