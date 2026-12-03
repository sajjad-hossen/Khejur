import { Link, useNavigate } from 'react-router-dom'
import { img } from '../lib/api'
import { useCart, useStore, lineTotal } from '../lib/store'

export function QtyPicker({ qty, onChange, max }: { qty: number; onChange: (n: number) => void; max?: number }) {
  return (
    <div className="inline-flex items-center overflow-hidden rounded-lg border border-stone-300">
      <button type="button" className="h-8 w-8 hover:bg-stone-100" onClick={() => onChange(qty - 1)} disabled={qty <= 1} aria-label="Decrease">−</button>
      <input type="number" min={1} max={max} value={qty} aria-label="Quantity" className="w-14 border-x border-stone-300 py-1 text-center text-sm font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        onChange={e => { const n = Math.floor(Number(e.target.value)); if (n >= 1) onChange(max !== undefined ? Math.min(n, max) : n) }} />
      <button type="button" className="h-8 w-8 hover:bg-stone-100" onClick={() => onChange(qty + 1)} disabled={max !== undefined && qty >= max} aria-label="Increase">+</button>
    </div>
  )
}

export default function CartDrawer() {
  const { lines, open, setOpen, setQty, remove, subtotal, count } = useCart()
  const { money } = useStore()
  const nav = useNavigate()

  return (
    <div className={`fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-black/40 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} />
      <aside className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-xl transition-transform ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex items-center justify-between border-b p-4"><h2 className="text-lg font-bold">Your Cart ({count})</h2><button onClick={() => setOpen(false)} className="text-2xl leading-none" aria-label="Close">×</button></div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {lines.length === 0 && <div className="py-16 text-center text-stone-500">Your cart is empty.<br /><Link to="/shop" onClick={() => setOpen(false)} className="mt-3 inline-block text-brand-500 underline">Continue shopping</Link></div>}
          {lines.map(l => (
            <div key={l.variantId} className="flex gap-3 rounded-lg border border-stone-200 p-2">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-brand-50">
                {l.imageUrl ? <img src={img(l.imageUrl)!} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-2xl font-bold text-brand-500">{l.name[0]}</div>}
              </div>
              <div className="min-w-0 flex-1">
                <Link to={`/product/${l.slug}`} onClick={() => setOpen(false)} className="line-clamp-1 text-sm font-semibold">{l.name}</Link>
                <div className="text-xs text-stone-500">{l.tiers ? `${l.qty} kg` : `${l.variantLabel} · ${money(l.price)}`}</div>
                <div className="mt-1 flex items-center justify-between">
                  <QtyPicker qty={l.qty} max={l.max} onChange={n => setQty(l.variantId, n)} />
                  <span className="text-sm font-bold">{money(lineTotal(l))}</span>
                </div>
              </div>
              <button onClick={() => remove(l.variantId)} className="self-start text-stone-400 hover:text-red-600" aria-label="Remove">🗑</button>
            </div>
          ))}
        </div>
        {lines.length > 0 && (
          <div className="space-y-3 border-t p-4">
            <div className="flex justify-between font-semibold"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <p className="text-xs text-stone-500">Delivery charge is calculated at checkout.</p>
            <button className="btn-primary w-full !py-3" onClick={() => { setOpen(false); nav('/checkout') }}>Proceed to Checkout</button>
          </div>
        )}
      </aside>
    </div>
  )
}
