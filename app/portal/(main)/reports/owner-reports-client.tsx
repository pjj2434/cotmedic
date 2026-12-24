"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { AgreementAudit } from "@/components/reports/agreement-audit";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EquipmentHistoryRow } from "@/lib/equipment-reports";

export function OwnerReportsClient({ history }: { history: EquipmentHistoryRow[] }) {
  const [locationFilter, setLocationFilter] = useState("__all__");
  const [query, setQuery] = useState("");

  const locations = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of history) map.set(row.locationId, row.locationName);
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [history]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((row) => {
      if (locationFilter !== "__all__" && row.locationId !== locationFilter) return false;
      if (!q) return true;
      return [row.locationName, row.serial, row.unit, row.make, row.model]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [history, locationFilter, query]);

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-linear-to-br from-white via-zinc-50 to-red-50/40 shadow-sm ring-1 ring-zinc-200/60">
        <div className="px-5 py-6 sm:px-7 sm:py-7">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-red-600">
            Reports
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
            Reports
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
            Equipment split by location, then cots and lifts by make, model and serial for a date
            range — to compare against each agreement.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="grid gap-2 border-b border-zinc-200 px-4 py-3 sm:grid-cols-2 sm:px-5">
          <div className="space-y-1">
            <Label className="text-[11px] text-zinc-500">Location</Label>
            <Select value={locationFilter} onValueChange={setLocationFilter}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue placeholder="All locations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All locations</SelectItem>
                {locations.map((loc) => (
                  <SelectItem key={loc.id} value={loc.id}>
                    {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-zinc-500">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-zinc-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Serial, make, model, unit, location…"
                className="h-9 pl-8"
              />
            </div>
          </div>
        </div>
        <AgreementAudit history={filtered} />
      </div>
    </div>
  );
}
