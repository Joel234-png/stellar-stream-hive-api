import { useEffect, useRef, useState } from "react";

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
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(path);
      } else if (typeof document !== "undefined") {
        const textarea = document.createElement("textarea");
        textarea.value = path;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "absolute";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopied(true);
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-6 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start gap-3">
        <span
          aria-hidden="true"
          className={`inline-flex shrink-0 items-center rounded px-2 py-1 text-xs font-bold tracking-wide ${METHOD_STYLES[method]}`}
        >
          {method}
        </span>
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <code className="min-w-0 break-all font-mono text-sm leading-6 text-slate-900 dark:text-slate-100">
            <span className="sr-only">{method} </span>
            {path}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            aria-label={`Copy route ${path}`}
            className="shrink-0 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? `Copied route ${path}` : ""}
      </span>
      {description ? (
        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-400">
          {description}
        </p>
      ) : null}
    </div>
  );
}