import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/db";
import { checklist, user, workOrder } from "@/db/schema";
import { buildServiceHistory, type EquipmentHistoryRow } from "@/lib/equipment-reports";
import { parseWorkOrderFormDateTime } from "@/lib/work-order-date";

/** Every work order + checklist across all locations (owner only — caller must enforce). */
export async function loadAllServiceHistory(): Promise<EquipmentHistoryRow[]> {
  const woCustomer = alias(user, "auditWoCustomer");
  const clCustomer = alias(user, "auditClCustomer");

  const [workOrders, checklists] = await Promise.all([
    db
      .select({
        id: workOrder.id,
        type: workOrder.type,
        formData: workOrder.formData,
        customerId: workOrder.customerId,
        customerName: woCustomer.name,
        createdAt: workOrder.createdAt,
      })
      .from(workOrder)
      .innerJoin(woCustomer, eq(workOrder.customerId, woCustomer.id))
      .orderBy(desc(workOrder.createdAt)),
    db
      .select({
        id: checklist.id,
        type: checklist.type,
        formData: checklist.formData,
        customerId: checklist.customerId,
        customerName: clCustomer.name,
        createdAt: checklist.createdAt,
      })
      .from(checklist)
      .innerJoin(clCustomer, eq(checklist.customerId, clCustomer.id))
      .orderBy(desc(checklist.createdAt)),
  ]);

  return buildServiceHistory(
    workOrders.map((o) => ({
      ...o,
      customerName: o.customerName ?? "—",
      workDateIso: parseWorkOrderFormDateTime(o.formData).dateIso,
    })),
    checklists.map((c) => ({ ...c, customerName: c.customerName ?? "—" }))
  );
}
