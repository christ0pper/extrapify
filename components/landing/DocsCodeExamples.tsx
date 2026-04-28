"use client";

import { useState } from "react";
import { ClientCodeBlock } from "@/components/ClientCodeBlock";
import { cn } from "@/lib/utils";

type Lang = "curl" | "javascript" | "python";

interface DocsCodeExamplesProps {
  curl: string;
  js: string;
  py: string;
}

export function DocsCodeExamples({ curl, js, py }: DocsCodeExamplesProps) {
  const [tab, setTab] = useState<Lang>("curl");

  return (
    <div className="space-y-6">
      <div className="inline-flex rounded-lg border border-border/60 bg-secondary/40 p-1">
        {(["curl", "javascript", "python"] as Lang[]).map((lang) => (
          <button
            key={lang}
            type="button"
            onClick={() => setTab(lang)}
            className={cn(
              "rounded-md px-3 py-1.5 font-mono text-xs transition",
              tab === lang
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {lang}
          </button>
        ))}
      </div>

      {tab === "curl" && <ClientCodeBlock code={curl} lang="bash" filename="extract.sh" />}
      {tab === "javascript" && <ClientCodeBlock code={js} lang="ts" filename="extract.ts" />}
      {tab === "python" && <ClientCodeBlock code={py} lang="ts" filename="extract.py" />}
    </div>
  );
}
