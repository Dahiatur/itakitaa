export default function AppLoading() {
  return (
    <div className="mx-auto max-w-2xl animate-pulse space-y-4" aria-busy="true">
      <span className="sr-only">Loading your page…</span>
      <div className="h-4 w-28 rounded-sm bg-line/70" />
      <div className="card space-y-3 p-5 sm:p-6">
        <div className="h-5 w-24 rounded-full bg-line/70" />
        <div className="h-7 w-3/4 rounded-sm bg-line/70" />
        <div className="h-4 w-full rounded-sm bg-line/50" />
        <div className="h-4 w-2/3 rounded-sm bg-line/50" />
      </div>
      <div className="card space-y-3 p-5 sm:p-6">
        <div className="h-5 w-32 rounded-sm bg-line/70" />
        <div className="h-4 w-full rounded-sm bg-line/50" />
        <div className="h-4 w-5/6 rounded-sm bg-line/50" />
        <div className="h-11 w-full rounded-xl bg-line/50" />
      </div>
    </div>
  );
}
