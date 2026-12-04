// NaijaGlowHub storefront capabilities — the single implementation behind the
// in-browser assistant, the compare view, and the published site actions
// (public/site-actions.js imports this same file from /lib/capabilities.mjs).
//
// The store runs two lanes, and this code models both honestly:
//   1. The listed lane — the online catalogue is the priced range. Product
//      answers, comparisons and order intents come only from the injected
//      data ({ catalogue, faq } — src/data/catalogue.json and
//      src/data/faq.json). Nothing is invented: no products, prices,
//      specifications, stock levels, delivery costs or timelines.
//   2. The pre-order lane — for anything else home-related, the store takes
//      pre-orders. buildPreorderRequest produces a prefilled WhatsApp
//      message naming the item; the store itself confirms the price and how
//      long it will take there, and takes the pre-order. This lane never
//      quotes a price and never promises availability.

export const DELIVERY_ANSWER =
  'Delivery is arranged and confirmed when you order on WhatsApp.'

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
}

const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']

function countWord(n) {
  return COUNT_WORDS[n] ?? String(n)
}

// Words that signal a question about an attribute the catalogue may not list.
// When such a word appears and the attribute is not present in the product's
// own listed text, the question is unanswerable from the published data.
const SPEC_TERMS = [
  'wattage', 'capacity', 'litre', 'liter', 'warranty', 'guarantee',
  'voltage', 'weight', 'dimension', 'rpm', 'horsepower', 'material',
  'stainless', 'timer', 'battery', 'ampere', 'amps', 'hertz', 'decibel',
  'noise level', 'energy rating', 'star rating', 'water tank', 'cord length',
  'how long does it take', 'how fast', 'temperature setting', 'heat setting',
  'made in', 'country of origin', 'kg', ' hz',
]

function normalise(text) {
  return String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim()
}

