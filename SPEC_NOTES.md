# SPEC NOTES — Open Agentic Web reconciliation

Written 4 Dec 2026, Milestone A (spec reconciliation + storefront core).
Sources re-read live on 4 Dec 2026:

- Devpost challenge page: https://cognizant-agenticweb.devpost.com/
  (submission requirements confirmed unchanged from the 4 Dec verified scope:
  public site URL containing a conforming `.json`, a `runtime` file, an
  interaction interface, optional LLM/key config UI; text description;
  <2-min entrant-narrated public YouTube video; screenshots.)
- Spec: "Minimum Viable Specification for a Worldwide Agentic Web",
  **MVP Profile 0.3, 18 November 2026** — `docs/worldwide_agentic_web_mvp_spec.md`
  in https://github.com/cognizant-ai-labs/agentic-web
  (repo HEAD at fetch time: commit `c670081`).
- Reference implementation shape: the spec repo's agentified examples
  (`examples/marrow_point_pizza_agentified`, `examples/guesthouse_agentified`)
  and the nsDeploy runtime they ship.

The build spec's 13-point checklist
(`~/workspace/goals/open-agentic-web-and-twilio-hackathons/files/oaw-naijaglowhub-storefront-scope.md` §3)
was written before this re-read. Gaps found between the checklist and the live
spec, and how each was resolved:

## Gap 1 — The published `.json` is not one file, and is not named `agent-network.json`

Checklist #3 assumed a single `agent-network.json` at the site root describing
the network. The spec (§3.3, "Minimum Public Files") instead requires:

- `agent-manifest.json` at the site base — the manifest: one or more networks,
  each with `name`, `front_man` and `hocon`; plus site-level LLM router
  metadata, peer policy, and optional brand / MCP / linking / deployment /
  action / theme metadata.
- The resolved network definition — a separate data-only document conforming
  to the Neuro SAN agent-network schema, serialized as JSON for browser
  loading (JSON is a valid HOCON serialization). The reference convention is
  `<network>.network.json`; the manifest's `hocon` field declares the actual
  location.
- `links.json` — the publisher's peer-network link map
  (`{ "version": 1, "networks": { ... } }`).
- `agent-mcp.json` — the MCP facade descriptor the reference examples publish
  alongside the manifest.

**Resolution:** all four are now published in `public/`:
`agent-manifest.json`, `naijaglowhub.network.json`, `links.json`,
`agent-mcp.json`. `public/agent-network.json` is retained at its original path
but rewritten as a spec-vocabulary index that points at the canonical
artifacts — no stub language, nothing advertised that is not published.

## Gap 2 — Capability declarations follow the Neuro SAN data model, not free text

The stub declared capabilities as free-text input/output strings. The spec
(§2) requires the network definition to preserve the Neuro SAN data model:
agents live under `tools[]`, each with a unique `name`, a `function` block
(`description` + JSON Schema `parameters`; structured outputs should also
declare schemas), `instructions`, and a `tools` list of agents/capabilities it
may call. The manifest names the network's entry point as `front_man`.

**Resolution:** `naijaglowhub.network.json` is written in that model — front
agent `storefront_assistant` delegating to three internal agents
(`answer_product_question`, `compare_products`, `build_order_intent`) whose
function schemas carry exactly the inputs the build spec defined for the three
capabilities. The front agent's published instructions encode the project's
grounding rules (facts only from capability results; prices quoted exactly as
listed) and the delivery wording rule, in the approved positive form only.

## Gap 3 — The "runtime file" is a runtime bundle plus registration files (resolved in Milestone B — minimal bridge)

Checklist #4 speaks of "a `runtime` file". In the reference implementation the
runtime is the nsDeploy browser engine published as a `runtime/` folder,
accompanied by a `bridge/` page and a `site-actions.js` module that registers
the site's capabilities as actions. The manifest declares those in an
`actions` block (`{ version, module, bridge, agentTools }`), and the runtime
offers the registered actions to the model as `website_*` tools.

