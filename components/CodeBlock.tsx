import { CodeBlockFrame } from "./code-block/CodeBlockFrame";
import { CopyButton } from "./code-block/CopyButton";
import type { CodeLang } from "./code-block/shared";

interface CodeBlockProps {
  code: string;
  lang?: CodeLang;
  filename?: string;
  className?: string;
}

export function CodeBlock({ code, lang = "bash", filename, className }: CodeBlockProps) {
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
