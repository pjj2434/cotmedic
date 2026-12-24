"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { printWorkOrderContent } from "@/lib/print-work-order";
import { formatCalendarIsoDate } from "@/lib/work-order-date";
import {
  buildAgreementAuditByLocation,
  type AgreementLocationAudit,
  type AgreementUnit,
  type EquipmentHistoryRow,
} from "@/lib/equipment-reports";
import { ReportPrintHeader } from "./report-print-header";

function dash(value: string): string {
  return value.trim() ? value.trim() : "—";
}

function modelHeading(make: string, model: string): string {
  const label = [make.trim(), model.trim()].filter(Boolean).join(" ");
  return label || "Unknown make / model";
}

function datesLabel(unit: AgreementUnit): string {
  return unit.serviceDates.map((iso) => formatCalendarIsoDate(iso)).join(", ");
}

const BRAND_SHORT = { cot: "Cot", lift: "Lift" } as const;

type FlatUnit = { type: string; make: string; model: string; unit: AgreementUnit };

function flattenUnits(loc: AgreementLocationAudit): FlatUnit[] {
  return loc.sections.flatMap((section) =>
    section.modelGroups.flatMap((group) =>
      group.units.map((unit) => ({
        type: BRAND_SHORT[section.brand],
        make: group.make,
        model: group.model,
        unit,
      }))
    )
  );
}

