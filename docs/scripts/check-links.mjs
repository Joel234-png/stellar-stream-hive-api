#!/usr/bin/env node
// Checks that /docs links and #anchor links in page.mdx files resolve to a page and heading.
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { slugify } from "./slugify.mjs";

const DOCS_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGES_DIR = path.join(DOCS_ROOT, "app", "docs");
const LINK = /\]\(([^)\s]+)\)/g;
const HEADING = /^#{1,6}\s+(.+?)\s*$/;
const FENCE = /^\s*(`{3,}|~{3,})/;

async function findPages(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await findPages(full)));
    else if (entry.name === "page.mdx") files.push(full);
  }
  return files;
}

// Returns the page's lines with fenced code blocks removed. Handles fences
// with language info strings (```bash) and tilde fences (~~~), and only closes
// a fence with a matching marker of at least the opening length.
export function proseLines(text) {
  let fence = null;
  return text.split("\n").map((line) => {
    const match = line.match(FENCE);
    if (match) {
      const marker = match[1];
      if (fence === null) {
        fence = marker;
        return null;
      }
      if (marker[0] === fence[0] && marker.length >= fence.length) {
        fence = null;
        return null;
      }
    }
    return fence === null ? line : null;
  });
}

// Extracts internal link targets from a single prose line, skipping external
// links and anything that is not a /docs or #anchor reference.
export function extractInternalLinks(line) {
  if (line === null) return [];
  const targets = [];
  for (const match of line.matchAll(LINK)) {
    const target = match[1];
    if (/^(https?:|mailto:)/.test(target)) continue;
    const [urlPath] = target.split("#");
    if (urlPath && !urlPath.startsWith("/docs")) continue;
    targets.push(target);
  }
  return targets;
}

function routeToFile(urlPath) {
  const segments = urlPath.replace(/^\/docs\/?/, "").split("/").filter(Boolean);
  return path.join(PAGES_DIR, ...segments, "page.mdx");
}

const pages = await findPages(PAGES_DIR);
const lines = new Map();
const anchors = new Map();

for (const file of pages) {
  const prose = proseLines(await readFile(file, "utf8"));
  lines.set(file, prose);
  anchors.set(
    file,
    new Set(prose.map((line) => line?.match(HEADING)?.[1]).filter(Boolean).map(slugify)),
  );
}

// Collect every broken link across all pages before reporting, instead of
// stopping at the first failure, so a single run surfaces everything that
// needs fixing.
const broken = [];

for (const file of pages) {
  lines.get(file).forEach((line, index) => {
    for (const target of extractInternalLinks(line)) {
      const [urlPath, hash = ""] = target.split("#");

      const targetFile = urlPath ? routeToFile(urlPath) : file;
      const where = `${path.relative(DOCS_ROOT, file)}:${index + 1}`;

      if (!anchors.has(targetFile)) {
        broken.push(`${where}: broken link ${target} (no matching page)`);
      } else if (hash && !anchors.get(targetFile).has(hash)) {
        broken.push(`${where}: broken link ${target} (no matching heading)`);
      }
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (broken.length > 0) {
    console.error(broken.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(`Checked ${pages.length} pages: all internal links resolve.`);
  }
}
