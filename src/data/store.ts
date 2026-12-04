import catalogueData from './catalogue.json'
import faqData from './faq.json'

export interface Product {
  id: string
  name: string
  price: number
  priceDisplay: string
  oneLiner: string
  description: string
  keywords: string[]
  image: string | null
}

export interface StoreInfo {
  name: string
  whatsappDisplay: string
  whatsappLink: string
}

export interface FaqEntry {
  id: string
  question: string
  answer: string
  keywords: string[]
}

export const store: StoreInfo = catalogueData.store
export const products: Product[] = catalogueData.products as Product[]
export const faqEntries: FaqEntry[] = faqData.entries as FaqEntry[]

export function getProduct(id: string): Product | undefined {
  return products.find((p) => p.id === id)
}

export function getFaqEntry(id: string): FaqEntry | undefined {
  return faqEntries.find((e) => e.id === id)
}

/** The data bundle injected into the shared capability core
 *  (src/lib/capabilities.mjs) — the same data the published site actions use. */
export const capabilityData = { catalogue: catalogueData, faq: faqData }
