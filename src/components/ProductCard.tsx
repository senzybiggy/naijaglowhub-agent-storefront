import type { Product } from '../data/store'

interface Props {
  product: Product
  onView: (id: string) => void
}

/** Illustrated brand tile used until real product photos are supplied
 *  (catalogue `image` is null). Typographic only — no invented imagery. */
export function ProductTile({ product, large = false }: { product: Product; large?: boolean }) {
  const initial = product.name.charAt(0).toUpperCase()
  return (
    <div className={large ? 'product-tile product-tile-large' : 'product-tile'} aria-hidden="true">
      <span className="product-tile-initial">{initial}</span>
      <span className="product-tile-name">{product.name}</span>
    </div>
  )
}

export default function ProductCard({ product, onView }: Props) {
  return (
    <article className="product-card">
      {product.image ? (
        <img className="product-photo" src={product.image} alt={product.name} />
      ) : (
        <ProductTile product={product} />
      )}
      <div className="product-card-body">
        <h3 className="product-name">{product.name}</h3>
        <p className="product-oneliner">{product.oneLiner}</p>
        <p className="product-price">{product.priceDisplay}</p>
        <button type="button" className="btn btn-outline" onClick={() => onView(product.id)}>
          View details
        </button>
      </div>
    </article>
  )
}
