import { formatCalendarIsoDate, parseWorkOrderDateToIso } from "@/lib/work-order-date";
import { parseWorkOrderFormSearchFields } from "@/lib/work-order-search";

export type EquipmentHistoryRow = {
  id: string;
  source: "work_order" | "checklist";
  brand: "cot" | "lift";
  dateIso: string;
  dateLabel: string;
  locationId: string;
  locationName: string;
  serial: string;
  /** Ambulance (cot) or bus (lift) unit identifier. */
  unit: string;
  make: string;
  model: string;
  createdAt: string;
};

export type EquipmentInventoryRow = {
  id: string;
  locationId: string;
  locationName: string;
  serial: string;
  unit: string;
  brand: "cot" | "lift" | "";
  lastServiceIso: string;
  lastServiceLabel: string;
  serviceCount: number;
};

function normalizeKeyPart(value: string): string {
  return value.trim().toLowerCase();
}

export function equipmentDedupeKey(row: {
  locationId: string;
  serial: string;
  unit: string;
}): string {
  return [
    row.locationId,
    normalizeKeyPart(row.serial) || "—",
    normalizeKeyPart(row.unit) || "—",
  ].join("|");
}

export function rowFromWorkOrder(input: {
  id: string;
  type: string;
  formData: string;
  customerId: string;
  customerName: string;
  createdAt: string;
  workDateIso?: string;
}): EquipmentHistoryRow {
  const fields = parseWorkOrderFormSearchFields(input.formData);
  let dateIso = input.workDateIso?.trim() || "";
  if (!dateIso) {
    try {
      const data = JSON.parse(input.formData) as Record<string, unknown>;
      dateIso = parseWorkOrderDateToIso(data.date);
    } catch {
      dateIso = "";
    }
  }
  return {
    id: `wo:${input.id}`,
    source: "work_order",
    brand: input.type === "lift" ? "lift" : "cot",
    dateIso,
    dateLabel: dateIso ? formatCalendarIsoDate(dateIso) : "—",
    locationId: input.customerId,
    locationName: input.customerName?.trim() || "—",
    serial: fields.serial,
    unit: fields.ambulance,
    make: fields.make,
    model: fields.model,
    createdAt: input.createdAt,
  };
}

export function rowFromChecklist(input: {
  id: string;
  type: string;
  formData: string;
  customerId: string;
  customerName: string;
  createdAt: string;
  workDateIso?: string;
}): EquipmentHistoryRow {
  let serial = "";
  let make = "";
  let model = "";
  let dateIso = input.workDateIso?.trim() || "";
  try {
    const data = JSON.parse(input.formData) as Record<string, unknown>;
    serial = typeof data.serialNumber === "string" ? data.serialNumber.trim() : "";
    make = typeof data.productName === "string" ? data.productName.trim() : "";
    model = typeof data.modelNumber === "string" ? data.modelNumber.trim() : "";
    if (!dateIso) dateIso = parseWorkOrderDateToIso(data.dateOfService);
  } catch {
    /* ignore */
  }
  return {
    id: `cl:${input.id}`,
    source: "checklist",
    brand: input.type === "lift" ? "lift" : "cot",
    dateIso,
    dateLabel: dateIso ? formatCalendarIsoDate(dateIso) : "—",
    locationId: input.customerId,
    locationName: input.customerName?.trim() || "—",
    serial,
    unit: "",
    make,
    model,
    createdAt: input.createdAt,
  };
}

function compareHistoryDesc(a: EquipmentHistoryRow, b: EquipmentHistoryRow): number {
  const dateCmp = (b.dateIso || "").localeCompare(a.dateIso || "");
  if (dateCmp !== 0) return dateCmp;
  return (b.createdAt || "").localeCompare(a.createdAt || "");
}

/** Full service history: every work order + checklist event, newest first. */
export function buildServiceHistory(
  workOrders: Parameters<typeof rowFromWorkOrder>[0][],
  checklists: Parameters<typeof rowFromChecklist>[0][]
): EquipmentHistoryRow[] {
  return [
    ...workOrders.map(rowFromWorkOrder),
    ...checklists.map(rowFromChecklist),
  ].sort(compareHistoryDesc);
}