/** One compact table per location: equipment first, then records needing review. */
function LocationTables({
  loc,
  print,
}: {
  loc: AgreementLocationAudit;
  print?: boolean;
}) {
  const units = flattenUnits(loc);
  const tableClass = print
    ? "report-data-table report-compact w-full border-collapse text-left"
    : "w-full min-w-[34rem] border-collapse text-left text-sm";
  const th = print ? undefined : "px-3 py-1.5";
  const td = print ? undefined : "px-3 py-1.5";
  const headRow = print
    ? undefined
    : "border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase";

  return (
    <>
      {units.length > 0 && (
        <div className="overflow-x-auto">
          <table className={tableClass}>
            <thead>
              <tr className={headRow}>
                <th className={th} style={print ? { width: "8%" } : undefined}>Type</th>
                <th className={th} style={print ? { width: "30%" } : undefined}>Make / model</th>
                <th className={th} style={print ? { width: "26%" } : undefined}>Serial</th>
                <th className={th} style={print ? { width: "16%" } : undefined}>Ambulance / bus</th>
                <th className={th}>Service date</th>
              </tr>
            </thead>
            <tbody>
              {units.map((row, i) => (
                <tr
                  key={row.unit.key}
                  className={
                    print
                      ? cn(i % 2 === 1 && "report-row-alt")
                      : "border-b border-zinc-100 last:border-b-0"
                  }
                >
                  <td className={td}>{row.type}</td>
                  <td className={td}>{modelHeading(row.make, row.model)}</td>
                  <td className={cn(td, !print && "font-medium text-zinc-900")}>
                    {dash(row.unit.serial)}
                  </td>
                  <td className={td}>{dash(row.unit.unit)}</td>
                  <td className={td}>{datesLabel(row.unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {loc.incomplete.length > 0 && (
        <div className={print ? "mt-3" : "border-t-2 border-zinc-300"}>
          <p
            className={cn(
              "font-bold",
              print ? "mb-1 text-[11px]" : "bg-zinc-100 px-3 py-1.5 text-xs text-zinc-700"
            )}
          >
            Needs review — missing date or serial / unit ID ({loc.incomplete.length})
          </p>
          <div className="overflow-x-auto">
            <table className={tableClass}>
              <thead>
                <tr className={headRow}>
                  <th className={th} style={print ? { width: "8%" } : undefined}>Type</th>
                  <th className={th} style={print ? { width: "30%" } : undefined}>Make / model</th>
                  <th className={th} style={print ? { width: "26%" } : undefined}>Serial</th>
                  <th className={th} style={print ? { width: "16%" } : undefined}>Ambulance / bus</th>
                  <th className={th}>Date</th>
                  <th className={th}>Issue</th>
                </tr>
              </thead>
              <tbody>
                {loc.incomplete.map((r, i) => (
                  <tr
                    key={r.key}
                    className={
                      print
                        ? cn(i % 2 === 1 && "report-row-alt")
                        : "border-b border-zinc-100 last:border-b-0"
                    }
                  >
                    <td className={td}>{BRAND_SHORT[r.brand]}</td>
                    <td className={td}>{modelHeading(r.make, r.model)}</td>
                    <td className={td}>{dash(r.serial)}</td>
                    <td className={td}>{dash(r.unit)}</td>
                    <td className={td}>{r.dateIso ? formatCalendarIsoDate(r.dateIso) : "—"}</td>
                    <td className={td}>{r.issue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

function currentYearRange(): { from: string; to: string } {
  const y = new Date().getFullYear();
  return { from: `${y}-01-01`, to: `${y}-12-31` };
}

function unitWord(n: number): string {
  return `${n} unit${n === 1 ? "" : "s"}`;
}

export function AgreementAudit({ history }: { history: EquipmentHistoryRow[] }) {
  const [{ from: initialFrom, to: initialTo }] = useState(() => currentYearRange());
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [printRunId, setPrintRunId] = useState(0);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (printRunId === 0) return;
    if (printRef.current) printWorkOrderContent(printRef.current);
  }, [printRunId]);

  const { locations } = useMemo(
    () => buildAgreementAuditByLocation(history, from, to),
    [history, from, to]
  );

  const totalUnits = locations.reduce((n, l) => n + l.unitCount, 0);
  const totalReview = locations.reduce((n, l) => n + l.incomplete.length, 0);
  const rangeLabel =
    from || to
      ? `${from ? formatCalendarIsoDate(from) : "Beginning"} – ${to ? formatCalendarIsoDate(to) : "Today"}`
      : "All dates";
  const invalidRange = !!from && !!to && from > to;

  return (
    <div>
      <div className="border-b border-zinc-200 px-4 py-3 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-[11px] text-zinc-500">From</Label>
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px] text-zinc-500">To</Label>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-9"
              />
            </div>
          </div>
          <Button
            type="button"
            className="bg-red-600 hover:bg-red-700"
            disabled={locations.length === 0 || invalidRange}
            onClick={() => setPrintRunId((n) => n + 1)}
          >
            <Printer className="mr-2 size-4" />
            Print
          </Button>
        </div>
        <p className="mt-3 text-xs text-zinc-600">
          {invalidRange ? (
            "“From” must be on or before “To”."
          ) : (
            <>
              <span className="font-medium">{rangeLabel}</span> · {locations.length} location
              {locations.length === 1 ? "" : "s"} · {unitWord(totalUnits)}
              {totalReview > 0 && ` · ${totalReview} to review at the bottom of each location`}
            </>
          )}
        </p>
      </div>

      {invalidRange || locations.length === 0 ? (
        <p className="p-8 text-center text-sm text-zinc-500">
          {invalidRange
            ? "Fix the date range to see results."
            : "No equipment found in this range."}
        </p>
      ) : (
        <div className="space-y-6 p-4 sm:p-5">
          {locations.map((loc) => (
            <section
              key={loc.locationId}
              className="overflow-hidden rounded-xl border border-zinc-300"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 bg-zinc-900 px-4 py-2.5 text-white">
                <h2 className="text-base font-semibold">{dash(loc.locationName)}</h2>
                <p className="text-xs text-zinc-300">{unitWord(loc.unitCount)}</p>
              </div>
              <LocationTables loc={loc} />
            </section>
          ))}
        </div>
      )}

      {/* Print-only sheet */}
      <div className="pointer-events-none fixed top-0 left-[-10000px] opacity-0" aria-hidden>
        <div ref={printRef} className="print-root">
          <div className="report-print-sheet bg-white text-black">
            <ReportPrintHeader
              title="Equipment by Location"
              subtitle={`Service dates: ${rangeLabel}`}
              recordCount={locations.length}
              recordLabel="location"
            />
            {locations.map((loc) => (
              <div key={loc.locationId} className="mb-4">
                <p className="mb-1 border-b border-black pb-0.5 text-sm font-bold">
                  {dash(loc.locationName)} — {unitWord(loc.unitCount)}
                </p>
                <LocationTables loc={loc} print />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
