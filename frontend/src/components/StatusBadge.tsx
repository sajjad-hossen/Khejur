const colors: Record<string, string> = {
  Pending: 'bg-amber-50 text-amber-700', VerificationPending: 'bg-amber-50 text-amber-700', Unpaid: 'bg-stone-100 text-stone-600',
  Confirmed: 'bg-blue-50 text-blue-700', Processing: 'bg-indigo-50 text-indigo-700', Shipped: 'bg-cyan-50 text-cyan-700',
  Delivered: 'bg-leaf-50 text-leaf-700', Paid: 'bg-leaf-50 text-leaf-700', Cancelled: 'bg-red-50 text-red-600', Rejected: 'bg-red-50 text-red-600',
}
const labels: Record<string, string> = { VerificationPending: 'Verification Pending' }

export default function StatusBadge({ value }: { value: string }) {
  return <span className={`badge ${colors[value] ?? 'bg-stone-100 text-stone-600'}`}>{labels[value] ?? value}</span>
}
