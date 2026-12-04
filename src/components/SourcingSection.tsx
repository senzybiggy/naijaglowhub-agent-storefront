import { useMemo, useState } from 'react'
import { capabilityData, store } from '../data/store'
import { buildSourcingRequest } from '../lib/capabilities.mjs'

/**
 * The sourcing lane, as a page section. The online catalogue is the priced
 * range; for anything else home-related the shop sources on request. This
 * section builds the same prefilled WhatsApp sourcing request the
 * assistant and the published site actions produce — it never shows a
 * price or an availability claim for an unlisted item, because the shop
 * confirms both itself on WhatsApp.
 */
export default function SourcingSection() {
  const [item, setItem] = useState('')

  const result = useMemo(() => {
    const trimmed = item.trim()
    if (!trimmed) return null
    const built = buildSourcingRequest({ item: trimmed }, capabilityData)
    return built.ok ? built.sourcing : null
  }, [item])

  return (
    <section className="sourcing" aria-labelledby="sourcing-heading">
      <h2 id="sourcing-heading">Need something else?</h2>
      <p className="sourcing-intro">
        The catalogue above is our priced range — the products with prices listed on this
        site. If you need another home appliance that isn't listed, {store.name} can source
        a wide range of home appliances on request. Tell us what you're looking for below
        and send it on WhatsApp — the team will source it where they can and confirm the
        price and availability with you there. There's no price for a sourced item until
        the team confirms it.
      </p>
      <form
        className="sourcing-form"
        onSubmit={(e) => {
          // The WhatsApp link below is the action; the form itself sends nothing.
          e.preventDefault()
        }}
      >
        <label htmlFor="sourcing-item">
          What are you looking for?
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
            Send sourcing request on WhatsApp
          </a>
        ) : (
          <span className="btn btn-whatsapp sourcing-btn-disabled" aria-disabled="true">
            Send sourcing request on WhatsApp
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
