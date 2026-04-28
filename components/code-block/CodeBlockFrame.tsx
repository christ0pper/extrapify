import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { tokenize, tokenClass, type CodeLang } from "./shared";

interface CodeBlockFrameProps {
  code: string;
  lang?: CodeLang;
  filename?: string;
  className?: string;
  action: ReactNode;
}

export function CodeBlockFrame({
  code,
  lang = "bash",
  filename,
  className,
  action,
}: CodeBlockFrameProps) {
  const tokens = tokenize(code, lang);

  return (
    <div
      className={cn(
        "border-gradient relative overflow-hidden rounded-xl bg-gradient-card shadow-card",
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-border/60 bg-secondary/40 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-destructive/60" />
          <span className="h-2.5 w-2.5 rounded-full bg-[hsl(var(--code-number))]/60" />
          <span className="h-2.5 w-2.5 rounded-full bg-primary/60" />
          {filename && (
            <span className="ml-3 font-mono text-xs text-muted-foreground">{filename}</span>
          )}
        </div>
        {action}
      </div>
      <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-relaxed">
        <code>
          {tokens.map((token, index) => (
            <span key={index} className={tokenClass[token.type] ?? "text-foreground/90"}>
              {token.value}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
