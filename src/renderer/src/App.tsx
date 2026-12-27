import { useEffect, useState, type FormEvent } from 'react'
import type { NewVariant, CatalogVariant } from '../../shared/catalog'

const initial: NewVariant = {
  brand: '', category: '', name: '', design: '', color: '', size: '',
  barcode: '', purchasePrice: '', sellingPrice: ''
}
const fields: { key: keyof NewVariant; label: string; placeholder: string }[] = [
  { key: 'brand', label: 'Brand', placeholder: 'e.g. Demo Brand' },
  { key: 'category', label: 'Suit type', placeholder: 'e.g. 3-piece' },
  { key: 'name', label: 'Product name', placeholder: 'e.g. Classic Suit' },
  { key: 'design', label: 'Design code', placeholder: 'e.g. D-001' },
  { key: 'color', label: 'Color', placeholder: 'e.g. Black' },
  { key: 'size', label: 'Size', placeholder: 'e.g. M' },
  { key: 'purchasePrice', label: 'Purchase price (PKR)', placeholder: '2000.00' },
  { key: 'sellingPrice', label: 'Selling price (PKR)', placeholder: '3000.00' },
  { key: 'barcode', label: 'Barcode (optional)', placeholder: 'Leave blank to generate' }
]
const money = (paisa: number): string => `Rs. ${(paisa / 100).toLocaleString('en-PK', { minimumFractionDigits: 2 })}`

function App(): React.JSX.Element {
  const [form, setForm] = useState<NewVariant>(initial)
  const [rows, setRows] = useState<CatalogVariant[]>([])
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    window.pos.list().then(setRows).catch((err: Error) => setError(err.message))
  }, [])

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await window.pos.add(form)
      setNotice('Product variant saved successfully. Initial stock is 0.')
      setForm(prev => ({ ...initial, brand: prev.brand, category: prev.category, name: prev.name, design: prev.design }))
      try {
        setRows(await window.pos.list())
      } catch {
        setError('Product saved, but list refresh failed. Reopen the catalog.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.')
    } finally {
      setSaving(false)
    }
  }

  const visible = rows.filter(row => [row.brand, row.name, row.design, row.color, row.size, row.barcode]
    .join(' ').toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand-mark">C</div>
        <h2>CARATTERI</h2><p>RETAIL POS</p>
        <div className="nav-active">Product Catalog</div>
        <div className="offline">● Offline workspace</div>
      </aside>
      <main>
        <header><div><p className="eyebrow">INVENTORY MANAGEMENT</p><h1>Product Catalog</h1>
          <p className="muted">Set up clothing products and their unique variants.</p></div>
          <span className="badge">{rows.length} variants</span></header>
        <section className="panel">
          <h2>Add product variant</h2>
          <form onSubmit={save}>
            <div className="form-grid">
              {fields.map(({ key, label, placeholder }) => (
                <label key={key}>{label}<input value={form[key]} placeholder={placeholder}
                  required={key !== 'barcode'} inputMode={key.endsWith('Price') ? 'decimal' : 'text'}
                  onChange={event => setForm(prev => ({ ...prev, [key]: event.target.value }))} /></label>
              ))}
            </div>
            <button disabled={saving} type="submit">{saving ? 'Saving...' : 'Save product variant'}</button>
          </form>
          {notice && <p className="success" role="status">{notice}</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </section>
        <section className="panel">
          <div className="list-heading"><h2>Saved variants</h2>
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, design or barcode" /></div>
          <div className="table-wrap"><table><thead><tr><th>Brand / Suit</th><th>Product / Design</th><th>Color / Size</th><th>Barcode</th><th>Purchase</th><th>Selling</th><th>Stock</th></tr></thead>
            <tbody>{visible.map(row => <tr key={row.id}><td>{row.brand}<small>{row.category}</small></td>
              <td>{row.name}<small>{row.design}</small></td><td>{row.color} / {row.size}</td>
              <td><code>{row.barcode}</code></td><td>{money(row.purchase_price_paisa)}</td>
              <td>{money(row.selling_price_paisa)}</td><td>{row.stock}</td></tr>)}</tbody></table>
            {!visible.length && <p className="empty">No matching variants. Add your first product above.</p>}</div>
        </section>
      </main>
    </div>
  )
}
export default App
