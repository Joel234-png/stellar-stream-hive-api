import type { Metadata } from "next";
import type { ReactNode } from "react";

import CopyAsMarkdown from "@/components/CopyAsMarkdown";
import EditOnGitHub from "@/components/EditOnGitHub";
import PageNav from "@/components/PageNav";
import Sidebar from "@/components/Sidebar";
import TechArticleJsonLd from "@/components/TechArticleJsonLd";
import TestnetBanner from "@/components/TestnetBanner";
import Toc from "@/components/Toc";
import { formatLastUpdated, lastUpdatedForRoute } from "@/lib/last-updated";
import { nav } from "@/lib/nav";
import { SITE_LANGUAGE } from "@/lib/site-language";

// The "Last updated" date is read from git history at build time, so the docs
// layout is rendered per request rather than frozen into static HTML.
export const dynamic = "force-dynamic";

/*
 * Manual verification checklist: responsive documentation tables
 *
 * Use one API page (docs/app/docs/api/overview/page.mdx) and one contract page
 * (docs/app/docs/contracts/interface/page.mdx) to verify, at narrow and wide
 * viewports:
 *   1. Caption context — each table has a caption (or accessible name) that
 *      describes the table and remains associated with it when it overflows.
 *   2. Row reading order — screen reader / DOM order reads header cells before
 *      data cells, and rows follow the visual order.
 *   3. Access to overflow — horizontally scrollable tables are reachable by
 *      keyboard and touch, and no content is clipped without a way to scroll.
 */

/** Declares a canonical URL for each docs page, derived from its request path. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const path = ["/docs", ...(slug ?? [])].join("/");
  return { alternates: { canonical: path } };
}

export default function DocsLayout({ children }: { children: ReactNode }) {
  const lastUpdated: Record<string, string> = {};
  for (const item of nav.flatMap((group) => group.items)) {
    const date = lastUpdatedForRoute(item.href);
    if (date) lastUpdated[item.href] = formatLastUpdated(date);
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
      <TechArticleJsonLd />
      <Sidebar />
      <main
        id="main-content"
        tabIndex={-1}
        className="min-w-0 flex-1 scroll-pt-24 px-6 py-10 md:scroll-pt-28 lg:px-12"
      >
        <article className="prose prose-slate mx-auto max-w-3xl dark:prose-invert prose-headings:scroll-mt-24 md:prose-headings:scroll-mt-28 prose-a:text-brand-600 dark:prose-a:text-brand-400">
          <TestnetBanner />
          {children}
          <CopyAsMarkdown />
          <EditOnGitHub />
          <PageNav />
        </article>
      </main>
      <Toc />
    </div>
  );
}
