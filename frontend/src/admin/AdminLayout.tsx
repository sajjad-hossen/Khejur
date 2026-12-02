import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { API_BASE, adminApi, api, getToken, setToken } from '../lib/api'

function Login({ onDone }: { onDone: () => void }) {
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { const r = await api.post<{ token: string }>('/admin/login', { username: u, password: p }); setToken(r.token); onDone() }
    catch (ex) { setErr((ex as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="grid min-h-screen place-items-center bg-stone-100 px-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6 shadow-sm">
        <h1 className="text-xl font-bold">Admin Login</h1>
        <div><label className="label">Username</label><input className="input" autoFocus value={u} onChange={e => setU(e.target.value)} /></div>
        <div><label className="label">Password</label><input type="password" className="input" value={p} onChange={e => setP(e.target.value)} /></div>
        {err && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="text-center text-xs text-stone-400">API: {API_BASE}</div>
      </form>
    </div>
  )
}

const links = [['/admin', 'Dashboard'], ['/admin/orders', 'Orders'], ['/admin/products', 'Products'], ['/admin/categories', 'Categories'], ['/admin/banners', 'Banners'], ['/admin/home-sections', 'Home Sections'], ['/admin/settings', 'Settings']]

export default function AdminLayout() {
  const [authed, setAuthed] = useState(!!getToken())
  useEffect(() => { const h = () => setAuthed(false); window.addEventListener('admin-logout', h); return () => window.removeEventListener('admin-logout', h) }, [])
  if (!authed) return <Login onDone={() => setAuthed(true)} />
  void adminApi
  return (
    <div className="min-h-screen bg-stone-100 md:flex">
      <aside className="bg-stone-900 text-stone-200 md:min-h-screen md:w-56">
        <div className="flex items-center justify-between px-4 py-3 md:block"><div className="text-lg font-bold text-white">Admin Panel</div><a href="/" target="_blank" className="text-xs text-stone-400 hover:text-white">View store ↗</a></div>
        <nav className="no-scrollbar flex overflow-x-auto px-2 pb-2 md:flex-col md:pb-0">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-brand-500 text-white' : 'hover:bg-stone-800'}`}>{label}</NavLink>
          ))}
          <button className="whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm text-stone-400 hover:bg-stone-800" onClick={() => { setToken(null); setAuthed(false) }}>Logout</button>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-6"><Outlet /></main>
    </div>
  )
}
