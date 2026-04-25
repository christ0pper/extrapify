import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

type Token = { type: string; value: string };

// Lightweight JSON / shell highlighter — no external deps
function tokenize(code: string, lang: "bash" | "json" | "ts"): Token[] {
  const tokens: Token[] = [];
  if (lang === "bash") {
    const regex = /(#.*$)|(\\\n)|("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')|(-{1,2}[\w-]+)|(\b(?:curl|POST|GET|PUT|DELETE|export|echo)\b)|(https?:\/\/[^\s'"]+)|(\s+)|([^\s]+)/gm;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(code)) !== null) {
      if (m[1]) tokens.push({ type: "comment", value: m[1] });
      else if (m[2]) tokens.push({ type: "punct", value: m[2] });
      else if (m[3]) tokens.push({ type: "string", value: m[3] });
      else if (m[4]) tokens.push({ type: "string", value: m[4] });
      else if (m[5]) tokens.push({ type: "property", value: m[5] });
      else if (m[6]) tokens.push({ type: "keyword", value: m[6] });
      else if (m[7]) tokens.push({ type: "string", value: m[7] });
      else if (m[8]) tokens.push({ type: "plain", value: m[8] });
      else if (m[9]) tokens.push({ type: "plain", value: m[9] });
    }
    return tokens;
  }
  // JSON
  const regex = /("(?:[^"\\]|\\.)*")(\s*:)?|(\b(?:true|false|null)\b)|(-?\d+(?:\.\d+)?)|([{}\[\],])|(\s+)|([^\s]+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(code)) !== null) {
    if (m[1]) {
      tokens.push({ type: m[2] ? "property" : "string", value: m[1] });
      if (m[2]) tokens.push({ type: "punct", value: m[2] });
    } else if (m[3]) tokens.push({ type: "keyword", value: m[3] });
    else if (m[4]) tokens.push({ type: "number", value: m[4] });
    else if (m[5]) tokens.push({ type: "punct", value: m[5] });
    else if (m[6]) tokens.push({ type: "plain", value: m[6] });
    else if (m[7]) tokens.push({ type: "plain", value: m[7] });
  }
  return tokens;
}

const tokenClass: Record<string, string> = {
  keyword: "text-[hsl(var(--code-keyword))]",
  string: "text-[hsl(var(--code-string))]",
  number: "text-[hsl(var(--code-number))]",
  comment: "text-[hsl(var(--code-comment))] italic",
  property: "text-[hsl(var(--code-property))]",
  method: "text-[hsl(var(--code-method))]",
  punct: "text-[hsl(var(--code-punctuation))]",
  plain: "text-foreground/90",
};

interface CodeBlockProps {
  code: string;
  lang?: "bash" | "json" | "ts";
  filename?: string;
  className?: string;
}

export function CodeBlock({ code, lang = "bash", filename, className }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const tokens = tokenize(code, lang);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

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
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-background/60 px-2.5 py-1 font-mono text-xs text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
          aria-label="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-primary" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-relaxed">
        <code>
          {tokens.map((t, i) => (
            <span key={i} className={tokenClass[t.type] ?? "text-foreground/90"}>
              {t.value}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
