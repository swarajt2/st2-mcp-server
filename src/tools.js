/**
 * Tool definitions and HTTP dispatchers for ST2's 5 Apify Actors and 3 RapidAPI Workers.
 */

const APIFY_BASE = 'https://api.apify.com/v2';

const RAPIDAPI_HOSTS = {
  cleanmd: 'cleanmd-website-to-llm-markdown.p.rapidapi.com',
  mailguard: 'mailguard-email-domain-hygiene.p.rapidapi.com',
  indiabiz: 'indiabiz-gstin-pan-ifsc-upi-utility.p.rapidapi.com',
};

/**
 * Execute an HTTP JSON request with timeout and descriptive error reporting.
 * @param {string} url
 * @param {RequestInit} init
 * @param {number} timeoutMs
 * @returns {Promise<unknown>}
 */
async function fetchJson(url, init = {}, timeoutMs = 120000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let parsed;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = text;
    }
    if (!res.ok) {
      const detail = typeof parsed === 'string' ? parsed : JSON.stringify(parsed);
      throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}: ${detail.slice(0, 400)}`);
    }
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Run an Apify Actor synchronously and return its dataset items.
 * @param {string} actorId
 * @param {Record<string, unknown>} input
 * @returns {Promise<unknown>}
 */
async function runApifyActor(actorId, input) {
  const token = process.env.APIFY_TOKEN?.trim();
  if (!token) {
    throw new Error('Missing APIFY_TOKEN environment variable required for Apify Actor tools.');
  }
  const url = `${APIFY_BASE}/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?clean=true`;
  return fetchJson(
    url,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input ?? {}),
    },
    180000,
  );
}

/**
 * Call one of ST2's 3 RapidAPI Edge Micro-APIs.
 * @param {'cleanmd' | 'mailguard' | 'indiabiz'} workerKey
 * @param {string} path
 * @param {{ method?: 'GET' | 'POST', query?: Record<string, unknown>, body?: Record<string, unknown> }} options
 * @returns {Promise<unknown>}
 */
async function callRapidApi(workerKey, path, { method = 'GET', query, body } = {}) {
  const apiKey = process.env.RAPIDAPI_KEY?.trim();
  if (!apiKey) {
    throw new Error('Missing RAPIDAPI_KEY environment variable required for RapidAPI tools.');
  }
  const host = RAPIDAPI_HOSTS[workerKey];
  const url = new URL(`https://${host}${path}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    }
  }
  const headers = {
    'X-RapidAPI-Key': apiKey,
    'X-RapidAPI-Host': host,
  };
  const init = { method, headers };
  if (method === 'POST') {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body ?? {});
  }
  return fetchJson(url.href, init, 30000);
}

