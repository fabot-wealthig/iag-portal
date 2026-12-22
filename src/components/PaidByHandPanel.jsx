import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { callApi } from '../lib/api'
import PaymentDetail from './PaymentDetail'
import { AccountingPills } from './AccountingPaymentsPanel'
import ListFilterButton, { filterPillStyle, matchesFilter, useHeaderSort, sortByColumn, SortHeader } from './ListFilterKit'
import { NameLink, TrackHero } from './shared/TrackKit'
import { ClientOverviewSkeleton } from './shared/Skeleton'
import CoiName, { coiLine } from './shared/CoiName'
import { FeeLineList } from './shared/FeeLinesField'
import { sandboxTagStyle } from '../lib/stripeMode'
import { lessWithheld, moneyText, payDateShort, PAYOUT_BLUE, PAYOUT_ORANGE, spreadWithheld, WITHHOLDING_NAME } from '../lib/payoutText'
import { buttonStyle, errorTextStyle, inputStyle as fieldStyle, okTextStyle, primaryButtonStyle, withBusy } from './shared/actionStyles'

// Accounting → Paid by Hand — everything owed to somebody the portal does not pay
// itself: ERT, VFO Services, GFX, the law firm, and the COIs paid by check or ACH
// (Brittany, 2026-12-21). Client Overview's table, banded by WHO IS OWED. A row
// opens its payment; the box beside it picks it, and the band's bar then checks off
// everything picked at once (Jake, 2026-12-21: no opening each one). Picking and
// confirming are two presses because a check-off says money was paid and blocks a
// refund. It goes through the payment page's own actions, one payment at a time.
//
// Each band downloads as a list, so ERT's or VFO's can be sent to Tracy without
// showing what anybody else is owed.

// The same key every Accounting panel writes; Portal's nav clears it between them.
const SELECTED_PAYMENT_KEY = 'wigSelectedPayment'
const RETURN_TO = 'accounting_by_hand'
const COLS = 7

const sectionStyle = { background: 'var(--wig-card)', border: '1px solid var(--wig-border-soft)', borderRadius: '16px', boxShadow: 'var(--wig-shadow-card)', padding: '24px', marginBottom: '20px' }
const inputStyle = { padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--wig-border-strong)', background: 'var(--wig-input)', color: 'var(--wig-ink)', fontSize: '14px', width: '100%', boxSizing: 'border-box', fontFamily: 'Inter, sans-serif' }
const tableStyle = { width: '100%', borderCollapse: 'separate', borderSpacing: 0, tableLayout: 'auto', fontFamily: 'Inter, sans-serif' }
const thStyle = { textAlign: 'left', padding: '12px 14px', background: 'var(--wig-input)', borderBottom: '1px solid var(--wig-border-soft)', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--wig-muted)', whiteSpace: 'nowrap' }
const tdStyle = { padding: '11px 14px', borderBottom: '1px solid var(--wig-border-soft)', fontSize: '13px', color: 'var(--wig-ink)', verticalAlign: 'middle', whiteSpace: 'nowrap' }
const bandStyle = { padding: '12px 14px', background: 'var(--wig-input)', borderBottom: '1px solid var(--wig-border-soft)' }

const PARTNER_ORDER = ['ert', 'vfo', 'gfx', 'law_firm']

const cents = (v) => Math.round(Number(v) * 100)
// Added in cents, so a long list cannot drift by a penny.
const amountOf = (row) => row.items.reduce((s, i) => s + cents(i.amount), 0) / 100
const totalOf = (rows) => rows.reduce((s, r) => s + cents(amountOf(r)), 0) / 100
// A sandbox payment is never in a real total: it bands on its own, last.
const bandKey = (r) => `${r.payee_key}${r.sandbox ? '|sandbox' : ''}`
const bandName = (r) => `${r.payee_name}${r.sandbox ? ' (Sandbox)' : ''}`
const forText = (r) => r.items.map(i => i.label).join(', ')
// A COI's check or ACH is RECORDED (with its number); everything else is checked off.
const CHECK_STEP = 'rev_share'
const needsCheck = (r) => r.items.some(i => i.step === CHECK_STEP)
// What a COI owes back (Overpayment Reconciliation) comes off the check or ACH they
// are sent: the COI's whole balance, so it is taken once across the payments given.
const withheldFrom = (rows) => {
  const checks = rows.filter(needsCheck)
  return checks.length ? Math.min(Number(checks[0].withhold_balance) || 0, totalOf(checks)) : 0
}
/** payment_id -> what comes off that line: the picked ones first, as they are what gets paid. */
function withheldByRow(rows, picked) {
  const order = [...picked, ...rows.filter(r => !picked.includes(r))].filter(needsCheck)
  const taken = spreadWithheld(order.map(amountOf), order[0]?.withhold_balance)
  return new Map(order.map((r, i) => [r.payment_id, taken[i]]))
}
const pickKey = (r) => `${bandKey(r)}|${r.payment_id}`
const paymentsText = (n) => `${n} ${n === 1 ? 'payment' : 'payments'}`

