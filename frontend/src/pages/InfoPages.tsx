import { useStore } from '../lib/store'

// Page text comes from Admin → Settings. "## " starts a heading, "- " a bullet.
function RichText({ text }: { text: string }) {
  return (
    <div className="text-sm leading-7 text-stone-700">
      {text.split('\n').map((raw, i) => {
        const line = raw.trim()
        if (!line) return <div key={i} className="h-2" />
        if (line.startsWith('## ')) return <h2 key={i} className="mt-4 text-base font-semibold text-stone-900">{line.slice(3)}</h2>
        if (line.startsWith('- ')) return <div key={i} className="flex gap-2 pl-2"><span>•</span><span>{line.slice(2)}</span></div>
        return <p key={i}>{line}</p>
      })}
    </div>
  )
}

function InfoPage({ title, field }: { title: string; field: 'contactText' | 'returnPolicy' | 'refundPolicy' | 'privacyPolicy' }) {
  const { settings } = useStore()
  const wa = settings.whatsAppNumber?.replace(/\D/g, '')
  return (
    <div lang="bn" className="mx-auto max-w-3xl px-4 py-8">
      <div className="card space-y-5 p-5 md:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        <RichText text={settings[field] ?? ''} />
        <div className="space-y-2 rounded-lg bg-leaf-50 p-4 text-sm">
          {settings.hotline && <p>📞 ফোন: <a className="font-semibold underline" href={`tel:${settings.hotline}`}>{settings.hotline}</a></p>}
          {settings.address && <p>📍 ঠিকানা: {settings.address}</p>}
          {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="btn-green">💬 WhatsApp-এ মেসেজ দিন</a>}
        </div>
      </div>
    </div>
  )
}

export const Contact = () => <InfoPage title="যোগাযোগ" field="contactText" />
export const ReturnPolicy = () => <InfoPage title="পণ্য ফেরত নীতি" field="returnPolicy" />
export const RefundPolicy = () => <InfoPage title="টাকা ফেরত নীতি" field="refundPolicy" />
export const PrivacyPolicy = () => <InfoPage title="গোপনীয়তা নীতি" field="privacyPolicy" />
