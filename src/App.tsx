import { useState } from 'react'
import './App.css'
import ProductCard from './components/ProductCard'
import ProductDetail from './components/ProductDetail'
import FaqSection from './components/FaqSection'
import AssistantPanel from './components/AssistantPanel'
import CompareSection from './components/CompareSection'
import PreorderSection from './components/SourcingSection'
import { getFaqEntry, getProduct, products, store, type Product } from './data/store'

function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [pendingMessage, setPendingMessage] = useState<string | null>(null)
  const selected = selectedId ? getProduct(selectedId) : undefined
  const delivery = getFaqEntry('delivery')

  const viewProduct = (id: string) => {
    setSelectedId(id)
    window.scrollTo({ top: 0 })
  }

  const orderWithAssistant = (product: Product) => {
    setSelectedId(null)
    setPendingMessage(`I want to order the ${product.name}.`)
    setAssistantOpen(true)
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="site">
      <header className="site-header">
        <p className="wordmark">
          Naija<span className="wordmark-accent">Glow</span>Hub
        </p>
        <p className="site-tagline">Home appliances, ordered on WhatsApp</p>
      </header>

      <main className="site-main">
        {selected ? (
          <ProductDetail
            product={selected}
            onBack={() => setSelectedId(null)}
            onOrderWithAssistant={orderWithAssistant}
          />
        ) : (
          <>
            <section className="hero">
              <h1>Everyday appliances for your home</h1>
              <p>
                Browse the {store.name} catalogue below. Every price is the real listed
                price, and every order is taken and confirmed by our team on WhatsApp.
              </p>
              <p>
                <button
                  type="button"
                  className="btn btn-whatsapp"
                  onClick={() => setAssistantOpen(true)}
                >
                  Ask the assistant
                </button>
              </p>
              <p className="hero-agent-note">
                This storefront is also an agentic website: it publishes an agent
                network that shopping agents can discover and use — see the links in
                the footer. The assistant below runs entirely in your browser, with
                no account and no API key, and answers only from the published
                catalogue.
              </p>
            </section>

            <section className="catalogue" aria-labelledby="catalogue-heading">
              <h2 id="catalogue-heading">Our catalogue</h2>
              <div className="product-grid">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} onView={viewProduct} />
                ))}
              </div>
            </section>

            <CompareSection />

            <PreorderSection />
          </>
        )}

        <FaqSection />
      </main>

      <footer className="site-footer">
        <p className="footer-store">
          {store.name} — orders are taken on WhatsApp:{' '}
          <a href={store.whatsappLink} target="_blank" rel="noreferrer">
            {store.whatsappDisplay}
          </a>
        </p>
        {delivery && <p className="footer-delivery">{delivery.answer}</p>}
        <p className="footer-agents">
          For agents: <a href="/agent-manifest.json">agent-manifest.json</a> ·{' '}
          <a href="/naijaglowhub.network.json">naijaglowhub.network.json</a> ·{' '}
          <a href="/site-actions.js">site-actions.js</a> ·{' '}
          <a href="/bridge/action-bridge.html">action bridge</a> ·{' '}
          <a href="/agent-network.json">agent-network.json</a>
        </p>
      </footer>

      {!assistantOpen && (
        <button
          type="button"
          className="assistant-fab"
          onClick={() => setAssistantOpen(true)}
        >
          Ask the assistant
        </button>
      )}
      <AssistantPanel
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        pendingMessage={pendingMessage}
        onPendingConsumed={() => setPendingMessage(null)}
      />
    </div>
  )
}

export default App
