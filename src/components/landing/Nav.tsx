import { Braces } from "lucide-react";

export function Nav() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/40 bg-background/70 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <a href="#" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-accent text-primary-foreground shadow-glow">
            <Braces className="h-4 w-4" strokeWidth={2.5} />
          </div>
          <span className="font-semibold tracking-tight">ExtractAPI</span>
        </a>

        <nav className="hidden items-center gap-8 md:flex">
          <a href="#example" className="text-sm text-muted-foreground transition hover:text-foreground">Example</a>
          <a href="#use-cases" className="text-sm text-muted-foreground transition hover:text-foreground">Use cases</a>
          <a href="#pricing" className="text-sm text-muted-foreground transition hover:text-foreground">Pricing</a>
          <a href="#docs" className="text-sm text-muted-foreground transition hover:text-foreground">Docs</a>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="#docs"
            className="hidden rounded-md px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground sm:inline-block"
          >
            Sign in
          </a>
          <a
            href="#cta"
            className="inline-flex items-center rounded-md bg-foreground px-3.5 py-1.5 text-sm font-medium text-background transition hover:bg-foreground/90"
          >
            Get API key
          </a>
        </div>
      </div>
    </header>
  );
}
