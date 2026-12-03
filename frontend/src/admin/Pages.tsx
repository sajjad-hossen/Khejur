import { useState } from 'react'
import { adminApi } from '../lib/api'
import { useStore } from '../lib/store'
import type { AdminHomeSection, AdminProduct, AdminVariant, Banner, Category, Order, Paged, Settings } from '../lib/types'
import StatusBadge from '../components/StatusBadge'
import { CrudPage, ImageField, Modal, useLoad } from './shared'

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']
const PAY_STATUSES = ['VerificationPending', 'Paid', 'Unpaid', 'Rejected']

// ---------------- Dashboard ----------------
export function Dashboard() {
  const { money } = useStore()
  const { data: d, err } = useLoad<any>('/admin/dashboard')
  if (err) return <div className="text-red-600">{err}</div>
  if (!d) return <div className="text-stone-400">Loading…</div>
  const tiles = [['Today\'s Orders', d.todayOrders], ['Total Orders', d.totalOrders], ['Pending Verifications', d.pendingVerifications, d.pendingVerifications > 0], ['Confirmed', d.confirmedOrders], ['Delivered', d.deliveredOrders], ['Revenue (paid)', money(d.totalRevenue)]]
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {tiles.map(([l, v, hot]) => <div key={l as string} className={`card p-4 ${hot ? 'border-amber-400 bg-amber-50' : ''}`}><div className="text-xs text-stone-500">{l}</div><div className="mt-1 text-2xl font-bold">{v as any}</div></div>)}
      </div>
      <div className="card p-4">
        <h2 className="mb-2 font-semibold">⚠ Low stock</h2>
        {d.lowStock.length === 0 ? <div className="text-sm text-stone-400">All good.</div> :
          <table className="w-full text-sm"><tbody>{d.lowStock.map((x: any, i: number) => <tr key={i} className="border-t"><td className="py-1.5">{x.product} <span className="text-stone-500">({x.variant})</span></td><td className={`text-right font-semibold ${x.stock === 0 ? 'text-red-600' : 'text-amber-600'}`}>{x.stock} left</td></tr>)}</tbody></table>}
      </div>
    </div>
  )
}

