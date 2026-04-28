"use client";

import { CodeBlockFrame } from "./code-block/CodeBlockFrame";
import { CopyButton } from "./code-block/CopyButton";
import type { CodeLang } from "./code-block/shared";

interface ClientCodeBlockProps {
  code: string;
  lang?: CodeLang;
  filename?: string;
  className?: string;
}

export function ClientCodeBlock({
  code,
  lang = "bash",
  filename,
  className,
}: ClientCodeBlockProps) {
  return (
    <CodeBlockFrame
      code={code}
      lang={lang}
      filename={filename}
      className={className}
      action={<CopyButton code={code} />}
    />
  );
}