function includesAny(text, phrases) {
  return phrases.some((p) => text.includes(p))
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function mentionsPhrase(text, phrase) {
  const pattern = new RegExp(`\\b${escapeRegExp(phrase.toLowerCase())}(s|es)?\\b`)
  return pattern.test(text)
}

/** Find catalogue products mentioned in free text, by name first, then keywords. */
export function findProductsInText(text, catalogue) {
  const haystack = normalise(text)
  const found = []
  const claimed = new Set()

  // Pass 1: full product names, longest first so "electric rice cooker" wins
  // over a bare keyword hit. Names of 3+ words also match without their first
  // word, because shoppers say "rice cooker", not "electric rice cooker".
  const byNameLength = [...catalogue.products].sort(
    (a, b) => b.name.length - a.name.length,
  )
  for (const product of byNameLength) {
    const words = product.name.toLowerCase().split(' ')
    const variants = [product.name.toLowerCase()]
    if (words.length >= 3) variants.push(words.slice(1).join(' '))
    if (variants.some((v) => mentionsPhrase(haystack, v))) {
      found.push(product)
      claimed.add(product.id)
    }
  }

  // Pass 2: keywords (word-boundary matched) for products not already found.
  // A keyword shared by several products (e.g. "cooker", "kitchen") is only
  // used when no product was matched by name — otherwise "the rice cooker"
  // would also drag in every other product that lists "cooker".
  const keywordOwners = new Map()
  for (const p of catalogue.products) {
    for (const k of p.keywords) {
      const key = k.toLowerCase()
      keywordOwners.set(key, [...(keywordOwners.get(key) ?? []), p.id])
    }
  }
  const anyNameMatch = found.length > 0
  for (const product of catalogue.products) {
    if (claimed.has(product.id)) continue
    const hit = product.keywords.some((k) => {
      if (anyNameMatch && (keywordOwners.get(k.toLowerCase()) ?? []).length > 1) return false
      return mentionsPhrase(haystack, k)
    })
    if (hit) {
      found.push(product)
      claimed.add(product.id)
    }
  }

  // Keep catalogue order for stable answers.
  const order = new Map(catalogue.products.map((p, i) => [p.id, i]))
  return found.sort((a, b) => order.get(a.id) - order.get(b.id))
}

export function getProductById(productId, catalogue) {
  return catalogue.products.find((p) => p.id === productId)
}

function faqById(faq, id) {
  return faq.entries.find((e) => e.id === id)
}

/** Score FAQ entries against a question by keyword phrase hits. */
function matchFaq(question, faq) {
  const q = normalise(question)
  let best = null
  let bestScore = 0
  for (const entry of faq.entries) {
    let score = 0
    for (const keyword of entry.keywords) {
      if (q.includes(keyword.toLowerCase())) score += keyword.length
    }
    if (score > bestScore) {
      best = entry
      bestScore = score
    }
  }
  return bestScore > 0 ? best : null
}

function deflection(store, subject) {
  const what = subject ? ` about ${subject}` : ''
  return (
    `I don't have information${what} in the store's published catalogue, so I can't answer that from the site's data. ` +
    `For anything the catalogue doesn't cover, message the ${store.name} team on WhatsApp at ${store.whatsappDisplay} and they will help.`
  )
}

/** The plain decline for a question the published data cannot answer and
 *  that names no pre-orderable item. */
function declineAnswer(store, catalogue) {
  const names = catalogue.products.map((p) => p.name).join(', ')
  return (
    `The catalogue on this site lists ${countWord(catalogue.products.length)} products: ${names}. ` +
    `I don't have information about that in the published catalogue, so I can't answer it from the site's data. ` +
    `For anything the catalogue doesn't cover, message the ${store.name} team on WhatsApp at ${store.whatsappDisplay} and they will help.`
  )
}

const PREORDER_PATTERNS = [
  /^do you (?:sell|have|stock|carry|offer)\s+(.+)$/,
  /^can you (?:get|source|find|order|supply)\s+(.+)$/,
  /^(?:i am |i'm )?(?:looking|searching) for\s+(.+)$/,
  /^i (?:really )?(?:need|want)\s+(.+)$/,
  /^(?:please\s+)?(?:get|find|source|order|buy) me\s+(.+)$/,
]

const PREORDER_STOPWORDS = new Set(['it', 'that', 'this', 'one', 'something', 'anything', 'them', 'those', 'these'])

/**
 * Extract the item a visitor is asking about from a pre-order-shaped message
 * ("Do you sell generators?", "I'm looking for a microwave", a bare
 * "microwave"). Returns the item in the visitor's own words, or null when
 * the message does not name an item (a general question, a greeting, a
 * question about the store itself). Used only on paths where no catalogue
 * product matched, so a listed product is never re-routed to pre-order.
 */
export function extractPreorderItem(text) {
  const q = normalise(text).replace(/[?.!,;:]+$/, '').trim()
  if (!q) return null

  let item = null
  for (const pattern of PREORDER_PATTERNS) {
    const match = q.match(pattern)
    if (match) {
      item = match[1]
      break
    }
  }
  if (!item) {
    // A bare item phrase — short, and not the start of a question or a
    // sentence about something else.
    if (
      q.split(' ').length <= 5 &&
      !/^(how|what|where|when|why|who|is|are|can|could|would|should|do|does|did|tell|ask|show|give|hello|hi|hey)\b/.test(q)
    ) {
      item = q
    }
  }
  if (!item) return null

  item = item
    .replace(/^to\s+(?:order|buy|get|purchase)\s+/, '')
    .replace(/^(?:a|an|the)\s+/, '')
    .replace(/\s+(?:please|for me)$/, '')
    .trim()

  if (!item || item.length > 80 || PREORDER_STOPWORDS.has(item)) return null
  // Phrases that are really questions about the store, not item names.
  if (/\b(price|cost|how much|delivery|deliver|phone|number|contact|address|location|hours?)\b/.test(item)) {
    return null
  }
  return item
}

/**
 * The pre-order-lane answer for an item the catalogue does not list: the
 * catalogue is the priced range; beyond it the store takes pre-orders and
 * confirms the price and how long it will take itself on WhatsApp. This
 * text never quotes a price for the item and never promises it is
 * available.
 */
function unlistedItemAnswer(store, catalogue, item) {
  const names = catalogue.products.map((p) => p.name).join(', ')
  return (
    `"${item}" is not in the online catalogue. The catalogue on this site is the store's priced range — ` +
    `it lists ${countWord(catalogue.products.length)} products: ${names}. ` +
    `For anything else home-related, you can pre-order it: send a pre-order request on WhatsApp at ${store.whatsappDisplay} ` +
    `saying what you need, and the team will confirm the price and how long it will take, and take your pre-order there. ` +
    `There is no price for a pre-order item until the team confirms it.`
  )
}

function wattageFact(product) {
  const text = `${product.name} ${product.description}`
  const match = text.match(/(\d+)\s*w\b/i)
  return match ? `${match[1]}W` : null
}

/**
 * Capability 1 — answer a question from the catalogue + FAQ data only.
 * Returns { ok, answerable, answer, source, productId? }.
 */
export function answerProductQuestion(args, data) {
  const { catalogue, faq } = data
  const store = catalogue.store
  const question = String(args?.question ?? '')
  const q = normalise(question)

  if (!q) {
    return { ok: false, reason: 'A question is required.', field: 'question' }
  }

  // Delivery is answered with exactly the one approved sentence.
  if (includesAny(q, ['deliver', 'shipping', 'ship ', 'dispatch'])) {
    const entry = faqById(faq, 'delivery')
    return {
      ok: true,
      answerable: true,
      answer: entry ? entry.answer : DELIVERY_ANSWER,
      source: 'faq:delivery',
    }
  }

  // Resolve the product in scope, if any.
  let product = args?.productId ? getProductById(args.productId, catalogue) : undefined
  const mentioned = findProductsInText(question, catalogue)
  if (!product && mentioned.length >= 1) product = mentioned[0]

  // Spec/attribute trap: the question asks about an attribute that the
  // product's own listed text does not contain → decline, never invent.
  if (product) {
    const productText = normalise(
      `${product.name} ${product.oneLiner} ${product.description} ${product.keywords.join(' ')}`,
    )
    if (includesAny(q, ['watt', 'power rating', 'how many watts'])) {
      const watts = wattageFact(product)
      if (watts) {
        return {
          ok: true,
          answerable: true,
          answer: `The ${product.name} is listed at ${watts}. Its listed price is ${product.priceDisplay}.`,
          source: `catalogue:${product.id}`,
          productId: product.id,
        }
      }
    }
    const missingTerm = SPEC_TERMS.find(
      (term) => q.includes(term) && !productText.includes(term.trim()),
    )
    if (missingTerm) {
      return {
        ok: true,
        answerable: false,
        answer: deflection(store, `the ${missingTerm.trim()} of the ${product.name}`),
        source: 'none',
        productId: product.id,
      }
    }
  }

  // Price questions.
  const priceIntent = includesAny(q, ['price', 'how much', 'cost', 'much is', 'naira'])
  if (priceIntent && mentioned.length > 1) {
    const lines = mentioned.map((p) => `The ${p.name} costs ${p.priceDisplay}.`)
    return { ok: true, answerable: true, answer: lines.join(' '), source: 'catalogue' }
  }
  if (priceIntent && product) {
    return {
      ok: true,
      answerable: true,
      answer: `The ${product.name} costs ${product.priceDisplay}. ${product.oneLiner}`,
      source: `catalogue:${product.id}`,
      productId: product.id,
    }
  }

  // "Do you sell X?" — answer from the catalogue when X is listed; when it
  // is not, answer with the pre-order lane (the store takes pre-orders for
  // unlisted items and confirms the price and how long it will take itself
  // on WhatsApp).
  if (includesAny(q, ['do you sell', 'do you have', 'do you stock', 'do you carry'])) {
    if (product) {
      return {
        ok: true,
        answerable: true,
        answer: `Yes — the ${product.name} is in the catalogue at ${product.priceDisplay}. ${product.oneLiner}`,
        source: `catalogue:${product.id}`,
        productId: product.id,
      }
    }
    const item = extractPreorderItem(question)
    return {
      ok: true,
      answerable: false,
      answer: item ? unlistedItemAnswer(store, catalogue, item) : declineAnswer(store, catalogue),
      source: 'none',
    }
  }

  // General product questions: describe from the listed fields only.
  if (product) {
    return {
      ok: true,
      answerable: true,
      answer: `${product.name} — ${product.priceDisplay}. ${product.description}`,
      source: `catalogue:${product.id}`,
      productId: product.id,
    }
  }

  // FAQ questions (ordering, contact, payment, catalogue scope).
  const faqHit = matchFaq(question, faq)
  if (faqHit) {
    return { ok: true, answerable: true, answer: faqHit.answer, source: `faq:${faqHit.id}` }
  }

  // Everything else the data cannot answer: if the question names an
  // unlisted item, answer with the pre-order lane; otherwise decline plainly
  // and offer WhatsApp.
  const item = extractPreorderItem(question)
  return {
    ok: true,
    answerable: false,
    answer: item ? unlistedItemAnswer(store, catalogue, item) : declineAnswer(store, catalogue),
    source: 'none',
  }
}

/**
 * Capability 2 — compare two catalogue products on their listed attributes.
 * Returns { ok, products, rows, summary, comparisonText } or { ok:false, reason }.
 */
export function compareProducts(args, data) {
  const { catalogue } = data
  const a = getProductById(args?.productIdA, catalogue)
  const b = getProductById(args?.productIdB, catalogue)
  if (!a) return { ok: false, reason: `Unknown product id: ${args?.productIdA}`, field: 'productIdA' }
  if (!b) return { ok: false, reason: `Unknown product id: ${args?.productIdB}`, field: 'productIdB' }
  if (a.id === b.id) {
    return { ok: false, reason: 'Choose two different products to compare.', field: 'productIdB' }
  }

  const rows = [
    { label: 'Name', a: a.name, b: b.name },
    { label: 'Price', a: a.priceDisplay, b: b.priceDisplay },
    { label: 'What it is', a: a.oneLiner, b: b.oneLiner },
    { label: 'Details', a: a.description, b: b.description },
  ]

  const diff = Math.abs(a.price - b.price)
  const cheaper = a.price === b.price ? null : a.price < b.price ? a : b
  const diffDisplay = `₦${diff.toLocaleString('en-NG')}`
  let summary = cheaper
    ? `On price, the ${cheaper.name} is the cheaper of the two at ${cheaper.priceDisplay} — a difference of ${diffDisplay}. `
    : `Both cost the same: ${a.priceDisplay}. `
  summary += `In short — ${a.name}: ${a.oneLiner} ${b.name}: ${b.oneLiner}`

  const dimension = args?.dimension ? normalise(args.dimension) : ''
  if (dimension) {
    if (includesAny(dimension, ['price', 'cost', 'cheap', 'expensive'])) {
      summary += ' The prices above are the listed catalogue prices.'
    } else {
      const covered = [a, b].some((p) =>
        normalise(`${p.name} ${p.oneLiner} ${p.description}`).includes(dimension),
      )
      if (!covered) {
        summary += ` The catalogue doesn't list ${args.dimension} for either product, so I can't compare them on that from the published data.`
      }
    }
  }

  const comparisonText = [
    `${a.name} vs ${b.name}`,
    ...rows.slice(1).map((r) => `${r.label}: ${a.name} — ${r.a} | ${b.name} — ${r.b}`),
    summary,
  ].join('\n')

  return { ok: true, products: [a, b], rows, summary, comparisonText }
}

/**
 * Capability 3 — build an order intent: summary + prefilled WhatsApp link.
 * Never places or confirms an order. Returns { ok, order } or { ok:false, reason, field }.
 */
export function buildOrderIntent(args, data) {
  const { catalogue } = data
  const store = catalogue.store
  const items = args?.items
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, reason: 'An order intent needs at least one item.', field: 'items' }
  }

  const lines = []
  for (const item of items) {
    const product = getProductById(item?.productId, catalogue)
    if (!product) {
      return { ok: false, reason: `Unknown product id: ${item?.productId}`, field: 'items' }
    }
    const qty = Number(item?.qty)
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      return { ok: false, reason: `Quantity for ${product.name} must be a whole number between 1 and 99.`, field: 'items' }
    }
    lines.push({
      productId: product.id,
      name: product.name,
      qty,
      unitPrice: product.price,
      unitPriceDisplay: product.priceDisplay,
      lineTotal: product.price * qty,
      lineTotalDisplay: `₦${(product.price * qty).toLocaleString('en-NG')}`,
    })
  }

  const total = lines.reduce((sum, l) => sum + l.lineTotal, 0)
  const totalDisplay = `₦${total.toLocaleString('en-NG')}`

  const messageLines = [
    `Hello ${store.name}, I would like to order:`,
    ...lines.map((l) => `- ${l.qty} x ${l.name} (${l.unitPriceDisplay} each) - ${l.lineTotalDisplay}`),
    `Total: ${totalDisplay}`,
  ]
  if (args?.customerName) messageLines.push(`Name: ${String(args.customerName).slice(0, 80)}`)
  if (args?.notes) messageLines.push(`Notes: ${String(args.notes).slice(0, 300)}`)
  const message = messageLines.join('\n')

  const whatsappLink = `${store.whatsappLink}?text=${encodeURIComponent(message)}`

  const summary = [
    ...lines.map((l) => `${l.qty} x ${l.name} — ${l.lineTotalDisplay}`),
    `Total: ${totalDisplay}`,
    DELIVERY_ANSWER,
    `Tap "Send order on WhatsApp" and the ${store.name} team will confirm your order there.`,
  ].join('\n')

  return {
    ok: true,
    order: {
      items: lines,
      total,
      totalDisplay,
      message,
      whatsappLink,
      summary,
      deliveryLine: DELIVERY_ANSWER,
    },
  }
}