**Resolution (Milestone B, 4 Dec 2026):** the manifest now publishes the
`actions` block — `{ version: 1, module: "./site-actions.js", bridge:
"./bridge/action-bridge.html", agentTools: [answer_product_question,
compare_products, build_order_intent] }` — and every file and action it names
exists and works. `public/site-actions.js` follows the reference module
contract exactly (it exports `registerActions(registry)`; each action carries
`name`, `description`, `effect`, a JSON Schema `inputSchema`, and `execute`),
and its actions wrap the same capability implementation the site's own
assistant uses (`src/lib/capabilities.mjs`, published at
`/lib/capabilities.mjs`), fed by the same published data (`/catalogue.json`,
`/faq.json`, copied from `src/data` at build time by a Vite plugin). One
implementation, two front doors.

**The runtime itself is a minimal bridge, not the vendored nsDeploy engine —
deliberately.** The reference runtime (~2 MB across `runtime/`) is an
LLM-execution engine: it runs a network by calling an LLM router (Otari /
visitor BYOK), renders its own chat UI, and assumes a hand-written page built
around its globals. Three honest problems with vendoring it here:

1. **It is inert in this site's default mode.** With no visitor-supplied key
   it cannot execute anything, so the published actions contract would point
   at machinery that does nothing for the default (judge-facing) experience,
   while the spec's point is that declared capabilities exist and work.
2. **It does not fit this build.** The examples are standalone pages the
   runtime owns end to end; this storefront is a React/Vite app with its own
   assistant. Bolting the engine on would mean publishing a large, unverified
   code path alongside the verified one.
3. **Verification.** This project does not advertise what it has not run.
   The whole vendored engine's behaviour (sandbox workers, remote peer
   calls, MCP client) cannot be exercised in this milestone; the minimal
   bridge can be, and was (registry, schema validation, all three actions,
   locally and against the live deployment).

So `public/runtime/index.js` is an original, minimal implementation of the
part of the contract this static site can honestly keep: load the manifest's
actions module, collect registrations, validate arguments against each
action's schema, execute, and offer the actions as `website_<name>` tools —
in the page (`window.NaijaGlowHubAgentRuntime`, booted by
`public/runtime/boot.js`) and across `bridge/action-bridge.html`, which
serves them to a parent window over `postMessage`. It is MIT-licensed like
the rest of this project's own code. If a future milestone adds a BYOK LLM
mode, swapping this bridge for the full nsDeploy engine is the natural
upgrade path, and the site-actions module will not need to change.

## Gap 4 — Manifest metadata the checklist never mentioned

The checklist did not anticipate: `llm_router` (default + BYOK router
metadata), `allowed_peers` / `peer_policy`, `linking` exports, the
`deployment` block, `theme`, or per-network `sample_queries`.

**Resolution:** all are published in `agent-manifest.json`. Peer policy is
**closed** with no allowed peers — this network calls no other sites, which
the spec fully supports (conformance does not require cross-origin linking).
Brand theme primary is the storefront green `#0a3d2a`.

## Gap 5 — Inference model: spec routers vs. the project's no-key default

