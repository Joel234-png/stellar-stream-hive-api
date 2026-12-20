import { expect, test } from "@playwright/test";

import { nav } from "../lib/nav";

const hrefs = nav.flatMap((group) => group.items.map((item) => item.href));

// The sidebar hierarchy rendered in the DOM must follow the order defined in
// docs/lib/nav.ts: group headings in definition order, and within each group
// the links in definition order (including nested items).
test("sidebar reading order matches the docs navigation source", async ({ page }) => {
  await page.goto(hrefs[0], { waitUntil: "load" });
  await page.waitForLoadState("networkidle");

  const sidebar = page.locator("aside, nav").first();
  await expect(sidebar).toBeVisible();

  // Collect the rendered order of group headings and links.
  const rendered = await sidebar.evaluate((root) => {
    const entries: { kind: "group" | "link"; text: string; href?: string }[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    let node = walker.nextNode();
    while (node) {
      const el = node as HTMLElement;
      if (el.tagName === "A" && el.getAttribute("href")) {
        entries.push({
          kind: "link",
          text: (el.textContent ?? "").trim(),
          href: el.getAttribute("href") ?? "",
        });
      } else if (/^H[1-6]$/.test(el.tagName) || el.getAttribute("role") === "heading") {
        entries.push({ kind: "group", text: (el.textContent ?? "").trim() });
      }
      node = walker.nextNode();
    }
    return entries;
  });

  const renderedLinks = rendered.filter((e) => e.kind === "link").map((e) => e.href);
  const expectedLinks = nav.flatMap((group) => group.items.map((item) => item.href));

  // Every nav link must appear in the sidebar, in the same relative order.
  const filteredRendered = renderedLinks.filter((href) => expectedLinks.includes(href));
  expect(filteredRendered).toEqual(expectedLinks);

  // Group headings must appear in the same order as the nav definitions.
  const renderedGroups = rendered.filter((e) => e.kind === "group").map((e) => e.text);
  const expectedGroups = nav.map((group) => group.title);
  const filteredGroups = renderedGroups.filter((title) => expectedGroups.includes(title));
  expect(filteredGroups).toEqual(expectedGroups);

  // Within each group, links must appear in definition order.
  for (const group of nav) {
    const groupLinks = group.items.map((item) => item.href);
    const positions = groupLinks.map((href) => filteredRendered.indexOf(href));
    for (let i = 1; i < positions.length; i++) {
      expect(positions[i]).toBeGreaterThan(positions[i - 1]);
    }
  }
});

// Same-page hash changes (clicking an in-page anchor) must not reset sidebar
// state: expanded groups and the active article indication must be preserved.
test("same-page hash changes preserve sidebar state", async ({ page }) => {
  // Pick a docs page that has at least one in-page anchor.
  let targetHref = hrefs[0];
  let anchorHref: string | null = null;

  for (const href of hrefs) {
    await page.goto(href, { waitUntil: "load" });
    await page.waitForLoadState("networkidle");
    const anchor = page.locator('main a[href^="#"], article a[href^="#"]').first();
    if ((await anchor.count()) > 0) {
      targetHref = href;
      anchorHref = await anchor.getAttribute("href");
      break;
    }
  }

  test.skip(!anchorHref, "no docs page with an in-page anchor was found");

  await page.goto(targetHref, { waitUntil: "load" });
  await page.waitForLoadState("networkidle");

  const sidebar = page.locator("aside, nav").first();
  await expect(sidebar).toBeVisible();

  // Find a collapsible group toggle and expand it if collapsed.
  const toggle = sidebar.locator('button[aria-expanded]').first();
  const hasToggle = (await toggle.count()) > 0;
  if (hasToggle) {
    const expanded = await toggle.getAttribute("aria-expanded");
    if (expanded !== "true") {
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
    }
  }

  // Record the active article indication before the hash change.
  const activeBefore = sidebar.locator('[aria-current="page"]');
  await expect(activeBefore).toHaveCount(1);
  const activeHrefBefore = await activeBefore.first().getAttribute("href");

  // Click the in-page anchor (same-page hash change).
  const anchor = page.locator(`main a[href="${anchorHref}"], article a[href="${anchorHref}"]`).first();
  await anchor.click();
  await page.waitForLoadState("networkidle");

  // Sidebar group expansion state must be preserved.
  if (hasToggle) {
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
  }

  // Active article indication must be preserved.
  const activeAfter = sidebar.locator('[aria-current="page"]');
  await expect(activeAfter).toHaveCount(1);
  expect(await activeAfter.first().getAttribute("href")).toBe(activeHrefBefore);
});

// One test visits every sidebar link. Each page gets a fresh browser page so
// that Next's link prefetching from the previous page cannot leak into the
// results. For each href it asserts:
//   - the HTTP status is 200,
//   - there is exactly one <h1>,
//   - the browser logged no console errors and no uncaught page errors.
test("every sidebar link returns 200, renders one h1, and logs no errors", async ({ browser }) => {
  const context = await browser.newContext();
  const failures: string[] = [];

  try {
    for (const href of hrefs) {
      const page = await context.newPage();
      const problems: string[] = [];

      page.on("console", (msg) => {
        if (msg.type() === "error") problems.push(`console error: ${msg.text()}`);
      });
      page.on("pageerror", (err) => problems.push(`uncaught error: ${err.message}`));

      const response = await page.goto(href, { waitUntil: "load" });
      const status = response?.status() ?? 0;
      if (status !== 200) problems.push(`status ${status}, expected 200`);

      // Give hydration and client effects a moment to surface runtime errors.
      await page.waitForLoadState("networkidle");

      const h1Count = await page.locator("h1").count();
      if (h1Count !== 1) problems.push(`found ${h1Count} <h1> elements, expected 1`);

      for (const problem of problems) failures.push(`${href}: ${problem}`);
      await page.close();
    }
  } finally {
    await context.close();
  }

  expect(failures, failures.join("\n")).toEqual([]);
});