/**
 * Capability 4 — build a pre-order request for an item the catalogue does
 * not list: a prefilled WhatsApp message asking the business to take the
 * pre-order. The pre-order lane never quotes a price and never promises
 * availability — the business confirms the price and how long it will take
 * on WhatsApp. Returns { ok, preorder } or { ok:false, reason, field }.
 */
export function buildPreorderRequest(args, data) {
  const { catalogue } = data
  const store = catalogue.store
  const item = String(args?.item ?? '').replace(/\s+/g, ' ').trim()
  if (!item) {
    return {
      ok: false,
      reason: 'A pre-order request needs a description of the item you want to pre-order.',
      field: 'item',
    }
  }
  if (item.length > 200) {
    return {
      ok: false,
      reason: 'That description is too long for a pre-order request — keep it under 200 characters.',
      field: 'item',
    }
  }

  const message = `Hello ${store.name}, I'd like to pre-order: ${item}. Please confirm the price and how long it will take.`
  const whatsappLink = `${store.whatsappLink}?text=${encodeURIComponent(message)}`
  const summary =
    `Pre-order request for "${item}". This item is not in the online catalogue, so the site lists no price for it — ` +
    `the ${store.name} team will confirm the price and how long it will take on WhatsApp, and take your pre-order there.`

  return { ok: true, preorder: { item, message, whatsappLink, summary } }
}

