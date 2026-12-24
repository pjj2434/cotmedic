export function ReportPrintHeader({
  title,
  subtitle,
  recordCount,
  recordLabel = "record",
}: {
  title: string;
  subtitle?: string;
  recordCount: number;
  recordLabel?: string;
}) {
  return (
    <div className="report-header mb-5 w-full border-b-2 border-black pb-3">
      <div className="flex w-full flex-col items-center gap-3 text-center">
        <div className="report-header-logos flex w-full items-center justify-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cotlogo.png"
            alt="Cot Medik"
            width={96}
            height={22}
            className="report-logo h-[22px] w-[96px] object-contain"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/liftlogo.png"
            alt="Lift Medik"
            width={96}
            height={22}
            className="report-logo h-[22px] w-[96px] object-contain"
          />
        </div>
        <div className="w-full">
          <p className="text-lg font-bold tracking-wide">{title}</p>
          {subtitle && <p className="text-xs font-semibold text-zinc-800">{subtitle}</p>}
          <p className="text-xs text-zinc-700">
            Generated {new Date().toLocaleDateString()} · {recordCount} {recordLabel}
            {recordCount === 1 ? "" : "s"}
          </p>
        </div>
      </div>
    </div>
  );
}
