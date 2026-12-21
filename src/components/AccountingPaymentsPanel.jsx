import { useEffect, useMemo, useState } from 'react'
import { callApi, getSession } from '../lib/api'
import PaymentDetail, { statusOfPayment } from './PaymentDetail'
import PaymentsGrid, { paidAt } from './PaymentsGrid'
import ListFilterButton, { DateRangeFilterButton, inDateRange, localDay, matchesFilter, sortByColumn, SortSelect } from './ListFilterKit'
import { TrackHero } from './shared/TrackKit'
import { PaymentsListSkeleton } from './shared/Skeleton'

// Accounting → Payments — every payment in the portal in one list, newest first,
// unscoped by client or COI. The same `PaymentsGrid` the client's own Payments
// tab renders, with the Client column switched on, and the same `PaymentDetail`
// behind every row.

// The same key a client's Payments tab writes: only one of the two mounts at a
// time, and Portal's nav clears it between them.
const SELECTED_PAYMENT_KEY = 'wigSelectedPayment'

const sectionStyle = { background: 'var(--wig-card)', border: '1px solid var(--wig-border-soft)', borderRadius: '16px', boxShadow: 'var(--wig-shadow-card)', padding: '24px', marginBottom: '20px' }
const inputStyle = { padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--wig-border-strong)', background: 'var(--wig-input)', color: 'var(--wig-ink)', fontSize: '14px', width: '100%', boxSizing: 'border-box', fontFamily: 'Inter, sans-serif' }
// The Accounting pills — Payments and Payouts — drawn the way the COI and
// client detail strips draw theirs: the active one filled, the other quiet.
const pillStyle = (active) => ({ padding: '7px 16px', background: active ? '#1D64A8' : 'transparent', border: 'none', borderRadius: '999px', boxShadow: active ? '0 2px 8px rgba(29,100,168,0.28)' : 'none', color: active ? '#ffffff' : 'var(--wig-muted)', fontSize: '12.5px', fontWeight: 600, cursor: active ? 'default' : 'pointer', fontFamily: 'Inter, sans-serif', whiteSpace: 'nowrap', marginRight: '4px' })

const ACCOUNTING_PILLS = [
  { key: 'payments', label: 'Payments' },
  { key: 'payouts', label: 'Payouts' },
  { key: 'by_hand', label: 'Paid by Hand' },
]

/** The pill strip under the Accounting hero, shared with PayoutsPanel and TeamPayrollPanel. */
export function AccountingPills({ active, onSelect }) {
  // Team Payroll shows what staff earn (Phase D2), Needs Attention names staff on
  // team share lines (2026-10-07): superadmins only.
  const pills = getSession()?.is_superadmin
    ? [...ACCOUNTING_PILLS, { key: 'needs_attention', label: 'Needs Attention' }, { key: 'team_payroll', label: 'Team Payroll' }, { key: 'intercompany', label: 'VFOS IAG Inter-Company Transfer' }]
    : ACCOUNTING_PILLS
  return (
    <div style={{ display: 'flex', borderBottom: '1px solid var(--wig-border)', marginBottom: '24px', paddingBottom: '10px', flexWrap: 'wrap' }}>
      {pills.map(p => (
        <button key={p.key} type="button" style={pillStyle(active === p.key)}
          onClick={() => { if (active !== p.key && onSelect) onSelect(p.key) }}>
          {p.label}
        </button>
      ))}
    </div>
  )
}

const stageOf = (p) => statusOfPayment(p).label

const NO_DATES = { from: '', to: '' }
// The list arrives newest request first. The two payment-date orders put a
// payment not made yet last, in both directions.
const SORT_OPTIONS = [
  { value: 'request', label: 'Newest request' },
  { value: 'paid_desc', label: 'Payment date: Newest' },
  { value: 'paid_asc', label: 'Payment date: Oldest' },
]
const SORT_COLUMNS = { paid: { get: paidAt, type: 'date' } }