/** Bind the four capabilities to a data set. */
export function createCapabilities(data) {
  return {
    answerProductQuestion: (args) => answerProductQuestion(args, data),
    compareProducts: (args) => compareProducts(args, data),
    buildOrderIntent: (args) => buildOrderIntent(args, data),
    buildPreorderRequest: (args) => buildPreorderRequest(args, data),
  }
}

function parseQuantities(message, products) {
  // Map each mentioned product to a quantity: a number (digit or word) that
  // appears just before the product mention, else 1.
  const q = normalise(message)
  const quantities = new Map()
  for (const product of products) {
    const nameIdx = q.indexOf(product.name.toLowerCase())
    const searchFrom = nameIdx >= 0 ? Math.max(0, nameIdx - 24) : 0
    const before = nameIdx >= 0 ? q.slice(searchFrom, nameIdx) : ''
    let qty = 1
    const digitMatch = before.match(/(\d+)\s*(x|×)?\s*$/)
    if (digitMatch) qty = Number(digitMatch[1])
    else {
      const wordMatch = before.match(/(one|two|three|four|five|six|seven|eight|nine|ten)\s+$/)
      if (wordMatch) qty = NUMBER_WORDS[wordMatch[1]]
    }
    quantities.set(product.id, Math.min(Math.max(qty, 1), 99))
  }
  return quantities
}

