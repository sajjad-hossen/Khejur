import { useEffect, useState, type ReactNode } from 'react'
import { adminApi, img } from '../lib/api'

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
      <div className={`card my-6 w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} p-5 shadow-xl`}>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button onClick={onClose} className="text-2xl leading-none">×</button></div>
        {children}
      </div>
    </div>
  )
}

export function ImageField({ value, onChange }: { value?: string | null; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const src = img(value)
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-stone-50">{src && <img src={src} alt="" className="h-full w-full object-cover" />}</div>
        <div className="flex-1 space-y-1.5">
          <input className="input" placeholder="Image URL (https://…) or upload" value={value ?? ''} onChange={e => onChange(e.target.value)} />
          <label className="btn-ghost !py-1 text-xs">{busy ? 'Uploading…' : '⬆ Upload image'}
            <input type="file" accept="image/*" hidden onChange={async e => {
              const f = e.target.files?.[0]; if (!f) return
              setBusy(true); setErr('')
              try { onChange(await adminApi.upload(f)) } catch (ex) { setErr((ex as Error).message) } finally { setBusy(false); e.target.value = '' }
            }} />
          </label>
        </div>
      </div>
      {err && <div className="text-xs text-red-600">{err}</div>}
    </div>
  )
}

export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null); const [err, setErr] = useState('')
  const reload = () => adminApi.get<T>(path).then(d => { setData(d); setErr('') }).catch(e => setErr(e.message))
  useEffect(() => { reload() /* eslint-disable-next-line */ }, [path])
  return { data, err, reload }
}

export type Field = { key: string; label: string; type?: 'text' | 'number' | 'checkbox' | 'image' | 'select' | 'color' | 'textarea'; options?: { value: string | number; label: string }[]; hint?: string; showIf?: (v: any) => boolean }

/** Generic list + modal-form page for simple entities (categories, banners, home sections). */
export function CrudPage<T extends { id: number }>({ title, endpoint, fields, blank, columns, onChanged }: {
  title: string; endpoint: string; fields: Field[]; blank: Partial<T>
  columns: { label: string; render: (r: T) => ReactNode }[]; onChanged?: () => void
}) {
  const { data, err, reload } = useLoad<T[]>(endpoint)
  const [edit, setEdit] = useState<any | null>(null); const [msg, setMsg] = useState('')
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('')
    const body = { ...edit }
    fields.forEach(f => { if (f.type === 'number' || f.type === 'select') { const v = body[f.key]; body[f.key] = v === '' || v === null || v === undefined ? null : Number.isNaN(Number(v)) ? v : Number(v) } })
    try { edit.id ? await adminApi.put(`${endpoint}/${edit.id}`, body) : await adminApi.post(endpoint, body); setEdit(null); reload(); onChanged?.() }
    catch (ex) { setMsg((ex as Error).message) }
  }
  const del = async (r: T) => {
    if (!confirm('Delete this item?')) return
    try { await adminApi.del(`${endpoint}/${r.id}`); reload(); onChanged?.() } catch (ex) { alert((ex as Error).message) }
  }
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h1 className="text-xl font-bold">{title}</h1><button className="btn-primary" onClick={() => setEdit({ ...blank })}>+ Add New</button></div>
      {err && <div className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</div>}
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs text-stone-500"><tr>{columns.map(c => <th key={c.label} className="p-3">{c.label}</th>)}<th /></tr></thead>
          <tbody>
            {data?.map(r => (
              <tr key={r.id} className="border-t">{columns.map(c => <td key={c.label} className="p-3">{c.render(r)}</td>)}
                <td className="space-x-2 whitespace-nowrap p-3 text-right"><button className="text-brand-500" onClick={() => setEdit({ ...r })}>Edit</button><button className="text-red-600" onClick={() => del(r)}>Delete</button></td></tr>
            ))}
            {data?.length === 0 && <tr><td colSpan={columns.length + 1} className="p-6 text-center text-stone-400">Nothing here yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal title={edit.id ? `Edit ${title}` : `Add ${title}`} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-3">
            {fields.filter(f => !f.showIf || f.showIf(edit)).map(f => (
              <div key={f.key}>
                {f.type === 'checkbox'
                  ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!edit[f.key]} onChange={e => setEdit({ ...edit, [f.key]: e.target.checked })} />{f.label}</label>
                  : <>
                    <label className="label">{f.label}</label>
                    {f.type === 'image' ? <ImageField value={edit[f.key]} onChange={v => setEdit({ ...edit, [f.key]: v })} />
                      : f.type === 'select' ? <select className="input" value={edit[f.key] ?? ''} onChange={e => setEdit({ ...edit, [f.key]: e.target.value })}>{f.options!.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                      : f.type === 'textarea' ? <textarea className="input" rows={3} value={edit[f.key] ?? ''} onChange={e => setEdit({ ...edit, [f.key]: e.target.value })} />
                      : <input className="input" type={f.type === 'number' ? 'number' : f.type === 'color' ? 'color' : 'text'} value={edit[f.key] ?? ''} onChange={e => setEdit({ ...edit, [f.key]: e.target.value })} />}
                    {f.hint && <div className="mt-0.5 text-xs text-stone-400">{f.hint}</div>}
                  </>}
              </div>
            ))}
            {msg && <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{msg}</div>}
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary">Save</button></div>
          </form>
        </Modal>
      )}
    </div>
  )
}
