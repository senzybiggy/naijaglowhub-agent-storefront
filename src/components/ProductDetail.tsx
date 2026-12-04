import { getFaqEntry, store, type Product } from '../data/store'
import { ProductTile } from './ProductCard'

interface Props {
  product: Product
  onBack: () => void
  onOrderWithAssistant?: (product: Product) => void
}

export default function ProductDetail({ product, onBack, onOrderWithAssistant }: Props) {
  const delivery = getFaqEntry('delivery')

  return (
    <section className="product-detail">
      <button type="button" className="btn btn-back" onClick={onBack}>
        ← Back to catalogue
      </button>

      <div className="product-detail-layout">
        {product.image ? (
          <img className="product-photo product-photo-large" src={product.image} alt={product.name} />
        ) : (
          <ProductTile product={product} large />
        )}

        <div className="product-detail-info">
          <h2>{product.name}</h2>
          <p className="product-detail-price">{product.priceDisplay}</p>
          <p className="product-detail-oneliner">{product.oneLiner}</p>
          <p className="product-detail-description">{product.description}</p>

          <a className="btn btn-whatsapp" href={store.whatsappLink} target="_blank" rel="noreferrer">
            Order on WhatsApp
          </a>
          {onOrderWithAssistant && (
            <button
              type="button"
              className="btn btn-outline product-detail-assistant-btn"
              onClick={() => onOrderWithAssistant(product)}
            >
              Build this order with the assistant
            </button>
          )}
          <p className="product-detail-note">
            Orders are taken on WhatsApp ({store.whatsappDisplay}) and confirmed by the{' '}
            {store.name} team there.
          </p>
          {delivery && <p className="product-detail-note">{delivery.answer}</p>}
        </div>
      </div>
    </section>
  )
}