/**
 * The deterministic, no-key assistant. Routes a plain-language message to
 * the four capabilities and returns { text, kind, ... } for the UI to render.
 * kind: 'answer' | 'comparison' | 'order' | 'preorder' | 'decline' | 'prompt'
 */
export function createAssistant(data) {
  const capabilities = createCapabilities(data)
  const { catalogue } = data
  const store = catalogue.store

  function respond(rawMessage) {
    const message = String(rawMessage ?? '')
    const q = normalise(message)

    if (!q) {
      return { kind: 'prompt', text: 'Ask me about a product, a comparison, or tell me what you would like to order.' }
    }

    // Greetings (short messages only, so "hello, how much is..." still routes on).
    if (q.length <= 24 && /^(hi|hello|hey|good (morning|afternoon|evening))\b/.test(q)) {
      return {
        kind: 'answer',
        text: `Hello! I'm the ${store.name} assistant. I answer from the store's published catalogue — ask me about any of the ${countWord(catalogue.products.length)} products, compare two of them, or tell me what you'd like to order. If you need something that isn't listed, I can set up a pre-order request to the team on WhatsApp instead.`,
      }
    }

    const mentioned = findProductsInText(message, catalogue)

    // Comparisons: compare language + two products.
    const compareIntent = includesAny(q, ['compare', 'difference', ' vs ', 'versus', 'better', 'which is'])
    if (compareIntent && mentioned.length >= 2) {
      const result = capabilities.compareProducts({
        productIdA: mentioned[0].id,
        productIdB: mentioned[1].id,
      })
      if (result.ok) return { kind: 'comparison', text: result.summary, comparison: result }
    }
    if (compareIntent && mentioned.length === 1) {
      const others = catalogue.products.filter((p) => p.id !== mentioned[0].id).map((p) => p.name).join(', ')
      return {
        kind: 'prompt',
        text: `Which product would you like to compare the ${mentioned[0].name} with? The rest of the catalogue: ${others}.`,
      }
    }

    // Order intent: an order verb plus at least one product. Price/question
    // phrasing wins over a bare "I want", so "I want to know the price" is a
    // question, not an order.
    const strongOrder = includesAny(q, ['order', 'buy', 'purchase', 'get me', 'add to'])
    const weakOrder = includesAny(q, ['i want', 'i need', "i'd like", 'i would like'])
    const questionWords = includesAny(q, ['price', 'how much', 'cost', 'what', 'tell me', 'know'])
    if (mentioned.length >= 1 && (strongOrder || (weakOrder && !questionWords))) {
      const quantities = parseQuantities(message, mentioned)
      const result = capabilities.buildOrderIntent({
        items: mentioned.map((p) => ({ productId: p.id, qty: quantities.get(p.id) ?? 1 })),
      })
      if (result.ok) {
        return {
          kind: 'order',
          text: `Here's your order summary. Nothing is placed yet — send it on WhatsApp and the ${store.name} team will confirm it with you there.`,
          order: result.order,
        }
      }
      return { kind: 'decline', text: result.reason }
    }

    // Everything else goes through the grounded Q&A capability.
    const result = capabilities.answerProductQuestion({ question: message })
    if (!result.answerable && !result.productId) {
      // Pre-order lane: the message names an item the catalogue does not
      // list. Attach a pre-order request the visitor can send — the shop
      // confirms the price and how long it will take itself on WhatsApp;
      // nothing is quoted or promised here.
      const item = extractPreorderItem(message)
      if (item) {
        const preorder = capabilities.buildPreorderRequest({ item })
        if (preorder.ok) {
          return { kind: 'preorder', text: result.answer, preorder: preorder.preorder, source: result.source }
        }
      }
    }
    return {
      kind: result.answerable ? 'answer' : 'decline',
      text: result.answer,
      source: result.source,
    }
  }

  return { respond, capabilities }
}