// ---------------- Orders ----------------
export function Orders() {
  const { money } = useStore()
  const [os, setOs] = useState(''); const [ps, setPs] = useState(''); const [q, setQ] = useState(''); const [page, setPage] = useState(1)
  const params = new URLSearchParams({ page: String(page) }); if (os) params.set('orderStatus', os); if (ps) params.set('paymentStatus', ps); if (q) params.set('q', q)
  const { data, err, reload } = useLoad<Paged<Order>>(`/admin/orders?${params}`)
  const [busy, setBusy] = useState<number | null>(null); const [msg, setMsg] = useState('')

  const run = async (id: number, fn: () => Promise<unknown>) => {
    setBusy(id); setMsg('')
    try { await fn(); await reload() } catch (e) { setMsg((e as Error).message) } finally { setBusy(null) }
  }
  return (
    <div>
      <h1 className="mb-4 text-xl font-bold">Orders & Payment Verification</h1>
      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        <select className="input" value={os} onChange={e => { setOs(e.target.value); setPage(1) }}><option value="">All order statuses</option>{ORDER_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        <select className="input" value={ps} onChange={e => { setPs(e.target.value); setPage(1) }}><option value="">All payment statuses</option>{PAY_STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        <input className="input sm:col-span-2" placeholder="Search order no, phone, name, TrxID…" value={q} onChange={e => { setQ(e.target.value); setPage(1) }} />
      </div>
      {(err || msg) && <div className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err || msg}</div>}
      <div className="space-y-3">
        {data?.items.map(o => (
          <div key={o.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><div className="font-bold text-brand-500">{o.orderNumber}</div><div className="text-xs text-stone-500">{new Date(o.createdAt).toLocaleString()}</div></div>
              <div className="flex flex-wrap items-center gap-2"><StatusBadge value={o.orderStatus} /><StatusBadge value={o.paymentStatus} /><span className="badge bg-stone-100 uppercase">{o.paymentMethod}</span><b>{money(o.totalAmount)}</b></div>
            </div>
            <div className="mt-2 grid gap-3 text-sm md:grid-cols-2">
              <div><div className="font-medium">{o.customerName} · {o.phone}</div><div className="text-stone-600">{o.address} <span className="text-xs">({o.deliveryArea === 'InsideDhaka' ? 'Inside' : 'Outside'} Dhaka)</span></div>{o.note && <div className="text-xs italic text-stone-500">Note: {o.note}</div>}</div>
              <div className="text-stone-600">{o.items.map((i, n) => <div key={n}>{i.productName} ({i.variantLabel}) × {i.quantity}</div>)}</div>
            </div>
            {o.paymentMethod === 'bkash' && (
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg bg-pink-50 p-3 text-sm">
                <span>Sender: <b>{o.senderBkashNumber}</b></span><span>TrxID: <b className="font-mono">{o.transactionId}</b></span><span>Amount: <b>{money(o.totalAmount)}</b></span>
                {o.paymentStatus === 'VerificationPending' && o.orderStatus !== 'Cancelled' && (
                  <span className="ml-auto flex gap-2">
                    <button disabled={busy === o.id} className="btn-green !py-1" onClick={() => run(o.id, () => adminApi.post(`/admin/orders/${o.id}/approve-payment`))}>✓ Approve Payment</button>
                    <button disabled={busy === o.id} className="btn-danger !py-1" onClick={() => confirm('Reject this TrxID?') && run(o.id, () => adminApi.post(`/admin/orders/${o.id}/reject-payment`))}>✗ Reject TrxID</button>
                  </span>)}
              </div>)}
            <div className="mt-3 flex items-center gap-2 text-sm"><span className="text-stone-500">Update status:</span>
              <select className="input !w-auto !py-1" value={o.orderStatus} disabled={busy === o.id} onChange={e => run(o.id, () => adminApi.put(`/admin/orders/${o.id}/status`, { status: e.target.value }))}>{ORDER_STATUSES.map(s => <option key={s}>{s}</option>)}</select></div>
          </div>
        ))}
        {data?.items.length === 0 && <div className="card p-8 text-center text-stone-400">No orders match.</div>}
      </div>
      {data && data.total > data.pageSize && <div className="mt-4 flex justify-center gap-3"><button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button><button className="btn-ghost" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div>
  )
}

// ---------------- Products ----------------
const blankVariant = (n: number): AdminVariant => ({ id: 0, label: '', price: 0, discountPrice: null, stockQuantity: 10, isInStock: true, sortOrder: n })
const blankProduct = (categoryId: number): AdminProduct => ({ id: 0, name: '', slug: '', description: '', origin: '', imageUrl: '', categoryId, isFeatured: false, isActive: true, variants: [blankVariant(1)] })

export function Products() {
  const { money } = useStore()
  const [q, setQ] = useState('')
  const { data, err, reload } = useLoad<AdminProduct[]>(`/admin/products?q=${encodeURIComponent(q)}`)
  const cats = useLoad<Category[]>('/admin/categories').data ?? []
  const [edit, setEdit] = useState<AdminProduct | null>(null); const [msg, setMsg] = useState('')

  const toggle = (p: AdminProduct, qs: string) => adminApi.patch(`/admin/products/${p.id}/toggle?${qs}`).then(reload).catch(e => alert(e.message))
  const setV = (i: number, patch: Partial<AdminVariant>) => setEdit(e => e && ({ ...e, variants: e.variants.map((v, n) => n === i ? { ...v, ...patch } : v) }))
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!edit) return; setMsg('')
    const body = { ...edit, variants: edit.variants.map((v, i) => ({ ...v, price: Number(v.price), discountPrice: v.discountPrice ? Number(v.discountPrice) : null, stockQuantity: Number(v.stockQuantity), sortOrder: i + 1 })) }
    try { edit.id ? await adminApi.put(`/admin/products/${edit.id}`, body) : await adminApi.post('/admin/products', body); setEdit(null); reload() } catch (ex) { setMsg((ex as Error).message) }
  }
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-bold">Products</h1>
        <div className="flex gap-2"><input className="input" placeholder="Search…" value={q} onChange={e => setQ(e.target.value)} />
          <button className="btn-primary whitespace-nowrap" disabled={!cats.length} onClick={() => setEdit(blankProduct(cats[0].id))}>+ Add Product</button></div></div>
      {!cats.length && <div className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Create a category first (Categories menu).</div>}
      {err && <div className="mb-3 text-red-600">{err}</div>}
      <div className="card overflow-x-auto"><table className="w-full text-sm">
        <thead className="bg-stone-50 text-left text-xs text-stone-500"><tr><th className="p-3">Product</th><th>Category</th><th>Variants (price · stock)</th><th>Active</th><th>Featured</th><th /></tr></thead>
        <tbody>{data?.map(p => (
          <tr key={p.id} className="border-t align-top">
            <td className="p-3 font-medium">{p.name}</td><td>{p.category?.name}</td>
            <td className="py-2">{p.variants.map(v => (
              <div key={v.id} className="flex items-center gap-2"><span>{v.label}: {money(v.discountPrice || v.price)} · {v.stockQuantity}</span>
                <label className="text-xs text-stone-500"><input type="checkbox" checked={v.isInStock} onChange={e => toggle(p, `variantId=${v.id}&inStock=${e.target.checked}`)} /> in stock</label></div>))}</td>
            <td><input type="checkbox" checked={p.isActive} onChange={e => toggle(p, `active=${e.target.checked}`)} /></td>
            <td><input type="checkbox" checked={p.isFeatured} onChange={e => toggle(p, `featured=${e.target.checked}`)} /></td>
            <td className="space-x-2 whitespace-nowrap p-3 text-right"><button className="text-brand-500" onClick={() => setEdit(structuredClone(p))}>Edit</button>
              <button className="text-red-600" onClick={() => confirm(`Delete ${p.name}?`) && adminApi.del(`/admin/products/${p.id}`).then(reload).catch(e => alert(e.message))}>Delete</button></td>
          </tr>))}</tbody></table></div>

      {edit && (
        <Modal wide title={edit.id ? 'Edit Product' : 'Add Product'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Name *</label><input required className="input" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /></div>
              <div><label className="label">Category *</label><select className="input" value={edit.categoryId} onChange={e => setEdit({ ...edit, categoryId: Number(e.target.value) })}>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            </div>
            <div><label className="label">Image</label><ImageField value={edit.imageUrl} onChange={v => setEdit({ ...edit, imageUrl: v })} /></div>
            <div><label className="label">Description</label><textarea rows={3} className="input" value={edit.description ?? ''} onChange={e => setEdit({ ...edit, description: e.target.value })} /></div>
            <div><label className="label">Origin / quality notes</label><input className="input" value={edit.origin ?? ''} onChange={e => setEdit({ ...edit, origin: e.target.value })} /></div>
            <div className="flex gap-6 text-sm"><label><input type="checkbox" checked={edit.isActive} onChange={e => setEdit({ ...edit, isActive: e.target.checked })} /> Active (visible in store)</label><label><input type="checkbox" checked={edit.isFeatured} onChange={e => setEdit({ ...edit, isFeatured: e.target.checked })} /> Featured / Top selling</label></div>
            <div>
              <div className="mb-1 flex items-center justify-between"><label className="label !mb-0">Variants — any unit: 250g, 1kg, Jar, Box, Piece, 500ml…</label><button type="button" className="text-sm text-brand-500" onClick={() => setEdit({ ...edit, variants: [...edit.variants, blankVariant(edit.variants.length + 1)] })}>+ Add variant</button></div>
              <div className="space-y-2">{edit.variants.map((v, i) => (
                <div key={i} className="grid grid-cols-2 items-end gap-2 rounded-lg border p-2 sm:grid-cols-[1.2fr_1fr_1fr_0.8fr_auto_auto]">
                  <div><div className="text-[10px] text-stone-500">Label</div><input required className="input" value={v.label} onChange={e => setV(i, { label: e.target.value })} placeholder="1kg" /></div>
                  <div><div className="text-[10px] text-stone-500">Price</div><input required type="number" min={1} className="input" value={v.price || ''} onChange={e => setV(i, { price: Number(e.target.value) })} /></div>
                  <div><div className="text-[10px] text-stone-500">Discount price</div><input type="number" min={0} className="input" value={v.discountPrice ?? ''} onChange={e => setV(i, { discountPrice: e.target.value ? Number(e.target.value) : null })} /></div>
                  <div><div className="text-[10px] text-stone-500">Stock</div><input type="number" min={0} className="input" value={v.stockQuantity} onChange={e => setV(i, { stockQuantity: Number(e.target.value) })} /></div>
                  <label className="pb-2 text-xs"><input type="checkbox" checked={v.isInStock} onChange={e => setV(i, { isInStock: e.target.checked })} /> In stock</label>
                  <button type="button" disabled={edit.variants.length === 1} className="pb-2 text-red-600 disabled:opacity-30" onClick={() => setEdit({ ...edit, variants: edit.variants.filter((_, n) => n !== i) })}>✕</button>
                </div>))}</div>
            </div>
            {msg && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{msg}</div>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary">Save Product</button></div>
          </form>
        </Modal>)}
    </div>
  )
}

// ---------------- Categories / Banners / Home sections ----------------
export const Categories = () => (
  <CrudPage<Category> title="Category" endpoint="/admin/categories" blank={{ name: '', slug: '', icon: '', imageUrl: '', sortOrder: 0, isActive: true, showInNav: true }}
    fields={[{ key: 'name', label: 'Name' }, { key: 'slug', label: 'Slug (optional)', hint: 'Auto-generated from name if empty' }, { key: 'icon', label: 'Icon (emoji)' }, { key: 'imageUrl', label: 'Image', type: 'image' }, { key: 'sortOrder', label: 'Sort order', type: 'number' }, { key: 'isActive', label: 'Active', type: 'checkbox' }, { key: 'showInNav', label: 'Show in top navigation', type: 'checkbox' }]}
    columns={[{ label: 'Name', render: r => `${r.icon ?? ''} ${r.name}` }, { label: 'Slug', render: r => r.slug }, { label: 'Order', render: r => r.sortOrder }, { label: 'Status', render: r => (r.isActive ? 'Active' : 'Hidden') }]} />
)

export const Banners = () => (
  <CrudPage<Banner> title="Banner" endpoint="/admin/banners" blank={{ title: '', subtitle: '', imageUrl: '', buttonText: 'Shop Now', linkUrl: '/shop', bgColor: '#15803d', sortOrder: 0, isActive: true }}
    fields={[{ key: 'title', label: 'Title' }, { key: 'subtitle', label: 'Subtitle' }, { key: 'imageUrl', label: 'Background image (optional)', type: 'image' }, { key: 'bgColor', label: 'Background color (if no image)', type: 'color' }, { key: 'buttonText', label: 'Button text' }, { key: 'linkUrl', label: 'Button link', hint: 'e.g. /shop?category=your-category-slug' }, { key: 'sortOrder', label: 'Sort order', type: 'number' }, { key: 'isActive', label: 'Active', type: 'checkbox' }]}
    columns={[{ label: 'Title', render: r => r.title }, { label: 'Link', render: r => r.linkUrl }, { label: 'Order', render: r => r.sortOrder }, { label: 'Status', render: r => (r.isActive ? 'Active' : 'Hidden') }]} />
)

export function HomeSections() {
  const cats = useLoad<Category[]>('/admin/categories').data ?? []
  return (
    <CrudPage<AdminHomeSection> title="Home Section" endpoint="/admin/home-sections" blank={{ title: '', type: 'Featured', categoryId: null, itemCount: 8, sortOrder: 0, isActive: true }}
      fields={[{ key: 'title', label: 'Section title' }, { key: 'type', label: 'Shows', type: 'select', options: [{ value: 'Featured', label: 'Featured / Top Selling products' }, { value: 'Latest', label: 'Latest products' }, { value: 'Category', label: 'Products from a category' }] },
        { key: 'categoryId', label: 'Category', type: 'select', options: [{ value: '', label: '—' }, ...cats.map(c => ({ value: c.id, label: c.name }))], showIf: v => v.type === 'Category' },
        { key: 'itemCount', label: 'Number of products', type: 'number' }, { key: 'sortOrder', label: 'Sort order', type: 'number' }, { key: 'isActive', label: 'Active', type: 'checkbox' }]}
      columns={[{ label: 'Title', render: r => r.title }, { label: 'Type', render: r => r.type === 'Category' ? `Category: ${cats.find(c => c.id === r.categoryId)?.name ?? '?'}` : r.type }, { label: 'Items', render: r => r.itemCount }, { label: 'Order', render: r => r.sortOrder }, { label: 'Status', render: r => (r.isActive ? 'Active' : 'Hidden') }]} />
  )
}

// ---------------- Settings ----------------
export function SettingsPage() {
  const { data, err } = useLoad<Settings>('/admin/settings')
  const [s, setS] = useState<Settings | null>(null); const [msg, setMsg] = useState(''); const [ok, setOk] = useState(false)
  const v = s ?? data
  if (err) return <div className="text-red-600">{err}</div>
  if (!v) return <div className="text-stone-400">Loading…</div>
  const set = (k: keyof Settings, val: any) => setS({ ...v, [k]: val })
  const text = (k: keyof Settings, label: string, type = 'text') => <div><label className="label">{label}</label><input type={type} className="input" value={(v[k] as any) ?? ''} onChange={e => set(k, type === 'number' ? Number(e.target.value) : e.target.value)} /></div>
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setOk(false)
    try { await adminApi.put('/admin/settings', v); setOk(true) } catch (ex) { setMsg((ex as Error).message) }
  }
  return (
    <form onSubmit={save} className="max-w-3xl space-y-5">
      <h1 className="text-xl font-bold">Store Settings</h1>
      <section className="card space-y-3 p-4"><h2 className="font-semibold">General</h2>
        <div className="grid gap-3 sm:grid-cols-2">{text('storeName', 'Store name')}{text('tagline', 'Tagline')}{text('hotline', 'Hotline')}{text('whatsAppNumber', 'WhatsApp number (with country code, e.g. 8801700000000)')}{text('currencySymbol', 'Currency symbol')}{text('address', 'Address')}</div>
        {text('announcementText', 'Top announcement bar text')}
        <div><label className="label">Footer about text</label><textarea className="input" rows={2} value={v.footerAbout ?? ''} onChange={e => set('footerAbout', e.target.value)} /></div>
        <div><label className="label">Logo</label><ImageField value={v.logoUrl} onChange={x => set('logoUrl', x)} /></div></section>
      <section className="card space-y-3 p-4"><h2 className="font-semibold">Payments</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.bkashEnabled} onChange={e => set('bkashEnabled', e.target.checked)} /> Enable manual bKash payment</label>
        <div className="grid gap-3 sm:grid-cols-2">{text('bkashNumber', 'Store bKash number')}
          <div><label className="label">bKash account type</label><select className="input" value={v.bkashAccountType} onChange={e => set('bkashAccountType', e.target.value)}><option>Personal</option><option>Merchant</option></select></div></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.codEnabled} onChange={e => set('codEnabled', e.target.checked)} /> Enable Cash on Delivery</label></section>
      <section className="card space-y-3 p-4"><h2 className="font-semibold">Delivery & Stock</h2>
        <div className="grid gap-3 sm:grid-cols-2">{text('deliveryInsideDhaka', 'Inside Dhaka charge', 'number')}{text('deliveryOutsideDhaka', 'Outside Dhaka charge', 'number')}{text('freeDeliveryAbove', 'Free delivery above (0 = off)', 'number')}{text('lowStockThreshold', 'Low-stock alert at or below', 'number')}</div></section>
      <section className="card space-y-3 p-4"><h2 className="font-semibold">Info pages (বাংলা)</h2>
        <p className="text-xs text-stone-500">Start a line with <b>## </b> for a heading or <b>- </b> for a bullet point.</p>
        {([['contactText', 'যোগাযোগ (Contact)'], ['returnPolicy', 'পণ্য ফেরত নীতি (Return Policy)'], ['refundPolicy', 'টাকা ফেরত নীতি (Refund Policy)'], ['privacyPolicy', 'গোপনীয়তা নীতি (Privacy Policy)']] as const).map(([k, label]) =>
          <div key={k}><label className="label">{label}</label><textarea className="input" rows={k === 'contactText' ? 3 : 10} value={v[k] ?? ''} onChange={e => set(k, e.target.value)} /></div>)}</section>
      {msg && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{msg}</div>}
      {ok && <div className="rounded-lg bg-leaf-50 p-2 text-sm text-leaf-700">Saved. The storefront will show changes on next page load.</div>}
      <button className="btn-primary">Save Settings</button>
    </form>
  )
}
