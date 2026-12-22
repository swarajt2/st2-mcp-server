# st2-mcp-server

[![npm](https://img.shields.io/npm/v/st2-mcp-server.svg)](https://www.npmjs.com/package/st2-mcp-server) [![M8ven Score](https://m8ven.ai/badge/mcp/swarajt2-st2-mcp-server-khmam8?v=8e113617bb36a2549eb95040bf0a570c)](https://m8ven.ai/mcp/swarajt2-st2-mcp-server-khmam8?s=readme&mp=tqfvo0.PXYUfjdPU6rwdVCk4wVNK4)

A **zero-dependency Node.js Model Context Protocol (MCP) server** (`stdio` + `npx`) exposing **15 AI-ready tools** backed by ST2's **5 live Apify Actors** (bulk workloads) and **3 live RapidAPI Edge Workers** (low-latency real-time calls).

- **Zero npm runtime dependencies** — pure Node.js `>=18` (`fetch`, `node:readline`).
- **Two complementary execution tiers:**
  - **Apify Actors (`APIFY_TOKEN`)** — batch/bulk crawling, multi-page sitemap extraction, B2B lead enrichment, SEO audits, and GSTIN/PAN/IFSC verification.
  - **RapidAPI Edge Workers (`RAPIDAPI_KEY`)** — sub-second single-item lookups for CleanMD, MailGuard, and IndiaBiz.
- **Registry-ready** — includes `server.json` (Official MCP Registry schema) and `glama.json`.

---

## Quick Start (`npx`)

```bash
npx -y st2-mcp-server
```

Or run directly from GitHub:

```bash
npx -y github:swarajt2/st2-mcp-server
```

Set either or both environment variables depending on which tools you want to call:
- `APIFY_TOKEN` — Apify API token ([apify.com](https://apify.com))
- `RAPIDAPI_KEY` — RapidAPI key ([ST2 Micro-APIs](https://swarajt2.github.io/micro-apis/))

---

## Client Setup

### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "st2-tools": {
      "command": "npx",
      "args": ["-y", "st2-mcp-server"],
      "env": {
        "APIFY_TOKEN": "apify_api_xxx",
        "RAPIDAPI_KEY": "your_rapidapi_key"
      }
    }
  }
}
```

### Cursor

Add to `~/.cursor/mcp.json` or `.cursor/mcp.json` in your project:

```json
{
  "mcpServers": {
    "st2-tools": {
      "command": "npx",
      "args": ["-y", "st2-mcp-server"],
      "env": {
        "APIFY_TOKEN": "apify_api_xxx",
        "RAPIDAPI_KEY": "your_rapidapi_key"
      }
    }
  }
}
```

### VS Code (Copilot / MCP)

Add to `.vscode/mcp.json`:

```json
{
  "servers": {
    "st2-tools": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "st2-mcp-server"],
      "env": {
        "APIFY_TOKEN": "${input:apify_token}",
        "RAPIDAPI_KEY": "${input:rapidapi_key}"
      }
    }
  }
}
```

---

## Available Tools (15)

### 1. Bulk Apify Actors (`APIFY_TOKEN`)

| Tool | Apify Actor | Description |
|---|---|---|
| `apify_website_to_llm_markdown` | `swarajt2/st2-website-to-llm-markdown` | Crawl URLs or `sitemap.xml` to clean LLM Markdown, token counts, JSON-LD & `llms.txt` audit |
| `apify_email_domain_enricher` | `swarajt2/st2-email-domain-enricher` | Bulk email/domain hygiene: syntax, typos, disposable flags, live MX/SPF/DMARC & 0–100 score |
| `apify_website_contact_tech_enricher` | `swarajt2/st2-website-contact-tech-enricher` | Extract emails, phones, social profiles, 30+ tech stack signals & MX mail provider |
| `apify_indiabiz_bulk_validator` | `swarajt2/st2-indiabiz-bulk-validator` | Bulk Mod-36 GSTIN checksum, PAN entity decode & live RBI IFSC branch lookup |
| `apify_bulk_seo_auditor` | `swarajt2/st2-bulk-seo-meta-schema-auditor` | Audit up to 500 URLs or sitemaps for 0–100 SEO score, meta, headings, OpenGraph & JSON-LD |

### 2. Real-Time RapidAPI Edge Workers (`RAPIDAPI_KEY`)

| Tool | Worker | Endpoint | Description |
|---|---|---|---|
| `cleanmd_extract` | CleanMD | `POST /v1/extract` | URL → clean Markdown, OpenGraph, JSON-LD & token estimate |
| `cleanmd_ai_readiness` | CleanMD | `GET /v1/ai-readiness` | Audit `llms.txt`, `robots.txt` AI bots (`GPTBot`, `ClaudeBot`) & `sitemap.xml` |
| `mailguard_verify_email` | MailGuard | `GET /v1/verify` | Real-time single email deliverability score & MX/SPF/DMARC check |
| `mailguard_verify_batch` | MailGuard | `POST /v1/verify-batch` | Verify up to 50 emails in one call |
| `mailguard_domain_health` | MailGuard | `GET /v1/domain-health` | Domain MX, SPF, DMARC & mail provider audit |
| `indiabiz_validate_gstin` | IndiaBiz | `GET /v1/gstin` | Mod-36 GSTIN checksum, state decode & PAN entity type |
| `indiabiz_validate_pan` | IndiaBiz | `GET /v1/pan` | PAN format check & entity classification |
| `indiabiz_lookup_ifsc` | IndiaBiz | `GET /v1/ifsc` | Live RBI IFSC branch, MICR & NEFT/RTGS/IMPS/UPI flags |
| `indiabiz_gst_calc` | IndiaBiz | `GET /v1/gst-calc` | Exact intra-state CGST/SGST vs inter-state IGST calculation |
| `indiabiz_upi_uri` | IndiaBiz | `GET /v1/upi-uri` | Validate VPA & generate NPCI `upi://pay` payment URI |

---

## Development & Verification

```bash
npm run check
printf '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"smoke","version":"1.0"}}}\n{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}\n' | node ./src/index.js
```

## License

MIT — built and maintained by [ST2](https://swarajt2.github.io/).

<!-- st2-ecosystem:start -->
## More ST2 Developer Tools

| Type | Tools |
|---|---|
| **Browser extensions** (Edge & Firefox) | PromptDock ([Edge](https://microsoftedge.microsoft.com/addons/detail/nfgkopkjmboiffohpddemnkimbmnpfcb) · [Firefox](https://addons.mozilla.org/addon/promptdock-ai-vault/)) · TableSnap ([Edge](https://microsoftedge.microsoft.com/addons/detail/afjfbdhdcgolnfhimcklifaihhidoofo) · [Firefox](https://addons.mozilla.org/addon/tablesnap-local-exporter/)) |
| **npm packages** | [st2-mcp-server](https://www.npmjs.com/package/st2-mcp-server) · [st2-dev-cli](https://www.npmjs.com/package/st2-dev-cli) |
| **Apify Actors** | [Website → LLM Markdown](https://apify.com/swarajt2/st2-website-to-llm-markdown) · [Email & Domain Enricher](https://apify.com/swarajt2/st2-email-domain-enricher) · [Contact & Tech Enricher](https://apify.com/swarajt2/st2-website-contact-tech-enricher) · [India GSTIN/PAN/IFSC Validator](https://apify.com/swarajt2/st2-indiabiz-bulk-validator) · [SEO Meta & Schema Auditor](https://apify.com/swarajt2/st2-bulk-seo-meta-schema-auditor) |
| **RapidAPI** | [CleanMD](https://rapidapi.com/Swaraj--Gx_iIxN-/api/cleanmd-website-to-llm-markdown) · [IndiaBiz](https://rapidapi.com/Swaraj--Gx_iIxN-/api/indiabiz-gstin-pan-ifsc-upi-utility) · [MailGuard](https://rapidapi.com/Swaraj--Gx_iIxN-/api/mailguard-email-domain-hygiene) |
| **Guides** | [Guides & Solutions](https://swarajt2.github.io/solutions/) · [ST2 Studio Hub](https://swarajt2.github.io/) |
<!-- st2-ecosystem:end -->
