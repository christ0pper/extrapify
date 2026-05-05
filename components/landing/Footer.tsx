import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border/60">
      <div className="container flex flex-col items-start justify-between gap-8 py-12 md:flex-row md:items-center">
        <div>
          <Link href="/" className="flex items-center gap-2">
            <span className="font-semibold">Extrapify</span>
          </Link>
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">
            Structured JSON from any webpage. Built for developers.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <Link
            href="/docs"
            className="text-sm text-muted-foreground transition hover:text-foreground"
          >
            Docs
          </Link>
          <Link
            href="/#pricing"
            className="text-sm text-muted-foreground transition hover:text-foreground"
          >
            Pricing
          </Link>
          <Link
            href="/terms"
            className="text-sm text-muted-foreground transition hover:text-foreground"
          >
            Terms
          </Link>
          <a
            href="mailto:contact@extrapify.com"
            className="text-sm text-muted-foreground transition hover:text-foreground"
          >
            Contact
          </a>
        </nav>
      </div>

      <div className="border-t border-border/60">
        <div className="container flex flex-col items-start justify-between gap-2 py-5 font-mono text-xs text-muted-foreground md:flex-row md:items-center">
          <span>&copy; {new Date().getFullYear()} Extrapify, Inc.</span>
          <a
            href="mailto:contact@extrapify.com"
            className="text-sm text-muted-foreground transition hover:text-foreground"
          >
            contact@extrapify.com
          </a>
        </div>
      </div>
    </footer>
  );
}
