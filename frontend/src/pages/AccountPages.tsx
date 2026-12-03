import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import StatusBadge from '../components/StatusBadge'
import { api, getCustomerToken, qs } from '../lib/api'
import { useAuth, type Session } from '../lib/auth'
import { useStore } from '../lib/store'

type Field = { name: string; label: string; type?: string; auto?: string }

function AuthForm({ title, fields, button, submit, children }: { title: string; fields: Field[]; button: string; submit: (v: Record<string, string>) => Promise<string | void>; children?: ReactNode }) {
  const [v, setV] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true)
    try { setMsg((await submit(v)) || '') } catch (ex) { setErr((ex as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <form onSubmit={onSubmit} className="card space-y-4 p-6">
        <h1 className="text-xl font-bold">{title}</h1>
        {fields.map(f => <div key={f.name}><label className="label" htmlFor={f.name}>{f.label}</label>
          <input id={f.name} required type={f.type ?? 'text'} autoComplete={f.auto} className="input" value={v[f.name] ?? ''} onChange={e => setV({ ...v, [f.name]: e.target.value })} /></div>)}
        {err && <div className="rounded-lg bg-red-50 p-2.5 text-sm text-red-700">{err}</div>}
        {msg && <div className="rounded-lg bg-leaf-50 p-2.5 text-sm text-leaf-700">{msg}</div>}
        <button disabled={busy} className="btn-primary w-full !py-3">{busy ? 'Please wait…' : button}</button>
        <div className="space-y-1 text-center text-sm text-stone-600">{children}</div>
      </form>
    </div>
  )
}

const link = 'font-semibold text-brand-500 underline'
const email: Field = { name: 'email', label: 'Email', type: 'email', auto: 'email' }
const newPassword: Field = { name: 'password', label: 'Password (at least 8 characters)', type: 'password', auto: 'new-password' }

function useFinish() {
  const { signIn } = useAuth(); const nav = useNavigate()
  return (s: Session) => { signIn(s); nav('/account') }
}

export function Login() {
  const done = useFinish()
  return (
    <AuthForm title="Login (লগইন)" button="Login" submit={async v => done(await api.post<Session>('/account/login', v))}
      fields={[{ name: 'identifier', label: 'Phone number or email', auto: 'username' }, { name: 'password', label: 'Password', type: 'password', auto: 'current-password' }]}>
      <p><Link className={link} to="/forgot-password">Forgot password? (পাসওয়ার্ড ভুলে গেছেন?)</Link></p>
      <p>New here? <Link className={link} to="/register">Create an account</Link></p>
    </AuthForm>
  )
}

export function Register() {
  const done = useFinish()
  return (
    <AuthForm title="Create account (নতুন অ্যাকাউন্ট)" button="Register" submit={async v => done(await api.post<Session>('/account/register', v))}
      fields={[{ name: 'name', label: 'Full name', auto: 'name' }, { name: 'phone', label: 'Phone number (01XXXXXXXXX)', type: 'tel', auto: 'tel' }, email, newPassword]}>
      <p>Already registered? <Link className={link} to="/login">Login</Link></p>
    </AuthForm>
  )
}

export function ForgotPassword() {
  return (
    <AuthForm title="Forgot password (পাসওয়ার্ড ভুলে গেছেন)" button="Send reset link" fields={[email]}
      submit={async v => (await api.post<{ message: string }>('/account/forgot-password', v)).message}>
      <p><Link className={link} to="/login">Back to login</Link></p>
    </AuthForm>
  )
}

export function ResetPassword() {
  const done = useFinish()
  const token = useSearchParams()[0].get('token') ?? ''
  return (
    <AuthForm title="Set a new password" button="Save password" fields={[newPassword]} submit={async v => done(await api.post<Session>('/account/reset-password', { token, password: v.password }))}>
      <p><Link className={link} to="/forgot-password">Request a new link</Link></p>
    </AuthForm>
  )
}

export function Account() {
  const { customer, orders, signOut, refresh } = useAuth()
  const { money } = useStore()
  useEffect(refresh, [refresh])
  if (!getCustomerToken()) return <Navigate to="/login" replace />
  if (!customer) return <div className="py-24 text-center text-stone-400">Loading…</div>
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-8">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div><h1 className="text-xl font-bold">{customer.name}</h1><div className="text-sm text-stone-500">{customer.phone} · {customer.email}</div></div>
        <button className="btn-ghost" onClick={signOut}>Logout</button>
      </div>
      <h2 className="text-lg font-bold">My Orders (আমার অর্ডার)</h2>
      {orders.length === 0 && <div className="card p-5 text-sm text-stone-500">No orders yet. <Link className={link} to="/shop">Start shopping</Link></div>}
      {orders.map(o => (
        <Link key={o.orderNumber} to={`/track-order${qs({ orderNumber: o.orderNumber, phone: o.phone })}`} className="card flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
          <div><div className="font-semibold">{o.orderNumber}</div><div className="text-stone-500">{new Date(o.createdAt).toLocaleDateString()}</div></div>
          <StatusBadge value={o.orderStatus} />
          <div className="font-bold text-brand-500">{money(o.totalAmount)}</div>
        </Link>
      ))}
    </div>
  )
}
