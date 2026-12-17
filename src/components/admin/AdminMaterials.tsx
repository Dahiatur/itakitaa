import type { MaterialRow } from "@/server/services/materials-service";
import { MATERIAL_TYPES, formatFileSize } from "@/lib/materials";

const dateTime = new Intl.DateTimeFormat("en-BD", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

/** Every file shared on the booking, removed ones included (D067). */
export function AdminMaterials({
  bookingId,
  rows,
}: {
  bookingId: string;
  rows: MaterialRow[];
}) {
  return (
    <section id="materials" className="card scroll-mt-24 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">Class materials</h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Files the tutor shared. Removed files stay here for the team.
          </p>
        </div>
        <span className="pill bg-cream text-muted">
          {rows.length} file{rows.length === 1 ? "" : "s"}
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No files shared on this booking.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className="rounded-xl border border-line bg-cream/50 px-3 py-2.5 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={`/api/bookings/${bookingId}/materials/${row.id}`}
                  className="font-semibold text-brand hover:text-brand-dark"
                >
                  {row.fileName}
                </a>
                {row.status === "REMOVED" ? (
                  <span className="pill bg-paper text-muted">removed by tutor</span>
                ) : null}
              </div>
              <p className="mt-1 text-xs text-muted">
                {MATERIAL_TYPES[row.contentType]?.label ?? "File"} ·{" "}
                {formatFileSize(row.sizeBytes)} · {dateTime.format(row.createdAt)}
              </p>
              <p className="mt-1 text-xs">{row.scanSummary}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
