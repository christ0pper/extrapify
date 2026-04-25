import { Braces, Github } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border/60">
      <div className="container flex flex-col items-start justify-between gap-8 py-12 md:flex-row md:items-center">
        <div>
          <a href="#" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-accent text-primary-foreground">
              <Braces className="h-3.5 w-3.5" strokeWidth={2.5} />
            </div>
            <span className="font-semibold">ExtractAPI</span>
          </a>
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">
            Structured JSON from any webpage. Built for developers.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <a href="#docs" className="text-sm text-muted-foreground transition hover:text-foreground">Docs</a>
          <a href="#pricing" className="text-sm text-muted-foreground transition hover:text-foreground">Pricing</a>
          <a href="#" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition hover:text-foreground">
            <Github className="h-4 w-4" />
            GitHub
          </a>
          <a href="mailto:hello@extractapi.dev" className="text-sm text-muted-foreground transition hover:text-foreground">
            Contact
          </a>
        </nav>
      </div>

      <div className="border-t border-border/60">
        <div className="container flex flex-col items-start justify-between gap-2 py-5 font-mono text-xs text-muted-foreground md:flex-row md:items-center">
          <span>© {new Date().getFullYear()} ExtractAPI, Inc.</span>
          <span>status: <span className="text-primary">● operational</span></span>
        </div>
      </div>
    </footer>
  );
}
