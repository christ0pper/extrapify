import Link from "next/link";
import { Braces } from "lucide-react";

export function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-background/70 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          
          <span className="font-semibold tracking-tight">Extrapify</span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          <a href="/#example" className="text-sm text-muted-foreground transition hover:text-foreground">Example</a>
          <a href="/#use-cases" className="text-sm text-muted-foreground transition hover:text-foreground">Use cases</a>
          <a href="/#pricing" className="text-sm text-muted-foreground transition hover:text-foreground">Pricing</a>
          <Link href="/docs" className="text-sm text-muted-foreground transition hover:text-foreground">Docs</Link>
        </nav>

        <div className="flex items-center gap-2">
          
          <a
            href="/dashboard"
            className="inline-flex items-center rounded-md bg-foreground px-3.5 py-1.5 text-sm font-medium text-background transition hover:bg-foreground/90"
          >
            Already have key?
          </a>
        </div>
      </div>
    </header>
  );
}
