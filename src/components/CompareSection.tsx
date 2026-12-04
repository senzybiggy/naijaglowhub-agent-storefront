import { useMemo, useState } from 'react'
import { capabilityData, products } from '../data/store'
import { createCapabilities, type ComparisonResult } from '../lib/capabilities.mjs'

/** Pick any two products and compare their listed facts side by side.
 *  Uses the same compare_products capability as the assistant and the
 *  published site actions — one implementation, three front doors. */
export default function CompareSection() {
  const capabilities = useMemo(() => createCapabilities(capabilityData), [])
  const [idA, setIdA] = useState(products[0].id)
  const [idB, setIdB] = useState(products[products.length - 1].id)
  const [result, setResult] = useState<ComparisonResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = () => {
    const comparison = capabilities.compareProducts({ productIdA: idA, productIdB: idB })
    if (comparison.ok) {
      setResult(comparison)
      setError(null)
    } else {
      setResult(null)
      setError(comparison.reason ?? 'Those two products cannot be compared.')
    }
  }

  return (
    <section className="compare" aria-labelledby="compare-heading">
      <h2 id="compare-heading">Compare two products</h2>
      <p className="compare-intro">
        Side by side, using only the facts in the published catalogue — the same comparison the
        assistant gives in chat.
      </p>
      <div className="compare-controls">
        <label>
          First product
          <select value={idA} onChange={(e) => setIdA(e.target.value)}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.priceDisplay}
              </option>
            ))}
          </select>
        </label>
        <label>
          Second product
          <select value={idB} onChange={(e) => setIdB(e.target.value)}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.priceDisplay}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn-outline" onClick={run}>
          Compare
        </button>
      </div>

      {error && <p className="compare-error">{error}</p>}

      {result?.products && result.rows && (
        <div className="chat-table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th scope="col"><span className="visually-hidden">Attribute</span></th>
                <th scope="col">{result.products[0].name}</th>
                <th scope="col">{result.products[1].name}</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.slice(1).map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>{row.a}</td>
                  <td>{row.b}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="compare-summary">{result.summary}</p>
        </div>
      )}
    </section>
  )
}