The spec's third tenet is pluggable inference: a site MAY publish a default
router/model and MAY offer visitor BYOK; credentials stay in the visitor's
browser. The build spec (§5.3) plans a deterministic no-key mode as the
default UX with optional BYO-key LLM mode. These reconcile as follows: the
published network is LLM-shaped per the spec, with router metadata pointing at
the reference runtime's OpenAI-compatible Otari endpoint as the BYOK router,
and a model hint (`alibaba/qwen3.8-flash`, the reference examples' tested
model) in the network definition. **No publisher-funded router or key is
claimed, and no Otari account is used** (checklist #13 stands). The
deterministic no-key assistant remains the site's default interface in the
runtime milestone and does not depend on any LLM call.

## Gap 6 — CORS on the public artifacts (deployment milestone)

Spec §3.4: public agent artifacts fetched cross-origin must be served with
CORS headers permitting the retrieval. Same-origin hosting needs none.

**Resolution (Milestone B, 4 Dec 2026):** done. The site is deployed on
Vercel (project `naijaglowhub-agent-storefront`) at
https://naijaglowhub-agent-storefront.vercel.app and `vercel.json` sets
`Access-Control-Allow-Origin: *` with `Access-Control-Allow-Methods: GET,
OPTIONS` on `/agent-manifest.json`, `/naijaglowhub.network.json`,
`/links.json`, `/agent-mcp.json`, `/agent-network.json`, `/catalogue.json`
and `/faq.json`. Verified live after deployment: every artifact returns
HTTP 200 with those headers, and the runtime/site-actions files downloaded
from the live URL pass the same action-contract checks as the local build.
Note: the new Vercel project had SSO deployment protection enabled by
default (`all_except_custom_domains`); it was disabled on the project,
without which the public artifacts would sit behind a Vercel login.

## Gap 7 — The shop's real model is two lanes, not one catalogue (post-Milestone B, 4 Dec 2026)

The build spec modelled the store as a fixed catalogue: listed items get
answers, everything else gets a decline. Dammy corrected this on 4 Dec 2026:
the listed range is only what is priced online — the business covers a wide
range of home appliances, and a customer who doesn't see what they need can
pre-order it; the team confirms the price and how long it will take on
WhatsApp and takes the order. A storefront that flatly declines every
unlisted item misrepresents the business; one that quotes prices for
unlisted items would be inventing them. (The lane shipped first under the
name "sourcing"; Dammy corrected the model to pre-order the same day, and
the lane was renamed end to end to match.)

**Resolution:** the storefront now models both lanes, in every layer:

- **Listed lane (unchanged):** the seven catalogue products — grounded Q&A
  (`answer_product_question`), comparison (`compare_products`) and order
  intent (`build_order_intent`) behave exactly as before.
- **Pre-order lane (new):** a fourth capability, `build_preorder_request`
  (input: an item description; output: a prefilled WhatsApp link + message —
  "Hello NaijaGlowHub, I'd like to pre-order: <item>. Please confirm the
  price and how long it will take."). It is implemented in the same
  capability core (`src/lib/capabilities.mjs`), registered in
  `public/site-actions.js`, declared in the manifest's `actions.agentTools`
  and as a fourth tool in the network definition, where the front agent's
  instructions route unlisted home appliances to it. The assistant attaches
  the pre-order action whenever a message names an item no catalogue
  product matches, and a "Don't see it? Pre-order it." section on the page
  offers the same request builder to visitors who never open the chat. A
  new FAQ entry ("Can you get something that is not listed?") states the
  model in the FAQ's own voice.
- **Honesty rules for the lane:** a pre-order request never carries a price
  and never promises availability — the message itself asks the shop to
  confirm the price and how long it will take, and every surface repeats
  that confirmation is the shop's. Extraction of the item name is
  deliberately conservative (pre-order-shaped phrasings or a bare item
  phrase, only on paths where no catalogue product matched), so
  listed-item behaviour — including the spec-trap declines for listed
  products — is untouched. The sourcing version was verified with the
  grounding suite (all listed prices, the exact delivery sentence, order
  totals and comparison rows unchanged; "Do you sell generators?" returned
  the lane's offer with no price and no availability claim); the pre-order
  rename changes wording only and is queued for the same check run.

## Confirmed non-gaps

- Checklist #1, #2 (with Gap 1–4 corrections), #7 (MIT licence — added this
  milestone), #8, #10, #11, #12, #13 match the live Devpost page and rules as
  re-read today.
- The spec defines no `/.well-known/` requirement for conformance in this
  profile (`.well-known/nsdeploy/` is optional discovery metadata; the
  reference examples publish it, we may add it with the runtime milestone).
- Network naming: our network is `naijaglowhub_storefront`, front agent
  `storefront_assistant`, manifest at the site root — consistent with the
  spec's peer-resolution convention (site base + `agent-manifest.json`).
