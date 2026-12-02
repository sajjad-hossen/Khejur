import { useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { api, qs } from '../lib/api'
import { useStore } from '../lib/store'
import type { Order } from '../lib/types'
import StatusBadge from '../components/StatusBadge'
import { BkashBox } from './Checkout'

export function OrderSuccess() {
  const { orderNumber } = useParams()
  const order = (useLocation().state as { order?: Order } | null)?.order
  const { money, settings } = useStore()
  return (
    <div className="mx-auto max-w-xl px-4 py-12 text-center">
      <div className="text-6xl">🎉</div>
      <h1 className="mt-3 text-2xl font-bold text-leaf-700">Thank you! Your order is placed.</h1>
      <div className="card mt-6 space-y-2 p-5">
        <div className="text-sm text-stone-500">Your Order Number</div>
        <div className="text-3xl font-bold tracking-wide text-brand-500">{orderNumber}</div>
        {order && <div className="text-sm">Total: <b>{money(order.totalAmount)}</b> · <StatusBadge value={order.paymentStatus} /></div>}
        {order?.paymentMethod === 'bkash' && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">We'll verify your bKash payment shortly and confirm your order.</p>}
        {order?.paymentMethod === 'cod' && <p className="rounded-lg bg-leaf-50 p-3 text-sm text-leaf-700">Please keep {money(order.totalAmount)} ready to pay on delivery.</p>}
        <p className="text-xs text-stone-500">Save this number. Use it with your phone number to track your order.</p>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to={`/track-order${qs({ orderNumber, phone: order?.phone })}`} className="btn-primary">Track Order</Link>
        <Link to="/shop" className="btn-ghost">Continue Shopping</Link>
        {settings.whatsAppNumber && <a className="btn-green" target="_blank" rel="noreferrer" href={`https://wa.me/${settings.whatsAppNumber.replace(/\D/g, '')}?text=${encodeURIComponent(`Hello, my order number is ${orderNumber}`)}`}>💬 WhatsApp us</a>}
      </div>
    </div>
  )
}

const steps = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered']

export function TrackOrder() {
  const [sp] = useSearchParams()
  const { money } = useStore()
  const [orderNumber, setN] = useState(sp.get('orderNumber') ?? '')
  const [phone, setP] = useState(sp.get('phone') ?? '')
  const [order, setOrder] = useState<Order | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [fix, setFix] = useState({ senderNumber: '', transactionId: '' })

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault(); setErr(''); setBusy(true)
    try { setOrder(await api.get<Order>(`/orders/track${qs({ orderNumber: orderNumber.trim(), phone })}`)) }
    catch (ex) { setOrder(null); setErr((ex as Error).message) } finally { setBusy(false) }
  }
  const resubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('')
    try { setOrder(await api.post<Order>('/orders/resubmit-payment', { orderNumber, phone, ...fix })) } catch (ex) { setErr((ex as Error).message) }
  }

  const idx = order ? steps.indexOf(order.orderStatus) : -1
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-4 text-2xl font-bold">Track Your Order</h1>
      <form onSubmit={search} className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto]">
        <input required className="input uppercase" placeholder="Order Number (ORD-2026-1001)" value={orderNumber} onChange={e => setN(e.target.value)} />
        <input required inputMode="numeric" maxLength={11} className="input" placeholder="Phone (01XXXXXXXXX)" value={phone} onChange={e => setP(e.target.value.replace(/\D/g, ''))} />
        <button className="btn-primary" disabled={busy}>{busy ? '…' : 'Track'}</button>
      </form>
      {err && <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {order && (
        <div className="card mt-5 space-y-4 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><div className="text-xs text-stone-500">Order</div><div className="text-xl font-bold text-brand-500">{order.orderNumber}</div></div>
            <div className="space-y-1 text-right text-xs"><div>Order: <StatusBadge value={order.orderStatus} /></div><div>Payment: <StatusBadge value={order.paymentStatus} /></div></div>
          </div>
          {order.orderStatus !== 'Cancelled' ? (
            <div className="flex items-center">
              {steps.map((s, i) => (
                <div key={s} className="flex flex-1 flex-col items-center text-center">
                  <div className="flex w-full items-center"><div className={`h-0.5 flex-1 ${i === 0 ? 'opacity-0' : i <= idx ? 'bg-leaf-600' : 'bg-stone-200'}`} /><div className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs text-white ${i <= idx ? 'bg-leaf-600' : 'bg-stone-300'}`}>{i <= idx ? '✓' : ''}</div><div className={`h-0.5 flex-1 ${i === steps.length - 1 ? 'opacity-0' : i < idx ? 'bg-leaf-600' : 'bg-stone-200'}`} /></div>
                  <div className="mt-1 text-[10px] sm:text-xs">{s}</div>
                </div>
              ))}
            </div>
          ) : <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">This order was cancelled.</div>}
          <div className="divide-y text-sm">
            {order.items.map((i, n) => <div key={n} className="flex justify-between py-1.5"><span>{i.productName} <span className="text-stone-500">({i.variantLabel}) × {i.quantity}</span></span><span>{money(i.unitPrice * i.quantity)}</span></div>)}
            <div className="flex justify-between py-1.5"><span>Delivery</span><span>{money(order.deliveryCharge)}</span></div>
            <div className="flex justify-between py-1.5 text-base font-bold"><span>Total</span><span>{money(order.totalAmount)}</span></div>
          </div>
          {order.paymentStatus === 'Rejected' && order.paymentMethod === 'bkash' && order.orderStatus !== 'Cancelled' && (
            <form onSubmit={resubmit}>
              <p className="mb-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">We couldn't verify your payment. Please re-check and submit the correct details.</p>
              <BkashBox amount={order.totalAmount}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input required className="input" inputMode="numeric" maxLength={11} placeholder="Your bKash number" value={fix.senderNumber} onChange={e => setFix({ ...fix, senderNumber: e.target.value.replace(/\D/g, '') })} />
                  <input required className="input uppercase" placeholder="TrxID" value={fix.transactionId} onChange={e => setFix({ ...fix, transactionId: e.target.value.replace(/\s/g, '') })} />
                </div>
                <button className="btn-primary w-full">Re-submit Payment</button>
              </BkashBox>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
