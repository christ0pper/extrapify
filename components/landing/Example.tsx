import { CodeBlock } from "../CodeBlock";

const request = `POST /v1/extract
{
  "url": "https://www.apple.com/iphone-15-pro/",
  "schema": {
    "product_name": "string",
    "starting_price_usd": "number",
    "colors": ["string"],
    "key_features": [{
      "title": "string",
      "description": "string"
    }]
  }
}`;

const response = `{
  "extracted": {
    "product_name": "iPhone 15 Pro",
    "starting_price_usd": 999,
    "colors": [
      "Natural Titanium",
      "Blue Titanium",
      "White Titanium",
      "Black Titanium"
    ],
    "key_features": [
      {
        "title": "Titanium design",
        "description": "Strong, light, and Pro."
      },
      {
        "title": "A17 Pro chip",
        "description": "Console-class graphics."
      }
    ]
  },
  "confidence": 0.97,
  "tokens_used": 1840
}`;

export function Example() {
  return (
    <section id="example" className="relative py-24 md:py-32">
      <div className="container">
        <div className="mx-auto max-w-2xl text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">Request → Response</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            What you send. What you get.
          </h2>
          <p className="mt-4 text-muted-foreground">
            A real round-trip. The response shape always matches your schema — guaranteed.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          <div>
            <div className="mb-3 flex items-center gap-2 px-1">
              <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-medium text-primary">
                REQUEST
              </span>
              <span className="font-mono text-xs text-muted-foreground">application/json</span>
            </div>
            <CodeBlock code={request} lang="json" filename="POST /v1/extract" />
          </div>

          <div>
            <div className="mb-3 flex items-center gap-2 px-1">
              <span className="rounded-md border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[11px] font-medium text-accent">
                RESPONSE
              </span>
              <span className="font-mono text-xs text-muted-foreground">200 OK · 412ms</span>
            </div>
            <CodeBlock code={response} lang="json" filename="response.json" />
          </div>
        </div>
      </div>
    </section>
  );
}
