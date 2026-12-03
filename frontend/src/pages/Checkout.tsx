import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { api } from '../lib/api'
import { lineTotal, orderItems, useCart, useStore } from '../lib/store'
import type { Order } from '../lib/types'

export function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className="btn-ghost !px-3 !py-1 text-xs" onClick={async () => {
      try { await navigator.clipboard.writeText(text) } catch { /* ignore */ }
      setDone(true); setTimeout(() => setDone(false), 1800)
    }}>{done ? '✓ Copied' : '📋 Copy Number'}</button>
  )
}

export function BkashBox({ amount, children }: { amount: number; children: React.ReactNode }) {
  const { settings, money } = useStore()
  return (
    <div className="space-y-3 rounded-xl border border-pink-200 bg-pink-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs text-stone-500">Send Money to bKash ({settings.bkashAccountType})</div>
          <div className="text-xl font-bold tracking-wide text-pink-700">{settings.bkashNumber}</div>
        </div>
        {settings.bkashNumber && <CopyButton text={settings.bkashNumber} />}
      </div>
      <div className="rounded-lg bg-white p-3 text-sm">Amount to send: <b className="text-lg text-brand-500">{money(amount)}</b></div>
      <ol className="list-decimal space-y-0.5 pl-5 text-xs text-stone-600">
        <li>Open your bKash app and choose <b>{settings.bkashAccountType === 'Merchant' ? 'Payment' : 'Send Money'}</b>.</li>
        <li>Enter the number above and send exactly <b>{money(amount)}</b>.</li>
        <li>Copy the <b>Transaction ID (TrxID)</b> from the confirmation SMS.</li>
        <li>Enter your bKash number and the TrxID below.</li>
      </ol>
      {children}
    </div>
  )
}