const APIFY_TOOLS = [
  {
    name: 'apify_website_to_llm_markdown',
    actorId: 'swarajt2~st2-website-to-llm-markdown',
    description:
      'Bulk crawl webpages or sitemap.xml into clean LLM-ready Markdown with token estimates, JSON-LD, and llms.txt / AI-bot readiness audits (Apify Actor).',
    inputSchema: {
      type: 'object',
      properties: {
        startUrls: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of webpage or sitemap URLs to extract.',
        },
        crawlSitemap: { type: 'boolean', default: false, description: 'Auto-discover URLs from /sitemap.xml.' },
        maxPages: { type: 'integer', default: 25, minimum: 1, maximum: 500 },
        includeLinks: { type: 'boolean', default: false },
        includeAiReadiness: { type: 'boolean', default: true },
        maxCharsPerPage: { type: 'integer', default: 50000, minimum: 500, maximum: 200000 },
        concurrency: { type: 'integer', default: 5, minimum: 1, maximum: 20 },
      },
      required: ['startUrls'],
    },
    transformInput: (args) => ({
      ...args,
      startUrls: (args.startUrls || []).map((u) => (typeof u === 'string' ? { url: u } : u)),
    }),
  },
  {
    name: 'apify_email_domain_enricher',
    actorId: 'swarajt2~st2-email-domain-enricher',
    description:
      'Bulk verify email addresses & domains with syntax/typo checks, disposable/role flags, live MX/SPF/DMARC audits, mail provider detection, and 0-100 deliverability scores (Apify Actor).',
    inputSchema: {
      type: 'object',
      properties: {
        emails: { type: 'array', items: { type: 'string' }, description: 'Email addresses to verify.' },
        domains: { type: 'array', items: { type: 'string' }, description: 'Domains to audit for MX/SPF/DMARC.' },
        concurrency: { type: 'integer', default: 10, minimum: 1, maximum: 25 },
      },
    },
  },
  {
    name: 'apify_website_contact_tech_enricher',
    actorId: 'swarajt2~st2-website-contact-tech-enricher',
    description:
      'Enrich company websites in bulk with emails, phone numbers, LinkedIn/X/GitHub links, 30+ tech stack signatures, and live MX mail provider detection (Apify Actor).',
    inputSchema: {
      type: 'object',
      properties: {
        websites: { type: 'array', items: { type: 'string' }, description: 'Company URLs or domains to enrich.' },
        crawlContactPages: { type: 'boolean', default: true },
        checkMailProvider: { type: 'boolean', default: true },
        concurrency: { type: 'integer', default: 8, minimum: 1, maximum: 20 },
      },
      required: ['websites'],
    },
  },
  {
    name: 'apify_indiabiz_bulk_validator',
    actorId: 'swarajt2~st2-indiabiz-bulk-validator',
    description:
      'Bulk validate Indian GSTINs (official Mod-36 checksum), decode PAN entity types, and look up RBI IFSC bank branches (Apify Actor).',
    inputSchema: {
      type: 'object',
      properties: {
        gstins: { type: 'array', items: { type: 'string' }, description: '15-char Indian GSTINs to validate.' },
        pans: { type: 'array', items: { type: 'string' }, description: '10-char Indian PANs to decode.' },
        ifscs: { type: 'array', items: { type: 'string' }, description: '11-char RBI IFSC codes to look up.' },
        concurrency: { type: 'integer', default: 10, minimum: 1, maximum: 25 },
      },
    },
  },
  {
    name: 'apify_bulk_seo_auditor',
    actorId: 'swarajt2~st2-bulk-seo-meta-schema-auditor',
    description:
      'Audit up to 500 URLs or sitemap.xml for 0-100 SEO score, title/meta lengths, H1/H2 headings, canonicals, OpenGraph, JSON-LD schema, and image alt coverage (Apify Actor).',
    inputSchema: {
      type: 'object',
      properties: {
        urls: { type: 'array', items: { type: 'string' }, description: 'Webpage or sitemap.xml URLs to audit.' },
        expandSitemaps: { type: 'boolean', default: true },
        maxPages: { type: 'integer', default: 50, minimum: 1, maximum: 500 },
        concurrency: { type: 'integer', default: 8, minimum: 1, maximum: 20 },
      },
      required: ['urls'],
    },
  },
];

