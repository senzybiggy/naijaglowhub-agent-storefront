# NaijaGlowHub — Agent Storefront

An **agentic storefront** for NaijaGlowHub, a real Nigerian home-appliances
business: a shop that people can browse and ask questions of, and that other
agents can discover, query and shop at through a published agent network.
Orders close on WhatsApp — the business's real ordering channel
(0802 509 1054).

Built for the **Open Agentic Web Challenge** (Cognizant, with Cognizant AI
Lab, MIT Media Lab NANDA, Mozilla Otari, AWS), following the open agentic
web spec. Solo entry.

- **Build window:** 16–24 Dec 2026 (groundwork scaffold + data layer laid
  down 4 Dec 2026)
- **Submission target:** ~24 Dec 2026
- **Hard deadline:** Mon 11 Jan 2027, 17:00 WAT
- **Full build spec:**
  `~/workspace/goals/open-agentic-web-and-twilio-hackathons/files/oaw-naijaglowhub-storefront-scope.md`
  (concept, spec-compliance checklist, architecture, milestones, demo plan,
  submission checklist)

## Status

**Live:** https://naijaglowhub-agent-storefront.vercel.app

Milestone A done (4 Dec 2026): the storefront core is built — catalogue grid,
per-product detail views and the FAQ section, all rendered from the data
layer — and the published agent artifacts are reconciled to the live spec
(MVP Profile 0.3, 18 Nov 2026; see `SPEC_NOTES.md` for the gap analysis).

Milestone B done (4 Dec 2026): the declared capabilities are real. A
deterministic, no-key assistant runs in the browser (chat panel: product
Q&A, two-product comparison, order intent → prefilled WhatsApp link), backed
by one capability implementation (`src/lib/capabilities.mjs`) that also powers
the compare view on the home page and the published site actions. The
manifest's `actions` block is live: `site-actions.js` registers the three
capabilities with a minimal in-page runtime (`public/runtime/`), and
`bridge/action-bridge.html` serves them to visiting agents over
`postMessage`. The runtime is a minimal bridge rather than the spec's
nsDeploy engine — the reasons are documented in `SPEC_NOTES.md` (Gap 3).
All published JSON artifacts are served with CORS headers (Gap 6).

Two-lane update (4 Dec 2026): the business's real model is two lanes — the
online catalogue is the *priced range*, and for anything else home-related
the shop takes pre-orders, confirming the price and how long it will take
itself on WhatsApp and taking the order there. The storefront now models
both. A fourth capability, `build_preorder_request`, builds a prefilled
WhatsApp pre-order request for an unlisted item (never a price, never an
availability promise); the assistant offers it whenever a visitor asks
about something the catalogue does not list, a "Don't see it? Pre-order
it." section on the home page offers the same builder, and the capability
is declared across the manifest, the network definition and the site
actions like the other three. See `SPEC_NOTES.md` (Gap 7). (The lane
shipped first as "sourcing"; Dammy corrected the model to pre-order the
same day, and the rename followed.)
Still to come: the "For agents" view.

## Data layer (single source of truth)

| File | Contents |
|---|---|
| `src/data/catalogue.json` | The 7 products — id, name, price (₦), descriptions, keywords. Every product answer comes from this file only; prices are never hard-coded elsewhere. Full range checked against the live NaijaGlowHub collection page on 4 Dec 2026. |
| `src/data/faq.json` | Approved non-product answers: ordering, delivery, contact, payment, and the pre-order lane ("Can you get something that is not listed?"). Wording is fixed and reviewed in advance. |
| `public/agent-manifest.json` | The site manifest per the open agentic web spec (MVP Profile 0.3): the published network, its front agent, router metadata and peer policy. |
| `public/naijaglowhub.network.json` | The resolved network definition (Neuro SAN data model, JSON serialization): front agent `storefront_assistant` plus the four capability agents. |
| `public/agent-network.json` | A spec-vocabulary index of the two canonical artifacts above, with a capability summary. |
| `public/links.json`, `public/agent-mcp.json` | The spec's peer link map (empty — peer policy is closed) and MCP facade descriptor (unavailable on a static bundle). |
| `src/lib/capabilities.mjs` | The one capability implementation: grounded Q&A, comparison, order intent, pre-order requests, and the deterministic assistant brain. Used by the chat panel, the compare view, the pre-order section, and the published site actions (the build publishes it at `/lib/capabilities.mjs`). |
| `public/site-actions.js` | Registers the four capabilities as site actions per the spec's actions contract, against the published `/catalogue.json` + `/faq.json`. |
| `public/runtime/` | A minimal original runtime: loads the manifest's actions module, validates arguments against the action schemas, and offers the actions as `website_<name>` tools in the page and across the bridge. |
| `public/bridge/action-bridge.html` | The bridge page named in the manifest: serves the registered actions to a parent window over `postMessage`. |
| `/catalogue.json`, `/faq.json` (built) | The data files, published at the site root by a Vite plugin from `src/data` — never edited separately. |

## Guardrails (non-negotiable)

- **Delivery wording:** the only approved sentence, on every surface, is
  *"Delivery is arranged and confirmed when you order on WhatsApp."*
  No delivery cost, fee or timeline claim may appear anywhere in this
  project — copy, data, assistant answers, README, submission text or demo.
- **Grounding:** the assistant answers only from `catalogue.json` and
  `faq.json`. No invented products, prices, specs or terms; anything outside
  the data is deflected to WhatsApp.
- **Pre-order honesty:** the pre-order lane never quotes a price and never
  promises availability for an unlisted item. The request asks the shop to
  confirm the price and how long it will take; the shop's confirmation on
  WhatsApp is the only place a pre-order item gets a price.
- **Orders:** the site builds order *intents* and hands off to WhatsApp. It
  never places, confirms or takes payment for an order.

## Run it

```bash
npm install
npm run dev      # local development
npm run build    # type-check + production build
```

## Licence

MIT — see `LICENSE`.