/** "12/21/2026" from an Eastern calendar day, never through a timezone. */
function dayText(day) {
  const [y, m, d] = String(day || '').slice(0, 10).split('-')
  return y && m && d ? `${m}/${d}/${y}` : '—'
}

/** The rows as bands: ERT, VFO, GFX, the law firm, then COIs by name; sandbox last. */
function bandsOf(rows) {
  const bands = new Map()
  for (const r of rows) {
    const key = bandKey(r)
    if (!bands.has(key)) bands.set(key, { key, name: bandName(r), payee: r.payee_key, sandbox: r.sandbox, rows: [] })
    bands.get(key).rows.push(r)
  }
  const rank = (b) => { const i = PARTNER_ORDER.indexOf(b.payee); return i === -1 ? PARTNER_ORDER.length : i }
  return [...bands.values()].sort((a, b) => (a.sandbox - b.sandbox) || (rank(a) - rank(b)) || a.name.localeCompare(b.name))
}

// One CSV cell. A leading = + - @ would run as a formula in Excel, so it is
// quoted out: client and COI names are typed by people.
function csvCell(v) {
  const s = v == null ? '' : String(v)
  const safe = typeof v !== 'number' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** A band as a spreadsheet: a column per kind of money, so ERT's part and the COI's read apart. */
export function bandCsv(band) {
  const labels = [...new Set(band.rows.flatMap(r => r.items.map(i => i.label)))]
  const ofLabel = (r, label) => r.items.filter(i => i.label === label).reduce((s, i) => s + cents(i.amount), 0) / 100
  const money = (n) => Number(n).toFixed(2)
  const lines = [
    ['Client number', 'Client', 'COI', 'Strategy', 'Date cleared', ...labels, 'Total'].map(csvCell),
    ...band.rows.map(r => [
      ...[r.client_number, r.client_name, coiLine(r.coi_company, r.coi_name), r.strategy, dayText(r.cleared_on)].map(csvCell),
      ...labels.map(l => { const n = ofLabel(r, l); return n ? money(n) : '' }),
      money(amountOf(r)),
    ]),
    ['Total', '', '', '', '', ...labels.map(l => money(band.rows.reduce((s, r) => s + cents(ofLabel(r, l)), 0) / 100)), money(totalOf(band.rows))],
  ]
  const withheld = withheldFrom(band.rows)
  if (withheld > 0) {
    const last = (label, n) => [label, '', '', '', '', ...labels.map(() => ''), money(n)]
    lines.push(last(WITHHOLDING_NAME, -withheld), last('Amount to pay', lessWithheld(totalOf(band.rows), withheld)))
  }
  return lines.map(l => l.join(',')).join('\r\n')
}

// `filtered`: only some of what they are owed, and the file has to say so.
function downloadBand(band, filtered) {
  const now = new Date()
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  // The byte order mark is what makes Excel read an accented name correctly.
  const url = URL.createObjectURL(new Blob(['\ufeff' + bandCsv(band)], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${band.name.replace(/[^\w ()-]+/g, '').trim()} owed ${day}${filtered ? ' (filtered)' : ''}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function PaidByHandPanel({ onSelectSection, onOpenCoi, onOpenClient, onOpenReceipt }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [listFilter, setListFilter] = useState({})
  // Bands start closed, so every total is on one screen; a search or filter opens them.
  const [toggled, setToggled] = useState({})
  const [picked, setPicked] = useState({})
  // { band, done, total } while a run is going; then what it did, with its undo.
  const [run, setRun] = useState(null)
  const [notice, setNotice] = useState(null)
  const { sort: colSort, onSort } = useHeaderSort()
  const [selectedPaymentId, setSelectedPaymentId] = useState(() => sessionStorage.getItem(SELECTED_PAYMENT_KEY) || null)

  useEffect(() => { load() }, [])

  // The result and its Undo sit above a list that may be scrolled far down.
  const noticeRef = useRef(null)
  useEffect(() => { if (notice) noticeRef.current?.scrollIntoView({ block: 'center' }) }, [notice])

  async function load() {
    try {
      const data = await callApi('load_manual_payouts')
      setRows(data.rows || [])
      setLoadError('')
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // One write per step, one after another and never retried. A refusal is kept with
  // its client's name and the rest carry on; the reload then shows what is true.
  async function runWrites(band, jobs, finish) {
    setNotice(null)
    const done = [], failed = new Map()
    for (let i = 0; i < jobs.length; i++) {
      setRun({ band, done: i, total: jobs.length })
      try {
        const { action, payload } = jobs[i]
        // Worked out as the run goes: a refused one must not use up what the next withholds.
        const sent = typeof payload === 'function' ? payload() : payload
        await callApi(action, sent)
        jobs[i].onDone?.(sent)
        done.push(jobs[i])
      } catch (err) {
        // One line per payment, however many of its steps were refused.
        failed.set(jobs[i].row.payment_id, `${jobs[i].row.client_name || ''} ${jobs[i].row.client_number || ''}: ${err.message}`.trim())
      }
    }
    setPicked({})
    await load()
    setRun(null)
    setNotice({ ...finish(done), problems: [...failed.values()] })
  }

  function settle(band, rows, check) {
    let left = withheldFrom(rows)
    const checkJob = (row) => ({
      row,
      action: 'record_check_payment',
      payload: () => ({ payment_id: row.payment_id, paid_by: check.paidBy, check_number: check.number || undefined, paid_on: check.paidOn || undefined, withheld: Math.min(left, amountOf(row)) }),
      onDone: (sent) => { left = lessWithheld(left, sent.withheld) },
    })
    const jobs = rows.flatMap(row => row.items.map(i => i.step === CHECK_STEP
      ? checkJob(row)
      : { row, action: 'update_payment_step', payload: { payment_id: row.payment_id, step: i.step, done: true } }))
    return runWrites(band.key, jobs, (done) => {
      const n = new Set(done.map(j => j.row.payment_id)).size
      const undo = done.filter(j => j.action === 'update_payment_step')
      const recorded = done.length > undo.length
      return {
        text: n === 0 ? '' : `${paymentsText(n)} ${recorded ? 'recorded' : 'checked off'} as paid to ${band.name}.${recorded ? ' The payout statement goes out on the next morning run.' : ''}`,
        // A recorded check has no undo anywhere in the portal; a check-off does.
        undo: undo.length ? { band, jobs: undo.map(j => ({ ...j, payload: { ...j.payload, done: false } })) } : null,
      }
    })
  }

  const undoLast = ({ band, jobs }) => runWrites(band.key, jobs, (done) => ({ text: done.length ? `Undone. ${paymentsText(new Set(done.map(j => j.row.payment_id)).size)} back on the list for ${band.name}.` : '', undo: null }))

  function openPayment(id) {
    setSelectedPaymentId(id)
    if (id == null) sessionStorage.removeItem(SELECTED_PAYMENT_KEY)
    else sessionStorage.setItem(SELECTED_PAYMENT_KEY, String(id))
    window.scrollTo(0, 0)
  }

  const payeeOptions = useMemo(() => bandsOf(rows).map(b => b.name), [rows])
  const strategyOptions = useMemo(() => [...new Set(rows.map(r => r.strategy).filter(Boolean))].sort(), [rows])

  if (selectedPaymentId) {
    // Coming back re-reads the list: a step checked off there leaves it.
    return (
      <PaymentDetail
        paymentId={selectedPaymentId}
        backLabel="← Back to paid by hand"
        onBack={() => { openPayment(null); load() }}
        onOpenPayment={openPayment}
        onOpenReceipt={onOpenReceipt}
      />
    )
  }

  const filterGroups = [
    { key: 'payee', label: 'Owed to', options: payeeOptions, get: bandName },
    { key: 'strategy', label: 'Strategy', options: strategyOptions, get: r => r.strategy || '' },
  ]
  const q = search.trim().toLowerCase()
  const filtered = rows
    .filter(r => !q || [r.client_name, r.client_number, r.coi_name, r.coi_company, r.strategy, r.payee_name].some(v => (v || '').toLowerCase().includes(q)))
    .filter(r => matchesFilter(r, filterGroups, listFilter))
  // A header sorts inside each band; who is owed always stays the grouping.
  const visible = sortByColumn(filtered, colSort, {
    name: { type: 'text', get: r => r.client_name },
    coi: { type: 'text', get: r => `${r.coi_company || ''} ${r.coi_name || ''}`.trim() },
    strategy: { type: 'text', get: r => r.strategy },
    cleared: { type: 'date', get: r => r.cleared_on },
    for: { type: 'text', get: forText },
    amount: { type: 'number', get: amountOf },
  })
  const bands = bandsOf(visible)
  const narrowed = !!q || Object.values(listFilter).some(v => v?.length > 0)
  const isOpen = (b) => toggled[b.key] ?? narrowed

  return (
    <div>
      <TrackHero eyebrow="Accounting" title="Accounting" />
      <AccountingPills active="by_hand" onSelect={onSelectSection} />

      {loading ? (
        <ClientOverviewSkeleton />
      ) : loadError ? (
        <div style={sectionStyle}>
          <p style={{ color: '#d93025', fontSize: '13px', margin: 0 }}>{loadError}</p>
        </div>
      ) : rows.length === 0 ? (
        <div style={sectionStyle}>
          <p style={{ fontSize: '13.5px', color: 'var(--wig-muted)', margin: 0 }}>Nothing is waiting to be paid by hand.</p>
        </div>
      ) : (
        <>
          <p style={{ fontSize: '13px', color: 'var(--wig-muted)', margin: '0 0 14px' }}>
            Cleared payments with money you pay outside the portal. Open a name to see its payments, check the ones you have paid, or click a payment to open it.
          </p>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
            <input type="search" name="search" autoComplete="off" placeholder="Search by client, number, COI, or strategy..."
              value={search} onChange={e => { setSearch(e.target.value); setToggled({}); setPicked({}) }}
              style={{ ...inputStyle, flex: 1, minWidth: '220px' }} />
            <ListFilterButton groups={filterGroups} value={listFilter} onChange={v => { setListFilter(v); setToggled({}); setPicked({}) }} />
          </div>

          {notice && (
            <div ref={noticeRef} role="status" style={{ ...sectionStyle, padding: '14px 18px', marginBottom: '16px' }}>
              {notice.text && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  <p style={{ ...okTextStyle, margin: 0 }}>{notice.text}</p>
                  {notice.undo && <button type="button" disabled={!!run} onClick={() => undoLast(notice.undo)} style={{ ...withBusy(buttonStyle, !!run), padding: '6px 12px', fontSize: '12px' }}>Undo</button>}
                </div>
              )}
              {notice.problems.length > 0 && (
                <div style={{ ...errorTextStyle, margin: notice.text ? '10px 0 0' : 0 }}>
                  {paymentsText(notice.problems.length)} could not be saved. Anything still on the list below is not checked off.
                  {notice.problems.map((p, i) => <div key={i}>{p}</div>)}
                </div>
              )}
            </div>
          )}

          <div style={{ overflowX: 'auto', border: '1px solid var(--wig-border-soft)', borderRadius: '14px', background: 'var(--wig-card)', boxShadow: 'var(--wig-shadow-card)' }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, padding: '12px 0 12px 14px', width: '16px' }} aria-label="Paid" />
                  <th style={thStyle}><SortHeader label="Client" sortKey="name" sort={colSort} onSort={onSort} /></th>
                  <th style={thStyle}><SortHeader label="COI" sortKey="coi" sort={colSort} onSort={onSort} /></th>
                  <th style={thStyle}><SortHeader label="Strategy" sortKey="strategy" sort={colSort} onSort={onSort} /></th>
                  <th style={thStyle}><SortHeader label="Cleared" sortKey="cleared" sort={colSort} onSort={onSort} /></th>
                  <th style={thStyle}><SortHeader label="Owed for" sortKey="for" sort={colSort} onSort={onSort} /></th>
                  <th style={thStyle}><SortHeader label="Amount" sortKey="amount" sort={colSort} onSort={onSort} /></th>
                </tr>
              </thead>
              <tbody>
                {bands.length === 0 && (
                  <tr>
                    <td colSpan={COLS} style={{ padding: '28px 14px', textAlign: 'center', color: 'var(--wig-faint)', fontSize: '13px' }}>Nothing matches the current filters.</td>
                  </tr>
                )}
                {bands.map(b => {
                  const pickedRows = b.rows.filter(r => picked[pickKey(r)])
                  const withheld = withheldByRow(b.rows, pickedRows)
                  return (
                  <Fragment key={b.key}>
                    <Band band={b} filtered={narrowed} open={isOpen(b)} onToggle={() => setToggled(t => ({ ...t, [b.key]: !isOpen(b) }))}
                      picked={pickedRows} busy={!!run} run={run?.band === b.key ? run : null}
                      onPickAll={(on) => setPicked(p => ({ ...p, ...Object.fromEntries(b.rows.map(r => [pickKey(r), on])) }))}
                      onSettle={(rows, check) => settle(b, rows, check)} />
                    {isOpen(b) && b.rows.map(r => (
                      <Row key={`${b.key}-${r.payment_id}`} row={r} withheld={withheld.get(r.payment_id) || 0} busy={!!run}
                        picked={!!picked[pickKey(r)]} onPick={(on) => setPicked(p => ({ ...p, [pickKey(r)]: on }))}
                        onOpen={() => openPayment(r.payment_id)}
                        onOpenClient={onOpenClient && r.coi_member_number ? () => onOpenClient(r.coi_member_number, r.client_id, { returnTo: RETURN_TO }) : undefined}
                        onOpenCoi={onOpenCoi && r.coi_member_number ? () => onOpenCoi(r.coi_member_number, { returnTo: RETURN_TO }) : undefined}
                      />
                    ))}
                  </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

// Who is owed, how many payments, the total, and the list to send them.
function Band({ band, filtered, open, onToggle, picked, busy, run, onPickAll, onSettle }) {
  const all = picked.length === band.rows.length
  const withheld = withheldFrom(band.rows)
  return (
    <>
    <tr>
      <td colSpan={COLS} style={bandStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          <input type="checkbox" checked={all} disabled={busy} aria-label={`Select every payment for ${band.name}`} title="Select all"
            ref={el => { if (el) el.indeterminate = picked.length > 0 && !all }}
            onChange={e => { onPickAll(e.target.checked); if (e.target.checked && !open) onToggle() }} style={boxStyle(busy)} />
          <button type="button" onClick={onToggle} aria-expanded={open}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', padding: 0, border: 'none', background: 'none', cursor: 'pointer', fontFamily: 'Inter, sans-serif', color: 'var(--wig-heading)', fontSize: '14px', fontWeight: 800, textAlign: 'left' }}>
            <span aria-hidden style={{ fontSize: '10px', width: '10px', color: 'var(--wig-muted)' }}>{open ? '▼' : '▶'}</span>
            {band.name}
          </button>
          <span style={{ fontSize: '12px', color: 'var(--wig-muted)' }}>
            {band.rows.some(needsCheck) ? 'Check or ACH · ' : ''}{paymentsText(band.rows.length)}
          </span>
          <span style={{ marginLeft: 'auto', fontSize: '15px', fontWeight: 800, color: PAYOUT_ORANGE, fontVariantNumeric: 'tabular-nums' }}>
            ${moneyText(lessWithheld(totalOf(band.rows), withheld))}
          </span>
          <button type="button" onClick={() => downloadBand(band, filtered)} title={filtered ? 'Download only the payments showing. Clear the search and filters for the full list.' : `Download what ${band.name} is owed as a spreadsheet`}
            style={{ ...filterPillStyle(false), padding: '6px 12px', fontSize: '12px' }}>
            {filtered ? 'Download filtered list' : 'Download list'}
          </button>
        </div>
      </td>
    </tr>
    {(picked.length > 0 || run) && (
      <tr>
        <td colSpan={COLS} style={{ ...bandStyle, background: 'var(--wig-tint)' }}>
          {run
            ? <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--wig-ink)' }}>Saving {run.done + 1} of {run.total}. Keep this page open.</span>
            : <SettleBar band={band} rows={picked} busy={busy} onClear={() => onPickAll(false)} onSettle={onSettle} />}
        </td>
      </tr>
    )}
    </>
  )
}

const boxStyle = (busy) => ({ width: '16px', height: '16px', margin: 0, accentColor: '#1D64A8', cursor: busy ? 'not-allowed' : 'pointer', flexShrink: 0 })
const smallField = { ...fieldStyle, width: 'auto', padding: '8px 10px', fontSize: '13px' }

// What is picked in one band, and the two presses that settle it.
function SettleBar({ band, rows, busy, onClear, onSettle }) {
  const [confirming, setConfirming] = useState(false)
  const [paidBy, setPaidBy] = useState('check')
  const [number, setNumber] = useState('')
  const [paidOn, setPaidOn] = useState('')
  const [error, setError] = useState('')
  const check = rows.some(needsCheck)
  const held = rows.filter(r => r.hold === 'on_hold').length
  const withheld = withheldFrom(rows)
  const net = lessWithheld(totalOf(rows), withheld)
  const less = withheld > 0 ? ` ($${moneyText(totalOf(rows))} less $${moneyText(withheld)} ${WITHHOLDING_NAME})` : ''
  const what = `${paymentsText(rows.length)}, $${moneyText(net)}${less}`
  // A changed pick is a new question: never confirm an amount nobody has read.
  const pickId = rows.map(r => r.payment_id).join()
  useEffect(() => { setConfirming(false); setError('') }, [pickId])

  function ask() {
    if (check && net > 0 && paidBy === 'check' && !number.trim()) { setError('Enter the check number.'); return }
    setError('')
    setConfirming(true)
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '13px', color: 'var(--wig-ink)' }}>
      {confirming ? (
        <>
          <span style={{ fontWeight: 600 }}>
            {check && !(net > 0)
              ? `Record ${paymentsText(rows.length)} for ${band.name} as settled with nothing to pay${less}? This cannot be undone.`
              : check
              ? `Record ${what} as paid to ${band.name} by ${paidBy === 'ach' ? `ACH${number.trim() ? `, reference ${number.trim()}` : ''}` : `check #${number.trim()}`}? This cannot be undone.${held ? ` ${held} on hold will be marked paid too.` : ''}`
              : `Check off ${what}, as paid to ${band.name}? They can't be refunded from the portal while checked off.`}
          </span>
          <button type="button" disabled={busy} style={withBusy(primaryButtonStyle, busy)} onClick={() => onSettle(rows, { paidBy, number: number.trim(), paidOn })}>{check ? 'Yes, record as paid' : 'Yes, check off'}</button>
          <button type="button" disabled={busy} style={withBusy(buttonStyle, busy)} onClick={() => setConfirming(false)}>Cancel</button>
        </>
      ) : (
        <>
          <span style={{ fontWeight: 700 }}>{rows.length} selected · ${moneyText(net)}</span>
          {check && net > 0 && (
            <>
              <select aria-label="Paid by" value={paidBy} onChange={e => setPaidBy(e.target.value)} style={smallField}>
                <option value="check">Check</option>
                <option value="ach">ACH</option>
              </select>
              <input aria-label={paidBy === 'ach' ? 'ACH reference' : 'Check number'} maxLength={40} value={number} onChange={e => setNumber(e.target.value)}
                placeholder={paidBy === 'ach' ? 'ACH reference (optional)' : 'Check number (required)'} style={{ ...smallField, width: '200px' }} />
              <input type="date" aria-label="Date paid" title="Date paid (today if left blank)" value={paidOn} onChange={e => setPaidOn(e.target.value)} style={smallField} />
            </>
          )}
          <button type="button" disabled={busy} style={withBusy(primaryButtonStyle, busy)} onClick={ask}>{check ? 'Record as paid' : 'Check off as paid'}</button>
          <button type="button" disabled={busy} style={withBusy(buttonStyle, busy)} onClick={onClear}>Clear</button>
          {error && <span style={{ color: '#d93025' }}>{error}</span>}
        </>
      )}
    </div>
  )
}

function Row({ row, withheld, picked, busy, onPick, onOpen, onOpenClient, onOpenCoi }) {
  return (
    <tr onClick={onOpen}
      style={{ cursor: 'pointer', position: 'relative', background: 'transparent' }}
      onMouseEnter={e => { e.currentTarget.style.background = 'var(--wig-tint)'; e.currentTarget.style.boxShadow = 'var(--wig-shadow-card)' }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.boxShadow = 'none' }}>
      {/* The whole cell is the box's, so a near miss never opens the payment. */}
      <td style={{ ...tdStyle, padding: '11px 0 11px 14px', width: '16px' }} onClick={e => e.stopPropagation()}>
        <input type="checkbox" checked={picked} disabled={busy} onChange={e => onPick(e.target.checked)}
          aria-label={`Select ${row.client_name || row.client_number}`} style={{ ...boxStyle(busy), display: 'block' }} />
      </td>
      <td style={{ ...tdStyle, fontWeight: 600 }}>
        <span style={{ display: 'block', fontSize: '12.5px', whiteSpace: 'normal', minWidth: '110px', maxWidth: '180px' }}>
          <NameLink onClick={onOpenClient} title="Open client profile">{row.client_name || '—'}</NameLink>
        </span>
        <span style={{ display: 'block', fontFamily: 'monospace', fontSize: '11px', fontWeight: 400, color: 'var(--wig-muted)' }}>{row.client_number || '—'}</span>
        {row.sandbox && <span style={sandboxTagStyle}>Sandbox</span>}
      </td>
      <td style={{ ...tdStyle, whiteSpace: 'normal' }}>
        <span style={{ display: 'block', fontSize: '12.5px', minWidth: '110px', maxWidth: '190px' }}>
          <CoiName firm={row.coi_company} person={row.coi_name} onClick={onOpenCoi} />
        </span>
      </td>
      <td style={{ ...tdStyle, fontSize: '12px' }}>
        <div style={{ minWidth: '140px', maxWidth: '260px', whiteSpace: 'normal' }}>{row.strategy || '—'}<FeeLineList lines={row.fee_line_names} /></div>
      </td>
      <td style={{ ...tdStyle, fontSize: '12px', color: 'var(--wig-muted)', fontFamily: 'monospace' }}>{dayText(row.cleared_on)}</td>
      <td style={{ ...tdStyle, fontSize: '12.5px', whiteSpace: 'normal' }}>
        {/* Two kinds of money on one payment say how much each is. */}
        {row.items.map(i => (
          <div key={i.label} style={{ display: 'flex', justifyContent: 'space-between', gap: '14px', maxWidth: '230px' }}>
            <span>{i.label}</span>
            {row.items.length > 1 && <span style={{ color: 'var(--wig-muted)', whiteSpace: 'nowrap' }}>${moneyText(i.amount)}</span>}
          </div>
        ))}
        {row.hold && (
          <div style={{ marginTop: '2px', fontSize: '11px', fontWeight: 600, color: row.hold === 'on_hold' ? PAYOUT_ORANGE : PAYOUT_BLUE }}>
            {row.hold === 'on_hold' ? 'On hold' : `Pay date ${payDateShort(row.pay_date)}`}
          </div>
        )}
      </td>
      <td style={{ ...tdStyle, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
        {/* What to pay, never the share before what is withheld (Jake, 2026-12-22). */}
        ${moneyText(lessWithheld(amountOf(row), withheld))}
        {withheld > 0 && (
          <div style={{ fontSize: '11px', fontWeight: 400, color: 'var(--wig-muted)' }}>
            ${moneyText(amountOf(row))} less ${moneyText(withheld)}<br />{WITHHOLDING_NAME}
          </div>
        )}
      </td>
    </tr>
  )
}
