export default function PublicLoading() {
  return (
    <div className="container-page animate-pulse py-10" aria-busy="true">
      <span className="sr-only">Loading…</span>
      <div className="max-w-2xl space-y-3">
        <div className="h-5 w-32 rounded-full bg-line/70" />
        <div className="h-9 w-4/5 rounded-sm bg-line/70" />
        <div className="h-4 w-full rounded-sm bg-line/50" />
        <div className="h-4 w-2/3 rounded-sm bg-line/50" />
      </div>
      <div className="card mt-7 space-y-3 p-4 sm:p-5">
        <div className="h-11 w-full rounded-xl bg-line/50" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-11 rounded-xl bg-line/50" />
          <div className="h-11 rounded-xl bg-line/50" />
        </div>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="card h-40" />
        <div className="card h-40" />
      </div>
    </div>
  );
}
