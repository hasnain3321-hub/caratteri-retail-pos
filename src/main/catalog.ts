import { ipcMain } from 'electron'
import { randomBytes } from 'node:crypto'
import { getDatabase } from './database'
import type { CatalogVariant } from '../shared/catalog'

function field(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 120) {
    throw new Error(`${label} is required (maximum 120 characters).`)
  }
  return value.trim()
}

function price(value: unknown): number {
  if (typeof value !== 'string' || !/^\d{1,8}(\.\d{1,2})?$/.test(value.trim())) {
    throw new Error('Enter a valid PKR amount with up to two decimal places.')
  }
  const [whole, fraction = ''] = value.trim().split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

function addVariant(input: unknown): void {
  if (!input || typeof input !== 'object') throw new Error('Invalid product data.')
  const data = input as Record<string, unknown>
  const brand = field(data.brand, 'Brand')
  const category = field(data.category, 'Suit type')
  const name = field(data.name, 'Product name')
  const design = field(data.design, 'Design')
  const color = field(data.color, 'Color')
  const size = field(data.size, 'Size')
  const purchase = price(data.purchasePrice)
  const selling = price(data.sellingPrice)
  if (typeof data.barcode !== 'string') throw new Error('Invalid barcode.')
  const requestedBarcode = data.barcode.trim()
  if (requestedBarcode && !/^[A-Za-z0-9-]{1,32}$/.test(requestedBarcode)) {
    throw new Error('Barcode must contain only letters, numbers or hyphens (max 32).')
  }

  const db = getDatabase()
  db.exec('BEGIN IMMEDIATE')
  try {
    db.prepare('INSERT INTO brands(name) VALUES (?) ON CONFLICT(name) DO NOTHING').run(brand)
    db.prepare('INSERT INTO categories(name) VALUES (?) ON CONFLICT(name) DO NOTHING').run(category)
    const b = db.prepare('SELECT id FROM brands WHERE name = ?').get(brand) as { id: number }
    const c = db.prepare('SELECT id FROM categories WHERE name = ?').get(category) as { id: number }
    db.prepare(`INSERT INTO products(brand_id, category_id, name, design)
      VALUES (?, ?, ?, ?) ON CONFLICT(brand_id, category_id, design) DO NOTHING`).run(b.id, c.id, name, design)
    const p = db.prepare(`SELECT id, name FROM products
      WHERE brand_id = ? AND category_id = ? AND design = ?`).get(b.id, c.id, design) as { id: number; name: string }
    if (p.name.toLowerCase() !== name.toLowerCase()) throw new Error('This design already has a different product name.')

    if (db.prepare('SELECT id FROM product_variants WHERE product_id = ? AND color = ? AND size = ?').get(p.id, color, size)) {
      throw new Error('This product variant already exists.')
    }
    let barcode = requestedBarcode || randomBytes(6).toString('hex').toUpperCase()
    while (!requestedBarcode && db.prepare('SELECT id FROM product_variants WHERE barcode = ?').get(barcode)) {
      barcode = randomBytes(6).toString('hex').toUpperCase()
    }
    if (db.prepare('SELECT id FROM product_variants WHERE barcode = ?').get(barcode)) throw new Error('Barcode already exists.')

    db.prepare(`INSERT INTO product_variants(product_id, color, size, barcode, purchase_price_paisa, selling_price_paisa)
      VALUES (?, ?, ?, ?, ?, ?)`).run(p.id, color, size, barcode, purchase, selling)
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function listVariants(): CatalogVariant[] {
  const rows = getDatabase().prepare(`SELECT v.id, b.name AS brand, c.name AS category,
    p.name, p.design, v.color, v.size, v.barcode, v.purchase_price_paisa,
    v.selling_price_paisa, v.stock
    FROM product_variants v JOIN products p ON p.id = v.product_id
    JOIN brands b ON b.id = p.brand_id JOIN categories c ON c.id = p.category_id
    ORDER BY v.id DESC`).all()
  return rows.map(row => ({ ...row })) as unknown as CatalogVariant[]
}

export function registerCatalogIpc(): void {
  ipcMain.handle('catalog:add', (_event, input: unknown) => addVariant(input))
  ipcMain.handle('catalog:list', () => listVariants())
}
