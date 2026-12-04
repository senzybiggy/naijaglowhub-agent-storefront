import { useEffect, useMemo, useRef, useState } from 'react'
import { capabilityData, store } from '../data/store'
import {
  createAssistant,
  type AssistantResponse,
  type ComparisonResult,
  type OrderIntent,
  type PreorderRequest,
} from '../lib/capabilities.mjs'

interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  comparison?: ComparisonResult
  order?: OrderIntent
  preorder?: PreorderRequest
}

const SAMPLE_QUERIES = [
  'How much is the GlowBlend Pro?',
  "What's the difference between the GlowPot and the electric rice cooker?",
  'I want to order the folding washing machine.',
  'How does delivery work?',
  'Do you sell microwaves?',
]

interface Props {
  open: boolean
  onClose: () => void
  /** A message to send automatically the next time the panel opens. */
  pendingMessage: string | null
  onPendingConsumed: () => void
}

function ComparisonTable({ comparison }: { comparison: ComparisonResult }) {
  if (!comparison.products || !comparison.rows) return null
  const [a, b] = comparison.products
  return (
    <div className="chat-table-wrap">
      <table className="compare-table chat-table">
        <thead>
          <tr>
            <th scope="col"><span className="visually-hidden">Attribute</span></th>
            <th scope="col">{a.name}</th>
            <th scope="col">{b.name}</th>
          </tr>
        </thead>
        <tbody>
          {comparison.rows.slice(1).map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.a}</td>
              <td>{row.b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function OrderCard({ order }: { order: OrderIntent }) {
  return (
    <div className="order-card">
      <p className="order-card-title">Your order summary</p>
      <ul className="order-lines">
        {order.items.map((line) => (
          <li key={line.productId}>
            <span>
              {line.qty} × {line.name}
            </span>
            <span>{line.lineTotalDisplay}</span>
          </li>
        ))}
      </ul>
      <p className="order-total">
        <span>Total</span>
        <span>{order.totalDisplay}</span>
      </p>
      <p className="order-delivery">{order.deliveryLine}</p>
      <a className="btn btn-whatsapp order-send" href={order.whatsappLink} target="_blank" rel="noreferrer">
        Send order on WhatsApp
      </a>
      <p className="order-note">
        This site doesn't place or confirm orders — the {store.name} team confirms yours on
        WhatsApp after you send it.
      </p>
    </div>
  )
}

function PreorderCard({ preorder }: { preorder: PreorderRequest }) {
  return (
    <div className="sourcing-card">
      <p className="sourcing-card-title">Pre-order request — {preorder.item}</p>
      <p className="sourcing-card-message">“{preorder.message}”</p>
      <a className="btn btn-whatsapp sourcing-send" href={preorder.whatsappLink} target="_blank" rel="noreferrer">
        Pre-order on WhatsApp
      </a>
      <p className="sourcing-card-note">
        This item isn't in the online catalogue, so there's no listed price for it — the{' '}
        {store.name} team will confirm the price and how long it will take with you on WhatsApp.
      </p>
    </div>
  )
}

export default function AssistantPanel({ open, onClose, pendingMessage, onPendingConsumed }: Props) {
  const assistant = useMemo(() => createAssistant(capabilityData), [])
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: `Hello! I'm the ${store.name} assistant. I answer only from the store's published catalogue — ask about a product or a price, compare two products, or tell me what you'd like to order. Need something that isn't listed? I can set up a pre-order request to the team on WhatsApp.`,
    },
  ])
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const send = (raw: string) => {
    const text = raw.trim()
    if (!text) return
    const response: AssistantResponse = assistant.respond(text)
    setMessages((prev) => [
      ...prev,
      { role: 'user', text },
      {
        role: 'assistant',
        text: response.text,
        comparison: response.comparison,
        order: response.order,
        preorder: response.preorder,
      },
    ])
    setInput('')
  }

  useEffect(() => {
    if (open && pendingMessage) {
      send(pendingMessage)
      onPendingConsumed()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingMessage])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open ])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, open])

  if (!open) return null

  return (
    <section className="assistant-panel" aria-label="Store assistant">
      <header className="assistant-header">
        <div>
          <p className="assistant-title">Store assistant</p>
          <p className="assistant-subtitle">
            Answers from the published catalogue only · orders hand off to WhatsApp
          </p>
        </div>
        <button type="button" className="assistant-close" onClick={onClose} aria-label="Close assistant">
          ×
        </button>
      </header>

      <div className="assistant-messages" ref={scrollRef}>
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'msg msg-user' : 'msg msg-assistant'}>
            <p>{m.text}</p>
            {m.comparison && <ComparisonTable comparison={m.comparison} />}
            {m.order && <OrderCard order={m.order} />}
            {m.preorder && <PreorderCard preorder={m.preorder} />}
          </div>
        ))}
      </div>

      <div className="assistant-chips" aria-label="Suggested questions">
        {SAMPLE_QUERIES.map((q) => (
          <button key={q} type="button" className="chip" onClick={() => send(q)}>
            {q}
          </button>
        ))}
      </div>

      <form
        className="assistant-input-row"
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <label className="visually-hidden" htmlFor="assistant-input">
          Ask the assistant
        </label>
        <input
          id="assistant-input"
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a product, or say what you'd like to order…"
          autoComplete="off"
        />
        <button type="submit" className="btn btn-outline">
          Send
        </button>
      </form>

      <p className="assistant-footnote">
        No account and no API key needed. Prefer a person? WhatsApp {store.whatsappDisplay}.
        The same four capabilities are published for visiting agents in{' '}
        <a href="/agent-manifest.json">agent-manifest.json</a>.
      </p>
    </section>
  )
}
