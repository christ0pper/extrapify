"use client";

import dynamic from "next/dynamic";

const Playground = dynamic(
  () => import("./Playground").then((module) => module.Playground),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[240px] items-center justify-center rounded-xl border border-dashed border-border/60 bg-secondary/20 p-6 text-center text-sm text-muted-foreground">
        Loading interactive playground...
      </div>
    ),
  },
);

export function DocsPlayground() {
  return <Playground />;
}
