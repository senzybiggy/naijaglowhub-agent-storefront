import { useMemo, useState } from 'react'
import { capabilityData, store } from '../data/store'
import { buildPreorderRequest } from '../lib/capabilities.mjs'

/**
 * The pre-order lane, as a page section. The online catalogue is the priced
 * range; for anything else home-related the shop takes pre-orders. This
 * section builds the same prefilled WhatsApp pre-order request the
 * assistant and the published site actions produce — it never shows a
 * price or an availability claim for an unlisted item, because the shop
 * confirms the price and how long it will take itself on WhatsApp.
 */
export default function PreorderSection() {
  const [item, setItem] = useState('')

  const result = useMemo(() => {
    const trimmed = item.trim()
    if (!trimmed) return null
    const built = buildPreorderRequest({ item: trimmed }, capabilityData)
    return built.ok ? built.preorder : null
  }, [item])

  return (
    <section className="sourcing" aria-labelledby="sourcing-heading">
      <h2 id="sourcing-heading">Don't see it? Pre-order it.</h2>
      <p className="sourcing-intro">
        The catalogue above is our priced range — the products with prices listed on this
        site. If you need another home appliance that isn't listed, you can pre-order it:
        tell us what you need below and send it on WhatsApp — the team will confirm the
        price and how long it will take, and take your pre-order. There's no price for a
        pre-order item until the team confirms it.
      </p>
      <form
        className="sourcing-form"
        onSubmit={(e) => {
          // The WhatsApp link below is the action; the form itself sends nothing.
          e.preventDefault()
        }}
      >
        <label htmlFor="sourcing-item">
          What would you like to pre-order?
          <input
            id="sourcing-item"
            type="text"
            value={item}
            onChange={(e) => setItem(e.target.value)}
            placeholder="e.g. a microwave, a standing fan, a deep freezer…"
            autoComplete="off"
            maxLength={200}
          />
        </label>
        {result ? (
          <a className="btn btn-whatsapp" href={result.whatsappLink} target="_blank" rel="noreferrer">
            Pre-order on WhatsApp
          </a>
        ) : (
          <span className="btn btn-whatsapp sourcing-btn-disabled" aria-disabled="true">
            Pre-order on WhatsApp
          </span>
        )}
      </form>
      <p className="sourcing-note">
        Prefer to type it yourself? WhatsApp the team at {store.whatsappDisplay} with what
        you need.
      </p>
    </section>
  )
}
