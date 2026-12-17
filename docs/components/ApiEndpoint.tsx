type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// Each method gets its own light/dark colour pair. Text colours are chosen to
// keep at least 4.5:1 contrast against their badge background in both themes.
const METHOD_STYLES: Record<Method, string> = {
  GET: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100",
  POST: "bg-blue-100 text-blue-900 dark:bg-blue-900 dark:text-blue-100",
  PUT: "bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100",
  PATCH: "bg-violet-100 text-violet-900 dark:bg-violet-900 dark:text-violet-100",
  DELETE: "bg-red-100 text-red-900 dark:bg-red-900 dark:text-red-100",
};

/** A method + path banner used at the top of each API reference section. */
export default function ApiEndpoint({
  method,
  path,
  description,
  href,
}: {
  method: Method;
  path: string;
  description?: string;
  /**
   * When provided, the route is actually openable and the path is rendered as
   * a navigational link. When omitted, the path is treated as an illustrative
   * code sample and rendered as non-interactive `<code>`.
   */
  href?: string;
}) {
  return (
    <div className="my-6 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center rounded px-2 py-1 text-xs font-bold tracking-wide ${METHOD_STYLES[method]}`}
        >
          {method}
        </span>
        {href ? (
          <a
            href={href}
            className="rounded font-mono text-sm text-blue-700 underline decoration-blue-700/60 underline-offset-2 hover:text-blue-900 hover:decoration-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 dark:text-blue-300 dark:decoration-blue-300/60 dark:hover:text-blue-100 dark:hover:decoration-blue-100 dark:focus-visible:ring-blue-400 dark:focus-visible:ring-offset-slate-900"
          >
            <code>{path}</code>
          </a>
        ) : (
          <code
            className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            aria-label={`Sample path (not a link): ${path}`}
            title="Sample path — not a navigable link"
          >
            {path}
          </code>
        )}
      </div>
      {description ? (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{description}</p>
      ) : null}
    </div>
  );
}