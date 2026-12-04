// Registers NaijaGlowHub's capabilities with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the
// names in "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps the same capability implementation the site's own
// assistant uses (src/lib/capabilities.mjs, published at /lib/capabilities.mjs),
// fed by the same published data (/catalogue.json and /faq.json — the build
// copies them from src/data, the single source of truth). One implementation,
// two front doors: the chat panel on the page, and any agent calling through
// the runtime or the bridge.
import { createCapabilities } from './lib/capabilities.mjs'

let capabilitiesPromise = null

function loadCapabilities() {
  if (!capabilitiesPromise) {
    capabilitiesPromise = (async () => {
      const base = new URL('./', import.meta.url)
      const [catalogue, faq] = await Promise.all([
        fetch(new URL('catalogue.json', base)).then((r) => {
          if (!r.ok) throw new Error('Could not load the published catalogue.')
          return r.json()
        }),
        fetch(new URL('faq.json', base)).then((r) => {
          if (!r.ok) throw new Error('Could not load the published FAQ data.')
          return r.json()
        }),
      ])
      return createCapabilities({ catalogue, faq })
    })()
  }
  return capabilitiesPromise
}

const PRODUCT_IDS = [
  'glowpot',
  'folding-washing-machine',
  'glowblend-pro',
  'solar-ready-iron',
  'electric-rice-cooker',
  'glowwarm-lunch-box',
  'multifunctional-baby-bag',
]

export function registerActions(actions) {
  actions.register({
    name: 'answer_product_question',
    description:
      "Answer a question about the store using only the store's published catalogue and FAQ data: a product's price, what it does and who it suits, or how ordering, delivery, contact and payment work. Questions the published data cannot answer come back as unanswerable, with the store's WhatsApp number for the visitor.",
    effect: 'read',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['question'],
      properties: {
        question: { type: 'string', description: 'The question to answer from the catalogue and FAQ data.' },
        productId: {
          type: 'string',
          enum: PRODUCT_IDS,
          description: 'Optional catalogue product id, when the question is about one specific product.',
        },
      },
    },
    execute: async (args) => (await loadCapabilities()).answerProductQuestion(args),
  })

  actions.register({
    name: 'compare_products',
    description:
      'Compare two catalogue products using only their listed attributes: name, listed description and price. If the listed attributes do not differentiate the products on the dimension asked about, the comparison says so plainly.',
    effect: 'read',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['productIdA', 'productIdB'],
      properties: {
        productIdA: { type: 'string', enum: PRODUCT_IDS, description: 'Catalogue id of the first product.' },
        productIdB: { type: 'string', enum: PRODUCT_IDS, description: 'Catalogue id of the second product.' },
        dimension: {
          type: 'string',
          description: 'Optional aspect to compare on, for example price or what the product is used for.',
        },
      },
    },
    execute: async (args) => (await loadCapabilities()).compareProducts(args),
  })

  actions.register({
    name: 'build_order_intent',
    description:
      'Build an order intent from catalogue items and quantities. Returns a human-readable order summary (listed catalogue prices only) and a prefilled WhatsApp message link. This never places or confirms an order and never takes payment; the business confirms the order on WhatsApp.',
    effect: 'write',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['productId', 'qty'],
            properties: {
              productId: { type: 'string', enum: PRODUCT_IDS, description: 'Catalogue id of the product.' },
              qty: { type: 'integer', minimum: 1, maximum: 99, description: 'Quantity, a positive integer.' },
            },
          },
        },
        customerName: { type: 'string', maxLength: 80, description: 'Optional customer name to include in the WhatsApp message.' },
        notes: { type: 'string', maxLength: 300, description: 'Optional notes to include in the WhatsApp message.' },
      },
    },
    execute: async (args) => (await loadCapabilities()).buildOrderIntent(args),
  })

  actions.register({
    name: 'build_preorder_request',
    description:
      'Build a pre-order request for a home appliance that is NOT in the online catalogue. Returns a prefilled WhatsApp message link asking the business to confirm the price and how long the pre-order will take. The online catalogue is the priced range; this action never quotes a price and never promises availability — the business confirms both on WhatsApp.',
    effect: 'write',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['item'],
      properties: {
        item: {
          type: 'string',
          minLength: 1,
          maxLength: 200,
          description: 'Description of the item the visitor wants to pre-order, in their own words.',
        },
      },
    },
    execute: async (args) => (await loadCapabilities()).buildPreorderRequest(args),
  })
}
