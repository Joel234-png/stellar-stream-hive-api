"use client";

import { isValidElement, useState, type ReactElement, type ReactNode } from "react";

/** Friendly names for common fence languages. Anything not listed falls back to the raw fence value. */
const LANGUAGE_LABELS: Record<string, string> = {
  bash: "Shell",
  sh: "Shell",
  shell: "Shell",
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TSX",
  js: "JavaScript",
  javascript: "JavaScript",
  rs: "Rust",
  rust: "Rust",
  json: "JSON",
  toml: "TOML",
  yaml: "YAML",
  yml: "YAML",
  text: "Text",
  txt: "Text",
};

/** Returns the display label for a fence language, or the raw value when there is no friendly name. */
function languageLabel(language: string): string {
  return LANGUAGE_LABELS[language.toLowerCase()] ?? language;
}

/** Recursively flattens MDX-rendered code children back into plain text for the copy button. */
function extractText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (isValidElement(node)) {
    const props = node.props as { children?: ReactNode };
    return extractText(props.children);
  }
  return "";
}

/** Shell fence languages whose copied text may carry a `$ ` prompt. */
const SHELL_LANGUAGES = new Set(["bash", "sh", "shell"]);

/**
 * Strips a leading `$ ` prompt from every non-empty line, but only when all of
 * them are prompted -- mixed blocks are left untouched so output lines survive.
 */
function stripShellPrompt(text: string): string {
  const lines = text.split("\n");
  const nonEmpty = lines.filter((line) => line.trim() !== "");
  if (nonEmpty.length === 0 || !nonEmpty.every((line) => line.startsWith("$ "))) return text;
  return lines.map((line) => (line.startsWith("$ ") ? line.slice(2) : line)).join("\n");
}

/**
 * Parses a `{2,4-6}` line spec into a set of 1-based line numbers. Malformed
 * entries are ignored rather than throwing, so a typo never breaks the build.
 */
function parseHighlight(spec: string | undefined): Set<number> {
  const lines = new Set<number>();
  if (!spec) return lines;
  for (const part of spec.split(",")) {
    const range = /^(\d+)(?:-(\d+))?$/.exec(part.trim());
    if (!range) continue;
    const start = Number(range[1]);
    const end = range[2] ? Number(range[2]) : start;
    if (start < 1 || end < start) continue;
    for (let line = start; line <= end; line += 1) lines.add(line);
  }
  return lines;
}

/**
 * Replaces MDX's default `<pre>` rendering for fenced code blocks. MDX passes the
 * fenced block's language as a `language-xxx` class on the inner `<code>` element
 * (e.g. ` ```rust ` produces `<code class="language-rust">`), which we surface as
 * a small label, plus a copy-to-clipboard button.
 *
 * A fence meta string of the form `title="..."` (e.g. ` ```ts title="api/src/main.rs" `)
 * is lifted onto the `<pre>` as `data-title` by `lib/rehype-code-title.mjs` and shown
 * in the header next to the language label.
 *
 * A fence meta string of the form `{2,4-6}` (e.g. ` ```rust {2,4-6} `) is lifted
 * onto the `<pre>` as `data-highlight` by the same plugin and highlights those
 * 1-based lines. Highlighting is purely visual: the copy button still copies the
 * plain text extracted from the code children.
 */
export default function CodeBlock(props: {
  children?: ReactNode;
  "data-title"?: string;
  "data-highlight"?: string;
}) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [wrap, setWrap] = useState(false);
  const { children, ...rest } = props;

  const codeElement = isValidElement(children) ? (children as ReactElement<{ className?: string; children?: ReactNode }>) : null;
  const className = codeElement?.props.className ?? "";
  const match = /language-(\w+)/.exec(className);
  const language = match?.[1] ?? "text";
  const label = languageLabel(language);
  const text = extractText(children).replace(/\n$/, "");
  const copyText = SHELL_LANGUAGES.has(language.toLowerCase()) ? stripShellPrompt(text) : text;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyText);
      setCopyStatus("copied");
      window.setTimeout(() => setCopyStatus("idle"), 1500);
    } catch {
      // Clipboard API unavailable or permission denied -- surface an accessible
      // fallback so the user knows to select the code and copy it manually.
      setCopyStatus("failed");
      window.setTimeout(() => setCopyStatus("idle"), 6000);
    }
  };

  return (
    <div className="group relative my-6 min-w-0 max-w-full overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-1.5">
        <span className="text-xs font-medium text-slate-400">{label}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-pressed={wrap}
            aria-label="Wrap lines"
            onClick={() => setWrap((value) => !value)}
            className="rounded px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
          >
            {wrap ? "Unwrap" : "Wrap"}
          </button>
          <button
            type="button"
            aria-label={
              copyStatus === "failed"
                ? "Copy failed, select code and copy manually"
                : copyStatus === "copied"
                  ? "Code copied"
                  : "Copy code"
            }
            onClick={handleCopy}
            className="rounded px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
          >
            {copyStatus === "copied" ? "Copied" : copyStatus === "failed" ? "Copy failed" : "Copy"}
          </button>
        </div>
        <span role="status" aria-live="polite" className="sr-only">
          {copyStatus === "copied"
            ? "Code copied to clipboard"
            : copyStatus === "failed"
              ? "Automatic copy failed. Select the code and copy it manually with Ctrl+C or Cmd+C."
              : ""}
        </span>
      </div>
      {copyStatus === "failed" ? (
        <p
          role="status"
          aria-live="polite"
          className="border-b border-slate-800 bg-amber-950/40 px-4 py-1.5 text-xs text-amber-200"
        >
          Automatic copy failed. Select the code below and copy it manually with Ctrl+C or Cmd+C.
        </p>
      ) : null}
      <pre
        tabIndex={0}
        aria-label={`${label} code block`}
        className={`w-full max-w-full select-text overflow-x-auto p-4 text-sm leading-relaxed text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400 ${wrap ? "whitespace-pre-wrap" : "whitespace-pre"}`}
        {...rest}
      >
        {children}
      </pre>
    </div>
  );
}
