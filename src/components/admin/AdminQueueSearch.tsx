import Link from "next/link";

export function AdminQueueSearch({
  action,
  q,
  placeholder,
}: {
  action: string;
  q?: string;
  placeholder: string;
}) {
  return (
    <form
      action={action}
      method="get"
      className="mt-4 flex flex-col gap-2 sm:flex-row"
    >
      <label htmlFor="admin-queue-search" className="sr-only">
        Search this queue
      </label>
      <input
        id="admin-queue-search"
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        className="input min-h-11 flex-1"
        autoComplete="off"
      />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary min-h-11 px-4 py-2 text-sm">
          Search
        </button>
        {q ? (
          <Link
            href={action}
            className="btn-secondary min-h-11 px-3 py-2 text-sm"
          >
            Clear
          </Link>
        ) : null}
      </div>
    </form>
  );
}
