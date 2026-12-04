// Type declarations for capabilities.mjs — the shared capability core.
import type { FaqEntry, Product } from '../data/store'

export interface CapabilityData {
  catalogue: {
    currency: string
    currencySymbol: string
    store: { name: string; whatsappDisplay: string; whatsappLink: string }
    products: Product[]
  }
  faq: { entries: FaqEntry[] }
}

export interface AnswerResult {
  ok: boolean
  answerable?: boolean
  answer?: string
  reason?: string
  field?: string
  source?: string
  productId?: string
}

export interface ComparisonRow {
  label: string
  a: string
  b: string
}

export interface ComparisonResult {
  ok: boolean
  reason?: string
  field?: string
  products?: [Product, Product]
  rows?: ComparisonRow[]
  summary?: string
  comparisonText?: string
}

export interface OrderLine {
  productId: string
  name: string
  qty: number
  unitPrice: number
  unitPriceDisplay: string
  lineTotal: number
  lineTotalDisplay: string
}

export interface OrderIntent {
  items: OrderLine[]
  total: number
  totalDisplay: string
  message: string
  whatsappLink: string
  summary: string
  deliveryLine: string
}

export interface OrderResult {
  ok: boolean
  reason?: string
  field?: string
  order?: OrderIntent
}

export interface PreorderRequest {
  item: string
  message: string
  whatsappLink: string
  summary: string
}

export interface PreorderResult {
  ok: boolean
  reason?: string
  field?: string
  preorder?: PreorderRequest
}

export interface Capabilities {
  answerProductQuestion: (args: { question: string; productId?: string }) => AnswerResult
  compareProducts: (args: { productIdA: string; productIdB: string; dimension?: string }) => ComparisonResult
  buildOrderIntent: (args: {
    items: { productId: string; qty: number }[]
    customerName?: string
    notes?: string
  }) => OrderResult
  buildPreorderRequest: (args: { item: string }) => PreorderResult
}

export interface AssistantResponse {
  kind: 'answer' | 'comparison' | 'order' | 'preorder' | 'decline' | 'prompt'
  text: string
  comparison?: ComparisonResult
  order?: OrderIntent
  preorder?: PreorderRequest
  source?: string
}

export interface Assistant {
  respond: (message: string) => AssistantResponse
  capabilities: Capabilities
}

export declare const DELIVERY_ANSWER: string
export declare function findProductsInText(text: string, catalogue: CapabilityData['catalogue']): Product[]
export declare function getProductById(productId: string, catalogue: CapabilityData['catalogue']): Product | undefined
export declare function answerProductQuestion(args: { question: string; productId?: string }, data: CapabilityData): AnswerResult
export declare function compareProducts(args: { productIdA: string; productIdB: string; dimension?: string }, data: CapabilityData): ComparisonResult
export declare function buildOrderIntent(args: { items: { productId: string; qty: number }[]; customerName?: string; notes?: string }, data: CapabilityData): OrderResult
export declare function buildPreorderRequest(args: { item: string }, data: CapabilityData): PreorderResult
export declare function extractPreorderItem(text: string): string | null
export declare function createCapabilities(data: CapabilityData): Capabilities
export declare function createAssistant(data: CapabilityData): Assistant
