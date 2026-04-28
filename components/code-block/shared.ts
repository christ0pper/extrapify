export type CodeLang = "bash" | "json" | "ts";

type Token = { type: string; value: string };

export function tokenize(code: string, lang: CodeLang): Token[] {
  const tokens: Token[] = [];

  if (lang === "bash") {
    const regex =
      /(#.*$)|(\\\n)|("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')|(-{1,2}[\w-]+)|(\b(?:curl|POST|GET|PUT|DELETE|export|echo)\b)|(https?:\/\/[^\s'"]+)|(\s+)|([^\s]+)/gm;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(code)) !== null) {
      if (match[1]) tokens.push({ type: "comment", value: match[1] });
      else if (match[2]) tokens.push({ type: "punct", value: match[2] });
      else if (match[3]) tokens.push({ type: "string", value: match[3] });
      else if (match[4]) tokens.push({ type: "string", value: match[4] });
      else if (match[5]) tokens.push({ type: "property", value: match[5] });
      else if (match[6]) tokens.push({ type: "keyword", value: match[6] });
      else if (match[7]) tokens.push({ type: "string", value: match[7] });
      else if (match[8]) tokens.push({ type: "plain", value: match[8] });
      else if (match[9]) tokens.push({ type: "plain", value: match[9] });
    }

    return tokens;
  }

  const regex =
    /("(?:[^"\\]|\\.)*")(\s*:)?|(\b(?:true|false|null)\b)|(-?\d+(?:\.\d+)?)|([{}\[\],])|(\s+)|([^\s]+)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(code)) !== null) {
    if (match[1]) {
      tokens.push({ type: match[2] ? "property" : "string", value: match[1] });
      if (match[2]) tokens.push({ type: "punct", value: match[2] });
    } else if (match[3]) tokens.push({ type: "keyword", value: match[3] });
    else if (match[4]) tokens.push({ type: "number", value: match[4] });
    else if (match[5]) tokens.push({ type: "punct", value: match[5] });
    else if (match[6]) tokens.push({ type: "plain", value: match[6] });
    else if (match[7]) tokens.push({ type: "plain", value: match[7] });
  }

  return tokens;
}

export const tokenClass: Record<string, string> = {
  keyword: "text-[hsl(var(--code-keyword))]",
  string: "text-[hsl(var(--code-string))]",
  number: "text-[hsl(var(--code-number))]",
  comment: "text-[hsl(var(--code-comment))] italic",
  property: "text-[hsl(var(--code-property))]",
  method: "text-[hsl(var(--code-method))]",
  punct: "text-[hsl(var(--code-punctuation))]",
  plain: "text-foreground/90",
};
