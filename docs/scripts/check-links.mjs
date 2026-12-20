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
const IMAGE = /!\[[^\]]*\]\(([^)\s]+)\)/g;
const IMAGE_REF = /!\[[^\]]*\]\[([^\]]*)\]/g;
const REF_DEF = /^\s{0,3}\[([^\]]+)\]:\s*(\S+)/;
const REF_LINK = /(?<!!)\[([^\]]+)\]\[([^\]]*)\]/g;
const SHORTCUT_LINK = /(?<![!\]\[])\[([^\]]+)\](?![(\[:])/g;
const HEADING = /^#{1,6}\s+(.+?)\s*$/;
const FENCE = /^\s*(`{3,}|~{3,})/;

function normalizeId(id) {
  return id.trim().toLowerCase().replace(/\s+/g, " ");
}

function decodeTarget(target) {
  try {
    return decodeURIComponent(target);
  } catch {
    return null;
  }
}
=======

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
const definitions = new Map();

for (const file of pages) {
  const prose = proseLines(await readFile(file, "utf8"));
  lines.set(file, prose);
  anchors.set(
    file,
    new Set(prose.map((line) => line?.match(HEADING)?.[1]).filter(Boolean).map(slugify)),
  );
  const defs = new Map();
  for (const line of prose) {
    if (line === null) continue;
    const def = line.match(REF_DEF);
    if (def) defs.set(normalizeId(def[1]), def[2]);
  }
  definitions.set(file, defs);
}

// Collect every broken link across all pages before reporting, instead of
// stopping at the first failure, so a single run surfaces everything that
// needs fixing.
const broken = [];

function checkLinkTarget(target, file, where) {
  if (/^(https?:|mailto:)/.test(target)) return;
  if (target.startsWith("#")) {
    const hash = target.slice(1);
    if (hash && !anchors.get(file).has(hash)) {
      broken.push(`${where}: broken link ${target} (no matching heading)`);
    }
    return;
  }

  const decoded = decodeTarget(target);
  if (decoded === null) {
    broken.push(`${where}: malformed URL escape in ${target}`);
    return;
  }

  const [urlPath, hash = ""] = decoded.split("#");
  if (urlPath && !urlPath.startsWith("/docs")) return;

  const targetFile = urlPath ? routeToFile(urlPath) : file;

  if (!anchors.has(targetFile)) {
    broken.push(`${where}: broken link ${target} (no matching page)`);
  } else if (hash && !anchors.get(targetFile).has(hash)) {
    broken.push(`${where}: broken link ${target} (no matching heading)`);
  }
}

function checkImageTarget(target, file, where) {
  if (/^(https?:|mailto:|data:)/.test(target)) return;

  const decoded = decodeTarget(target);
  if (decoded === null) {
    broken.push(`${where}: malformed URL escape in ${target}`);
    return;
  }

  const cleanPath = decoded.split("#")[0].split("?")[0];
  if (!cleanPath) return;

  const resolved = cleanPath.startsWith("/")
    ? path.join(DOCS_ROOT, cleanPath)
    : path.resolve(path.dirname(file), cleanPath);

  if (!existsSync(resolved)) {
    broken.push(`${where}: broken image ${target} (file not found)`);
  }
}

for (const file of pages) {
  const defs = definitions.get(file);
  lines.get(file).forEach((line, index) => {
    for (const target of extractInternalLinks(line)) {
      const [urlPath, hash = ""] = target.split("#");

    for (const match of line.matchAll(LINK)) {
      checkLinkTarget(match[1], file, where);
    }

    for (const match of line.matchAll(REF_LINK)) {
      const id = normalizeId(match[2] || match[1]);
      const target = defs.get(id);
      if (!target) {
        broken.push(`${where}: broken link ${match[0]} (unknown reference definition)`);
      } else {
        checkLinkTarget(target, file, where);
      }
    }

    for (const match of line.matchAll(SHORTCUT_LINK)) {
      const id = normalizeId(match[1]);
      if (!defs.has(id)) continue;
      checkLinkTarget(defs.get(id), file, where);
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