export default function AccountingPaymentsPanel({ onSelectSection, onOpenCoi, onOpenClient, onOpenReceipt }) {
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [listFilter, setListFilter] = useState({})
  const [paidRange, setPaidRange] = useState(NO_DATES)
  const [sortBy, setSortBy] = useState('request')
  // The open payment takes over the whole area, exactly as it does on a client's
  // own Payments tab: its hero is the topmost thing on screen, so this panel's
  // hero and pill stand down until "Back to payments" closes it. Persisted, so a
  // reload on the detail lands on the detail.
  const [selectedPaymentId, setSelectedPaymentId] = useState(() => sessionStorage.getItem(SELECTED_PAYMENT_KEY) || null)

  useEffect(() => { load() }, [])

  async function load() {
    try {
      const data = await callApi('load_all_payments')
      setPayments(data.payments || [])
      setLoadError('')
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Only the states actually present: a status nothing is in would be a filter
  // that can only ever empty the list. No default selection — accounting starts
  // from everything.
  const statusOptions = useMemo(() => [...new Set(payments.map(stageOf))].sort(), [payments])
  const filterGroups = statusOptions.length
    ? [{ key: 'status', label: 'Status', options: statusOptions, get: stageOf }]
    : []

  const q = search.trim().toLowerCase()
  const searched = q
    ? payments.filter(p => (p.client_name || '').toLowerCase().includes(q)
      || (p.client_number || '').toLowerCase().includes(q)
      || (p.coi_name || '').toLowerCase().includes(q)
      || (p.strategy_name || p.strategy_key || '').toLowerCase().includes(q))
    : payments
  const filtered = searched.filter(p => matchesFilter(p, filterGroups, listFilter) && inDateRange(localDay(paidAt(p)), paidRange))
  const sorted = sortBy === 'request' ? filtered : sortByColumn(filtered, { key: 'paid', dir: sortBy === 'paid_desc' ? 'desc' : 'asc' }, SORT_COLUMNS)

  function openPayment(id) {
    setSelectedPaymentId(id)
    if (id == null) sessionStorage.removeItem(SELECTED_PAYMENT_KEY)
    else sessionStorage.setItem(SELECTED_PAYMENT_KEY, String(id))
    window.scrollTo(0, 0)
  }

  if (selectedPaymentId) {
    // Coming back re-reads the list, because a step ticked in the detail changes
    // the row it came from. A payment id that no longer resolves still renders
    // the detail's not-found card, and this same back link clears the key.
    return (
      <PaymentDetail
        paymentId={selectedPaymentId}
        onBack={() => { openPayment(null); load() }}
        onOpenPayment={openPayment}
        onOpenReceipt={onOpenReceipt}
      />
    )
  }

  return (
    <div>
      <TrackHero eyebrow="Accounting" title="Accounting" />
      <AccountingPills active="payments" onSelect={onSelectSection} />

      {/* The hero and the Payments pill above are already known — only the
          toolbar and the list wait on the fetch. */}
      {loading ? (
        <PaymentsListSkeleton withClient />
      ) : loadError ? (
        <div style={sectionStyle}>
          <p style={{ color: '#d93025', fontSize: '13px', margin: 0 }}>{loadError}</p>
        </div>
      ) : payments.length === 0 ? (
        <div style={sectionStyle}>
          <p style={{ fontSize: '13.5px', color: 'var(--wig-muted)', margin: 0 }}>No payments recorded yet.</p>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input type="search" name="search" autoComplete="off" placeholder="Search by client, number, COI, or strategy..."
              value={search} onChange={e => setSearch(e.target.value)}
              style={{ ...inputStyle, flex: 1, minWidth: '220px' }} />
            <SortSelect value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} />
            <DateRangeFilterButton label="Payment date" value={paidRange} onChange={setPaidRange} />
            {filterGroups.length > 0 && <ListFilterButton groups={filterGroups} value={listFilter} onChange={setListFilter} />}
          </div>
          <PaymentsGrid
            payments={sorted}
            showClient
            onOpen={p => openPayment(p.id)}
            onOpenClient={p => onOpenClient && onOpenClient(p.coi_member_number, p.client_id, { returnTo: 'accounting' })}
            onOpenCoi={p => onOpenCoi && onOpenCoi(p.coi_member_number, { returnTo: 'accounting' })}
          />
        </>
      )}
    </div>
  )
}