/**
 * Unique equipment roster: collapses duplicate serial/unit at a location.
 * Drops rows with neither serial nor unit. Keeps latest service date.
 */
export function buildEquipmentInventory(history: EquipmentHistoryRow[]): EquipmentInventoryRow[] {
  const map = new Map<string, EquipmentInventoryRow>();

  for (const row of history) {
    if (!row.serial.trim() && !row.unit.trim()) continue;
    const key = equipmentDedupeKey(row);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        id: key,
        locationId: row.locationId,
        locationName: row.locationName,
        serial: row.serial,
        unit: row.unit,
        brand: row.brand,
        lastServiceIso: row.dateIso,
        lastServiceLabel: row.dateLabel,
        serviceCount: 1,
      });
      continue;
    }
    existing.serviceCount += 1;
    if (!existing.serial.trim() && row.serial.trim()) existing.serial = row.serial;
    if (!existing.unit.trim() && row.unit.trim()) existing.unit = row.unit;
    const newer =
      (row.dateIso || "").localeCompare(existing.lastServiceIso || "") > 0 ||
      (!existing.lastServiceIso && !!row.dateIso);
    if (newer) {
      existing.lastServiceIso = row.dateIso;
      existing.lastServiceLabel = row.dateLabel;
      existing.brand = row.brand;
    }
  }

  return [...map.values()].sort((a, b) => {
    const loc = a.locationName.localeCompare(b.locationName);
    if (loc !== 0) return loc;
    const serial = a.serial.localeCompare(b.serial);
    if (serial !== 0) return serial;
    return a.unit.localeCompare(b.unit);
  });
}

export type AgreementUnit = {
  key: string;
  locationName: string;
  serial: string;
  unit: string;
  /** Distinct service dates (YYYY-MM-DD) inside the chosen range, oldest first. */
  serviceDates: string[];
};

export type AgreementModelGroup = {
  make: string;
  model: string;
  units: AgreementUnit[];
};

export type AgreementBrandSection = {
  brand: "cot" | "lift";
  label: string;
  modelGroups: AgreementModelGroup[];
  unitCount: number;
};

/** A record that can't be placed in the main list; shown at the bottom for review. */
export type AgreementIncompleteRecord = {
  key: string;
  brand: "cot" | "lift";
  make: string;
  model: string;
  serial: string;
  unit: string;
  dateIso: string;
  issue: "No date" | "No serial / unit ID";
};

export type AgreementAudit = {
  sections: AgreementBrandSection[];
  incomplete: AgreementIncompleteRecord[];
};

