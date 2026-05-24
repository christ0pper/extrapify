# Extrapify Demo Workflows

## Workflow 1: research agent enrichment

1. Agent finds a public page worth analyzing.
2. Agent calls `extract_structured_data` with an article or company schema.
3. Extrapify returns structured web context plus confidence and token usage.
4. Agent stores the normalized result for retrieval, ranking, or summarization.

Example tool input:

```json
{
  "url": "https://example.com/company",
  "mode": "auto",
  "schema": {
    "company_name": "string",
    "description": "string",
    "headquarters": "string",
    "website": "url"
  }
}
```

## Workflow 2: monitoring pipeline

1. Scheduler enumerates monitored URLs.
2. Background worker calls Extrapify directly or through MCP.
3. Structured records are diffed against previous snapshots.
4. Downstream systems alert on meaningful changes.

## Workflow 3: human-in-the-loop review

1. Operator submits a source URL and schema.
2. Extrapify returns typed JSON with confidence.
3. Low-confidence results are reviewed before persistence.
4. Approved output is committed to the destination system.

## Workflow 4: MCP-powered analyst assistant

1. Claude Desktop discovers `extract_structured_data`.
2. Analyst asks for a structured summary of a public webpage.
3. MCP forwards the request into Extrapify.
4. Claude receives normalized JSON instead of raw page markup.