const RAPIDAPI_TOOLS = [
  {
    name: 'cleanmd_extract',
    worker: 'cleanmd',
    path: '/v1/extract',
    method: 'POST',
    description:
      'Extract clean LLM-ready Markdown, OpenGraph metadata, JSON-LD structured data, links, and estimated token count from a single URL (CleanMD RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Public webpage URL to extract.' },
        includeLinks: { type: 'boolean', default: true },
        maxChars: { type: 'integer', default: 50000 },
      },
      required: ['url'],
    },
    buildRequest: (args) => ({ body: args }),
  },
  {
    name: 'cleanmd_ai_readiness',
    worker: 'cleanmd',
    path: '/v1/ai-readiness',
    method: 'GET',
    description:
      'Check a website origin for /llms.txt, /robots.txt AI-crawler rules (GPTBot, ClaudeBot, PerplexityBot), and sitemap.xml (CleanMD RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Website URL or origin to audit.' },
      },
      required: ['url'],
    },
    buildRequest: (args) => ({ query: { url: args.url } }),
  },
  {
    name: 'mailguard_verify_email',
    worker: 'mailguard',
    path: '/v1/verify',
    method: 'GET',
    description:
      'Verify a single email address for syntax, typo suggestion, disposable/role flags, live MX/SPF/DMARC lookup, and 0-100 deliverability score (MailGuard RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        email: { type: 'string', description: 'Email address to verify.' },
      },
      required: ['email'],
    },
    buildRequest: (args) => ({ query: { email: args.email } }),
  },
  {
    name: 'mailguard_verify_batch',
    worker: 'mailguard',
    path: '/v1/verify-batch',
    method: 'POST',
    description: 'Verify up to 50 email addresses in a single real-time call (MailGuard RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        emails: {
          type: 'array',
          items: { type: 'string' },
          maxItems: 50,
          description: 'Up to 50 email addresses to verify.',
        },
      },
      required: ['emails'],
    },
    buildRequest: (args) => ({ body: { emails: args.emails } }),
  },
  {
    name: 'mailguard_domain_health',
    worker: 'mailguard',
    path: '/v1/domain-health',
    method: 'GET',
    description: 'Audit a domain for MX records, SPF policy, DMARC policy, mail provider, and email health score (MailGuard RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        domain: { type: 'string', description: 'Domain name to audit (e.g. stripe.com).' },
      },
      required: ['domain'],
    },
    buildRequest: (args) => ({ query: { domain: args.domain } }),
  },
  {
    name: 'indiabiz_validate_gstin',
    worker: 'indiabiz',
    path: '/v1/gstin',
    method: 'GET',
    description: 'Validate a 15-char Indian GSTIN with official Mod-36 checksum, state decode, and embedded PAN entity type (IndiaBiz RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        gstin: { type: 'string', description: '15-character Indian GSTIN.' },
      },
      required: ['gstin'],
    },
    buildRequest: (args) => ({ query: { gstin: args.gstin } }),
  },
  {
    name: 'indiabiz_validate_pan',
    worker: 'indiabiz',
    path: '/v1/pan',
    method: 'GET',
    description: 'Validate a 10-char Indian PAN and decode holder entity type (IndiaBiz RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        pan: { type: 'string', description: '10-character Indian PAN.' },
      },
      required: ['pan'],
    },
    buildRequest: (args) => ({ query: { pan: args.pan } }),
  },
  {
    name: 'indiabiz_lookup_ifsc',
    worker: 'indiabiz',
    path: '/v1/ifsc',
    method: 'GET',
    description: 'Look up Indian RBI IFSC bank branch details including MICR and NEFT/RTGS/IMPS/UPI support (IndiaBiz RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: '11-character RBI IFSC code (e.g. HDFC0000240).' },
      },
      required: ['code'],
    },
    buildRequest: (args) => ({ query: { code: args.code } }),
  },
  {
    name: 'indiabiz_gst_calc',
    worker: 'indiabiz',
    path: '/v1/gst-calc',
    method: 'GET',
    description: 'Calculate exact Indian CGST/SGST (intra-state) or IGST (inter-state) tax split rounded to paise (IndiaBiz RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        amount: { type: 'number', description: 'Invoice amount in INR.' },
        rate: { type: 'number', description: 'GST rate percentage (e.g. 5, 12, 18, 28).' },
        from_state: { type: 'string', description: '2-digit origin GST state code (e.g. 27).' },
        to_state: { type: 'string', description: '2-digit destination GST state code (e.g. 29).' },
        inclusive: { type: 'boolean', default: false, description: 'Treat amount as GST-inclusive.' },
      },
      required: ['amount', 'rate'],
    },
    buildRequest: (args) => ({ query: args }),
  },
  {
    name: 'indiabiz_upi_uri',
    worker: 'indiabiz',
    path: '/v1/upi-uri',
    method: 'GET',
    description: 'Validate a UPI VPA and generate an NPCI-compliant upi://pay payment link (IndiaBiz RapidAPI).',
    inputSchema: {
      type: 'object',
      properties: {
        pa: { type: 'string', description: 'Payee VPA (e.g. merchant@okhdfcbank).' },
        pn: { type: 'string', description: 'Payee display name.' },
        am: { type: 'number', description: 'Optional payment amount in INR.' },
        tn: { type: 'string', description: 'Optional transaction note.' },
      },
      required: ['pa', 'pn'],
    },
    buildRequest: (args) => ({ query: args }),
  },
];

const TOOL_MAP = new Map();

for (const tool of APIFY_TOOLS) {
  TOOL_MAP.set(tool.name, {
    definition: {
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    },
    execute: (args) => runApifyActor(tool.actorId, tool.transformInput ? tool.transformInput(args) : args),
  });
}

for (const tool of RAPIDAPI_TOOLS) {
  TOOL_MAP.set(tool.name, {
    definition: {
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    },
    execute: (args) => callRapidApi(tool.worker, tool.path, { method: tool.method, ...tool.buildRequest(args) }),
  });
}

export const TOOLS = Array.from(TOOL_MAP.values()).map((entry) => entry.definition);

/**
 * Invoke a registered MCP tool by name.
 * @param {string} name
 * @param {Record<string, unknown>} args
 * @returns {Promise<unknown>}
 */
export async function executeTool(name, args = {}) {
  const entry = TOOL_MAP.get(name);
  if (!entry) {
    throw new Error(`Unknown tool: ${name}`);
  }
  return entry.execute(args);
}