export default function Checkout() {
  const { lines, subtotal, clear, setOpen } = useCart()
  const { settings, money } = useStore()
  const nav = useNavigate()
  const methods = [settings.bkashEnabled && 'bkash', settings.codEnabled && 'cod'].filter(Boolean) as string[]
  const [f, setF] = useState({ customerName: '', phone: '', email: '', address: '', note: '', deliveryArea: 'InsideDhaka', paymentMethod: methods[0] ?? '', senderNumber: '', transactionId: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const set = (k: string, v: string) => setF(x => ({ ...x, [k]: v }))
  const { customer } = useAuth()
  useEffect(() => { if (customer) setF(x => ({ ...x, customerName: x.customerName || customer.name, phone: x.phone || customer.phone, email: x.email || customer.email })) }, [customer])

  const free = settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove
  const delivery = free ? 0 : f.deliveryArea === 'InsideDhaka' ? settings.deliveryInsideDhaka : settings.deliveryOutsideDhaka
  const total = subtotal + delivery

  if (lines.length === 0) return <div className="py-24 text-center text-stone-500">Your cart is empty. <Link to="/shop" className="text-brand-500 underline">Start shopping</Link></div>

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    if (!/^01[3-9]\d{8}$/.test(f.phone)) return setErr('Enter a valid phone number like 01XXXXXXXXX.')
    if (f.paymentMethod === 'bkash') {
      if (!/^01[3-9]\d{8}$/.test(f.senderNumber)) return setErr('Enter the bKash number you sent money from.')
      if (!f.transactionId.trim()) return setErr('Enter your bKash Transaction ID (TrxID).')
    }
    setBusy(true)
    try {
      const order = await api.post<Order>('/orders', { ...f, items: lines.flatMap(orderItems) })
      clear(); setOpen(false)
      nav(`/order-success/${order.orderNumber}`, { state: { order } })
    } catch (ex) { setErr((ex as Error).message) } finally { setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-5">
        <section className="card space-y-4 p-4 md:p-5">
          <h2 className="text-lg font-bold">Delivery Information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Full Name *</label><input required className="input" value={f.customerName} onChange={e => set('customerName', e.target.value)} placeholder="আপনার নাম" /></div>
            <div><label className="label">Phone Number *</label><input required inputMode="numeric" maxLength={11} className="input" value={f.phone} onChange={e => set('phone', e.target.value.replace(/\D/g, ''))} placeholder="01XXXXXXXXX" /></div>
          </div>
          <div><label className="label">Email (optional, for order updates / অর্ডার আপডেটের জন্য)</label><input type="email" autoComplete="email" className="input" value={f.email} onChange={e => set('email', e.target.value)} placeholder="you@example.com" /></div>
          <div>
            <label className="label">Delivery Area *</label>
            <div className="grid grid-cols-2 gap-3">
              {[['InsideDhaka', 'Inside Dhaka', settings.deliveryInsideDhaka], ['OutsideDhaka', 'Outside Dhaka', settings.deliveryOutsideDhaka]].map(([v, l, c]) => (
                <label key={v as string} className={`cursor-pointer rounded-lg border p-3 text-sm ${f.deliveryArea === v ? 'border-brand-500 bg-brand-50' : 'border-stone-300'}`}>
                  <input type="radio" className="mr-2 accent-orange-600" checked={f.deliveryArea === v} onChange={() => set('deliveryArea', v as string)} />{l} <span className="text-stone-500">({money(c as number)})</span>
                </label>
              ))}
            </div>
          </div>
          <div><label className="label">Full Address *</label><textarea required rows={2} className="input" value={f.address} onChange={e => set('address', e.target.value)} placeholder="House, road, area, district" /></div>
          <div><label className="label">Order Note (optional)</label><input className="input" value={f.note} onChange={e => set('note', e.target.value)} /></div>
        </section>

        <section className="card space-y-4 p-4 md:p-5">
          <h2 className="text-lg font-bold">Payment Method</h2>
          {methods.length === 0 && <div className="text-sm text-red-600">No payment method is available right now. Please contact us.</div>}
          <div className="grid gap-3 sm:grid-cols-2">
            {settings.bkashEnabled && <label className={`cursor-pointer rounded-lg border p-3 text-sm font-medium ${f.paymentMethod === 'bkash' ? 'border-pink-500 bg-pink-50' : 'border-stone-300'}`}><input type="radio" className="mr-2" checked={f.paymentMethod === 'bkash'} onChange={() => set('paymentMethod', 'bkash')} />bKash (Send Money)</label>}
            {settings.codEnabled && <label className={`cursor-pointer rounded-lg border p-3 text-sm font-medium ${f.paymentMethod === 'cod' ? 'border-leaf-600 bg-leaf-50' : 'border-stone-300'}`}><input type="radio" className="mr-2" checked={f.paymentMethod === 'cod'} onChange={() => set('paymentMethod', 'cod')} />Cash on Delivery</label>}
          </div>
          {f.paymentMethod === 'bkash' && (
            <BkashBox amount={total}>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className="label">Your bKash Number (sender) *</label><input inputMode="numeric" maxLength={11} className="input" value={f.senderNumber} onChange={e => set('senderNumber', e.target.value.replace(/\D/g, ''))} placeholder="01XXXXXXXXX" /></div>
                <div><label className="label">bKash Transaction ID (TrxID) *</label><input className="input uppercase" value={f.transactionId} onChange={e => set('transactionId', e.target.value.replace(/\s/g, ''))} placeholder="e.g. 9AB1C2D3EF" /></div>
              </div>
            </BkashBox>
          )}
          {f.paymentMethod === 'cod' && <p className="rounded-lg bg-leaf-50 p-3 text-sm text-leaf-700">Pay {money(total)} in cash when your order arrives.</p>}
        </section>
      </div>

      <aside className="card h-fit space-y-3 p-4 lg:sticky lg:top-36">
        <h2 className="text-lg font-bold">Order Summary</h2>
        <div className="max-h-60 space-y-2 overflow-y-auto">
          {lines.map(l => <div key={l.variantId} className="flex justify-between gap-2 text-sm"><span>{l.name} <span className="text-stone-500">({l.tiers ? `${l.qty} kg` : `${l.variantLabel} × ${l.qty}`})</span></span><span className="font-medium">{money(lineTotal(l))}</span></div>)}
        </div>
        <div className="space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{money(subtotal)}</span></div>
          <div className="flex justify-between"><span>Delivery</span><span>{delivery === 0 ? 'Free' : money(delivery)}</span></div>
          <div className="flex justify-between border-t pt-2 text-lg font-bold"><span>Total</span><span className="text-brand-500">{money(total)}</span></div>
        </div>
        {err && <div className="rounded-lg bg-red-50 p-2.5 text-sm text-red-700">{err}</div>}
        <button disabled={busy || !f.paymentMethod} className="btn-primary w-full !py-3">{busy ? 'Placing order…' : 'Place Order'}</button>
      </aside>
    </form>
  )
}
