export interface NewVariant {
  brand: string
  category: string
  name: string
  design: string
  color: string
  size: string
  barcode: string
  purchasePrice: string
  sellingPrice: string
}

export interface CatalogVariant {
  id: number
  brand: string
  category: string
  name: string
  design: string
  color: string
  size: string
  barcode: string
  purchase_price_paisa: number
  selling_price_paisa: number
  stock: number
}

export interface CatalogApi {
  add(input: NewVariant): Promise<void>
  list(): Promise<CatalogVariant[]>
}