function cmpText(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

/**
 * Equipment seen in [fromIso, toIso] (inclusive, YYYY-MM-DD), grouped for display:
 * brand → make/model → unit (serial).
 */
export function buildAgreementAudit(
  history: EquipmentHistoryRow[],
  fromIso: string,
  toIso: string
): AgreementAudit {
  const incomplete = new Map<string, AgreementIncompleteRecord>();

  type Acc = { brand: "cot" | "lift"; unit: AgreementUnit; make: string; model: string };
  const units = new Map<string, Acc>();

  for (const row of history) {
    const noDate = !row.dateIso;
    const noId = !row.serial.trim() && !row.unit.trim();
    if (!noDate && ((fromIso && row.dateIso < fromIso) || (toIso && row.dateIso > toIso))) {
      continue;
    }
    if (noDate || noId) {
      if (noDate && noId) continue; // nothing identifiable and no date: not useful
      const rec: AgreementIncompleteRecord = {
        key: "",
        brand: row.brand,
        make: row.make.trim(),
        model: row.model.trim(),
        serial: row.serial.trim(),
        unit: row.unit.trim(),
        dateIso: row.dateIso,
        issue: noDate ? "No date" : "No serial / unit ID",
      };
      rec.key = [
        rec.brand,
        normalizeKeyPart(rec.make),
        normalizeKeyPart(rec.model),
        normalizeKeyPart(rec.serial),
        normalizeKeyPart(rec.unit),
        rec.dateIso,
        rec.issue,
      ].join("|");
      incomplete.set(rec.key, rec);
      continue;
    }

    const key = [
      row.brand,
      row.locationId,
      normalizeKeyPart(row.serial) || `unit:${normalizeKeyPart(row.unit)}`,
    ].join("|");
    let acc = units.get(key);
    if (!acc) {
      acc = {
        brand: row.brand,
        make: "",
        model: "",
        unit: {
          key,
          locationName: row.locationName,
          serial: row.serial,
          unit: row.unit,
          serviceDates: [],
        },
      };
      units.set(key, acc);
    }
    if (!acc.make && row.make.trim()) acc.make = row.make.trim();
    if (!acc.model && row.model.trim()) acc.model = row.model.trim();
    if (!acc.unit.serial.trim() && row.serial.trim()) acc.unit.serial = row.serial;
    if (!acc.unit.unit.trim() && row.unit.trim()) acc.unit.unit = row.unit;
    if (!acc.unit.serviceDates.includes(row.dateIso)) acc.unit.serviceDates.push(row.dateIso);
  }

  const sections: AgreementBrandSection[] = [];
  for (const [brand, label] of [
    ["cot", "Cots / stretchers"],
    ["lift", "Lifts"],
  ] as const) {
    const groups = new Map<string, AgreementModelGroup>();
    let unitCount = 0;

    for (const acc of units.values()) {
      if (acc.brand !== brand) continue;
      acc.unit.serviceDates.sort();
      unitCount += 1;
      const gKey = `${normalizeKeyPart(acc.make)}|${normalizeKeyPart(acc.model)}`;
      let group = groups.get(gKey);
      if (!group) {
        group = { make: acc.make, model: acc.model, units: [] };
        groups.set(gKey, group);
      }
      group.units.push(acc.unit);
    }

    const modelGroups = [...groups.values()].sort(
      (a, b) =>
        // Unknown make/model last
        Number(!a.make && !a.model) - Number(!b.make && !b.model) ||
        cmpText(a.make, b.make) ||
        cmpText(a.model, b.model)
    );
    for (const g of modelGroups) {
      g.units.sort((a, b) => cmpText(a.serial, b.serial) || cmpText(a.unit, b.unit));
    }
    sections.push({ brand, label, modelGroups, unitCount });
  }

  const incompleteList = [...incomplete.values()].sort(
    (a, b) =>
      a.issue.localeCompare(b.issue) ||
      a.brand.localeCompare(b.brand) ||
      cmpText(a.make, b.make) ||
      cmpText(a.model, b.model) ||
      cmpText(a.serial, b.serial)
  );

  return { sections, incomplete: incompleteList };
}

export type AgreementLocationAudit = AgreementAudit & {
  locationId: string;
  locationName: string;
  unitCount: number;
};

/** One audit per location (locations with no equipment in range are omitted). */
export function buildAgreementAuditByLocation(
  history: EquipmentHistoryRow[],
  fromIso: string,
  toIso: string
): { locations: AgreementLocationAudit[] } {
  const byLocation = new Map<string, { name: string; rows: EquipmentHistoryRow[] }>();
  for (const row of history) {
    const entry = byLocation.get(row.locationId);
    if (entry) entry.rows.push(row);
    else byLocation.set(row.locationId, { name: row.locationName, rows: [row] });
  }

  const locations: AgreementLocationAudit[] = [];
  for (const [locationId, { name, rows }] of byLocation) {
    const audit = buildAgreementAudit(rows, fromIso, toIso);
    const unitCount = audit.sections.reduce((n, s) => n + s.unitCount, 0);
    if (unitCount === 0 && audit.incomplete.length === 0) continue;
    locations.push({ ...audit, locationId, locationName: name, unitCount });
  }
  locations.sort((a, b) => cmpText(a.locationName, b.locationName));
  return { locations };
}
