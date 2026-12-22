import { useState } from 'react'
import { callApi } from '../lib/api'
import PayoutPill from './shared/PayoutPill'
import {
  describePayoutEvent, lessWithheld, moneyText, paidByText, payDateLong, payDateShort, payoutEventColor, relativeDay,
  PAYOUT_GREEN, PAYOUT_ORANGE, PAYOUT_RED, TRANSFER_KIND_LABEL, transferKindLabel, whenText, WITHHOLDING_NAME,
} from '../lib/payoutText'
import { buttonStyle, primaryButtonStyle, withBusy } from './shared/actionStyles'

const sectionStyle = { background: 'var(--wig-card)', border: '1px solid var(--wig-border-soft)', borderRadius: '16px', boxShadow: 'var(--wig-shadow-card)', padding: '24px', marginBottom: '20px' }
const eyebrowStyle = { fontSize: '13px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }
const labelStyle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--wig-faint)', marginBottom: '8px' }
const textareaStyle = { width: '100%', boxSizing: 'border-box', minHeight: '64px', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--wig-border-strong)', background: 'var(--wig-input)', color: 'var(--wig-ink)', fontSize: '13px', fontFamily: 'Inter, sans-serif', resize: 'vertical' }
const chipStyle = (color) => ({ fontSize: '11px', fontWeight: 600, color, background: 'var(--wig-tint)', border: '1px solid var(--wig-border-chip)', borderRadius: '999px', padding: '2px 9px', whiteSpace: 'nowrap' })

const STATE_CHIP = {
  'Awaiting Payout Account': { label: 'No payout account', color: PAYOUT_ORANGE },
  Failed: { label: 'Failed', color: PAYOUT_RED },
  'Check Due': { label: 'Check due', color: PAYOUT_ORANGE },
}

// The server's own words for the three transfers, and where each one's amount,
// state and recipient live on the payment row.
function transferLine(payment, kind) {
  // Who and how much is superadmin-only (the Team shares card); the payment
  // detail says only that a Stripe-paid team share is still owed.
  if (kind === 'team_share') return { kind, amount: null, state: null, to: 'the team by Stripe transfer' }
  if (kind === 'rev_share') {
    return { kind, amount: payment.coi_share_amount, state: payment.rev_paid, label: transferKindLabel(kind, payment.share_mothership), to: payment.share_mothership?.name || (payment.coi_payout_method === 'check' ? 'the COI, by check or ACH' : 'the COI') }
  }
  return {
    kind,
    amount: payment[`${kind}_amount`],
    state: payment[`${kind}_paid`],
    to: payment[`${kind}_payee_name`] || (kind === 'legal_fee' ? 'the legal firm' : 'the admin-fee payee'),
  }
}

// What already went out, for a payment the schedule has nothing left to send.
function paidLines(payment) {
  const out = []
  if (payment.rev_paid === 'succeeded') out.push({ kind: 'rev_share', label: transferKindLabel('rev_share', payment.share_mothership), amount: lessWithheld(payment.coi_share_amount, payment.coi_withheld_amount), withheld: Number(payment.coi_withheld_amount) || 0, share: payment.coi_share_amount, at: payment.rev_completed_at, to: payment.share_mothership ? payment.share_mothership.name : payment.rev_check_number ? `the COI, ${paidByText(payment)}` : 'the COI' })
  for (const kind of ['legal_fee', 'admin_fee']) {
    if (payment[`${kind}_paid`] === 'succeeded') {
      out.push({ kind, amount: payment[`${kind}_amount`], at: payment[`${kind}_paid_at`], to: payment[`${kind}_payee_name`] || 'the payee' })
    }
  }
  return out
}

/**
 * The Payout card on a payment: WHEN its money goes out, what goes, whether
 * anything changed that date, and the two manual controls — Pay now and Hold /
 * Release. Every write answers the whole payment detail, handed to `onApply`,
 * so the card and the steps above it re-render from one payload.
 *
 * Writes are never retried (lib/api.js), and each asks for a confirmation
 * first: these are the controls that move or stop money.
 */
// `children`: drawn under the history, inside this card (the Team shares table).
export default function PayoutCard({ payment, admins = [], onApply, children }) {
  const payout = payment.payout || {}
  const history = payout.history || []
  const [mode, setMode] = useState(null) // 'pay_now' | 'hold' | 'release'
  const [note, setNote] = useState('')
  const [checkNumber, setCheckNumber] = useState('')
  const [checkDate, setCheckDate] = useState('')
  const [paidBy, setPaidBy] = useState('check') // 'check' | 'ach'
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  // The money went but its payout statement did not: said apart from both.
  const [warning, setWarning] = useState('')

  const nameByEmail = new Map(admins.map(a => [String(a.email).toLowerCase(), a.name]))
  const nameOf = (email) => nameByEmail.get(String(email || '').toLowerCase()) || email || 'an admin'

  const status = payout.status || null
  const pending = (payout.pending || []).map(k => transferLine(payment, k))
  // What the COI owes back comes off this share when it is paid (Overpayment
  // Reconciliation). An estimate until then: another of their payouts may go first.
  const withhold = pending.some(l => l.kind === 'rev_share') ? Number(payment.coi_withhold_next) || 0 : 0
  const shareNet = lessWithheld(payment.coi_share_amount, withhold)
  const pendingTotal = lessWithheld(pending.reduce((s, l) => s + (Number(l.amount) || 0), 0), withhold)
  const today = payout.today || new Date().toISOString().slice(0, 10)

  // A COI paid by paper check or by ACH from IAG's bank: the share is settled by
  // recording it, not by a transfer, so "Record check or ACH" stands where Pay
  // now would for that share.
  const byCheck = payment.coi_payout_method === 'check' && pending.some(l => l.kind === 'rev_share')
  // A due payout that cannot go out on its own: the COI's share, or (payout.trouble,
  // from the server) a payee fee or team share, failed or with no payout account.
  const stuck = payment.rev_paid === 'Failed' || payout.trouble === 'failed' ? 'failed'
    : payment.rev_paid === 'Awaiting Payout Account' || payout.trouble === 'no_account' ? 'no_account'
    : null
  // Pay now still moves the payee fees on a check COI's payment; alone, the
  // share has nothing for it to send.
  const canPayNow = !byCheck || pending.some(l => l.kind !== 'rev_share')

  function openMode(m) { setMode(m); setNote(''); setCheckNumber(''); setCheckDate(today); setPaidBy('check'); setError(''); setMessage(''); setWarning('') }

  async function submit() {
    setBusy(true); setError(''); setMessage(''); setWarning('')
    try {
      let res
      if (mode === 'pay_now') {
        // override_hold only when this screen SHOWED the hold: a hold another
        // admin placed since the load is a 409 from the server, never wiped.
        res = await callApi('pay_payout_now', { payment_id: payment.id, reason: note.trim() || undefined, override_hold: status === 'on_hold' }, { timeoutMs: 60000 })
        // A hold for a missing payout account comes back with NO error, only a
        // state — read the state too, or a press that sent nothing reads "Paid".
        const o = res.pay_now || {}
        const problems = []
        let sent = 0
        const why = (state, error) => error || (state === 'Awaiting Payout Account' || state === 'held' ? 'no payout account yet' : state === 'Failed' || state === 'failed' ? 'the transfer failed' : null)
        if (o.rev_share) {
          const w = why(o.rev_share.rev_paid, o.rev_share.error)
          if (w) problems.push(`${payment.share_mothership ? payment.share_mothership.name : 'COI'} share: ${w}.`)
          else if (o.rev_share.transfer_id || Number(o.rev_share.withheld) > 0) sent++
        }
        for (const [k, v] of Object.entries(o.hard_costs || {})) {
          const w = why(v?.state, v?.error)
          if (w) problems.push(`${TRANSFER_KIND_LABEL[k]}: ${w}.`)
          else if (v?.state === 'succeeded') sent++
        }
        for (const v of o.team_shares || []) {
          const w = why(v?.state, v?.error)
          if (w) problems.push(`Team share: ${w}.`)
          else if (v?.state === 'paid') sent++
        }
        if (o.hard_costs_error) problems.push(`Fees: ${o.hard_costs_error}`)
        if (o.team_shares_error) problems.push(`Team shares: ${o.team_shares_error}`)
        if (problems.length) {
          setError(`${sent > 0 ? 'Pay now sent part of it, but not everything.' : 'Pay now ran, but nothing could be sent yet.'} ${problems.join(' ')} Anything waiting on a payout account goes out on the first morning run after that Stripe setup is finished.`)
        } else setMessage('Paid now. The transfers were sent and are listed below. The payout statement email goes out on the next morning run.')
        // No statement from this press (v146): the morning run sends one per
        // person for everything paid since their last one, so a batch of Pay
        // now presses for one COI makes one email.
      } else if (mode === 'hold') {
        if (!note.trim()) { setError('Please give a reason for the hold.'); setBusy(false); return }
        res = await callApi('set_payout_hold', { payment_id: payment.id, hold: true, reason: note.trim() })
        setMessage('On hold. Nothing on this payment will be paid until the hold is released.')
      } else if (mode === 'check') {
        if (paidBy === 'check' && shareNet > 0 && !checkNumber.trim()) { setError('Enter the check number.'); setBusy(false); return }
        res = await callApi('record_check_payment', { payment_id: payment.id, paid_by: paidBy, check_number: checkNumber.trim() || undefined, paid_on: checkDate || undefined, withheld: withhold })
        // No statement from this press (v151, IAG 2026-12-18): the morning run
        // sends one per COI for everything recorded since their last.
        setMessage(`${shareNet > 0 ? `${paidBy === 'ach' ? 'ACH' : `Check #${checkNumber.trim()}`} recorded. The share is paid.` : 'Recorded. The share is settled with nothing to pay.'} The COI's payout statement goes out on the next morning run, with anything else paid to them today in the same email.`)
      } else if (mode === 'release') {
        res = await callApi('set_payout_hold', { payment_id: payment.id, hold: false, reason: note.trim() || undefined })
        setMessage(`Hold released. This payment now pays ${payDateLong(res?.payment?.payout?.due_on)}.`)
      }
      if (res) onApply(res)
      setMode(null); setNote('')
    } catch (err) {
      // A write — never retried, and the server's wording is what shows.
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={sectionStyle}>
      <div style={{ ...eyebrowStyle, display: 'flex', alignItems: 'center', gap: '10px' }}>
        Payout
        {/* The same pill every grid shows for this payment. */}
        {payout.due_on && (
          <PayoutPill row={{
            ...payment,
            // The pill reads the COI's share; when what is still owed is only a
            // payee fee or a team share, the COI's settled state (Not Due, Via
            // ERT, Paid) must not speak for the payment (payout_rest).
            payout_rest: payout.trouble || (status && !(payout.pending || []).includes('rev_share') ? status : null),
            cleared: true,
            share_payout: status === 'scheduled' || status === 'on_hold' ? status : null,
            payout_due_on: payout.due_on,
          }} />
        )}
      </div>

      {/* ─── The headline: when ─────────────────────────────────────────── */}
      {['processing', 'pending', 'refunded', 'recorded'].includes(payment.refund_status) ? (
        <p style={{ fontSize: '14px', color: 'var(--wig-muted)', margin: 0 }}>
          This payment was refunded, so nothing will be paid out on it.
        </p>
      ) : !payout.due_on ? (
        <p style={{ fontSize: '14px', color: 'var(--wig-muted)', margin: 0 }}>
          No pay date yet. It is set automatically the moment this payment clears, from the payout schedule.
        </p>
      ) : status === 'on_hold' ? (
        <div style={{ background: 'rgba(238,106,51,0.08)', border: `1px solid rgba(238,106,51,0.35)`, borderRadius: '12px', padding: '14px 16px' }}>
          <div style={{ fontSize: '16px', fontWeight: 700, color: PAYOUT_ORANGE }}>On hold. Nothing will be paid until the hold is released.</div>
          <div style={{ fontSize: '13px', color: 'var(--wig-ink)', marginTop: '6px' }}>
            Held by {nameOf(payout.hold_by)} on {whenText(payout.hold_at)}{payout.hold_reason ? <>: <em>"{payout.hold_reason}"</em></> : null}
          </div>
          <div style={{ fontSize: '12.5px', color: 'var(--wig-muted)', marginTop: '6px' }}>
            Its pay date was {payDateLong(payout.due_on)}. On release it keeps that date if it is still ahead; otherwise it moves to the next pay date.
          </div>
        </div>
      ) : status === 'scheduled' ? (
        <div>
          <div style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--wig-heading)' }}>
            Pays {payDateLong(payout.due_on)}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--wig-muted)', marginTop: '4px' }}>
            {byCheck
              ? <>{relativeDay(payout.due_on, today)}, by check: on that day the portal marks the check due for an admin to mail and record.</>
              : <>{relativeDay(payout.due_on, today)}, automatically, in the 6:00 AM Eastern run.</>}
            {payout.cleared_on && <> Cleared {payDateShort(payout.cleared_on)}.</>}
          </div>
        </div>
      ) : status === 'due' ? (
        <div>
          {/* The pill above already names a stuck state; the headline is the
              date, as it is when scheduled, and one line says why it waits. */}
          <div style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.02em', color: stuck ? 'var(--wig-heading)' : byCheck ? PAYOUT_ORANGE : PAYOUT_GREEN }}>
            {stuck ? `Due ${payDateLong(payout.due_on)}` : byCheck ? 'Check due' : 'Due now'}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--wig-muted)', marginTop: '4px' }}>
            {stuck === 'no_account'
              ? <>It goes out on the first morning run after their Stripe setup is finished.</>
              : stuck === 'failed'
              ? <>Stripe refused the last attempt (the history below has the reason). The morning run tries again, or press Pay now once it is fixed.</>
              : byCheck
              ? <>Its pay date was {payDateLong(payout.due_on)}. This COI is paid by check: mail it, then record it below.</>
              : <>Its pay date was {payDateLong(payout.due_on)}. It goes out in the next 6:00 AM Eastern run, or use Pay now to send it immediately.</>}
          </div>
        </div>
      ) : (
        <PaidSummary payment={payment} payout={payout} nameOf={nameOf} />
      )}

      {/* ─── What goes out ──────────────────────────────────────────────── */}
      {status && pending.length > 0 && (
        <div style={{ marginTop: '18px' }}>
          <div style={labelStyle}>What will be paid</div>
          {pending.map(l => (
            <div key={l.kind} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 0', borderBottom: '1px solid var(--wig-border-soft)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '13px', color: 'var(--wig-ink)', flex: 1, minWidth: '160px' }}>
                {l.label || TRANSFER_KIND_LABEL[l.kind]} to {l.to}
              </span>
              {/* Only when several lines could differ: with one, the pill above says it. */}
              {pending.length > 1 && STATE_CHIP[l.state] && <span style={chipStyle(STATE_CHIP[l.state].color)}>{STATE_CHIP[l.state].label}</span>}
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--wig-ink)' }}>{l.amount == null ? '—' : `$${moneyText(l.amount)}`}</span>
            </div>
          ))}
          {withhold > 0 && (
            <>
              <div style={{ display: 'flex', gap: '10px', padding: '7px 0', borderBottom: '1px solid var(--wig-border-soft)' }}>
                <span style={{ fontSize: '13px', color: PAYOUT_ORANGE, flex: 1 }}>{WITHHOLDING_NAME}</span>
                <span style={{ fontSize: '13px', fontWeight: 600, color: PAYOUT_ORANGE }}>−${moneyText(withhold)}</span>
              </div>
              <div style={{ display: 'flex', gap: '10px', padding: '7px 0' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--wig-ink)', flex: 1 }}>{pending.some(l => l.amount == null) ? 'COI is paid' : 'Total to pay'}</span>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--wig-ink)' }}>${moneyText(pending.some(l => l.amount == null) ? shareNet : pendingTotal)}</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* ─── The two controls ───────────────────────────────────────────── */}
      {status && pending.length > 0 && mode === null && (
        <div style={{ display: 'flex', gap: '10px', marginTop: '18px', flexWrap: 'wrap' }}>
          {byCheck && <button type="button" style={buttonStyle} onClick={() => openMode('check')}>Record check or ACH</button>}
          {canPayNow && <button type="button" style={buttonStyle} onClick={() => openMode('pay_now')}>Pay now</button>}
          {status === 'on_hold'
            ? <button type="button" style={buttonStyle} onClick={() => openMode('release')}>Release hold</button>
            : <button type="button" style={buttonStyle} onClick={() => openMode('hold')}>Put on hold</button>}
        </div>
      )}

      {mode && (
        <div style={{ marginTop: '18px', padding: '16px', borderRadius: '12px', border: '1px solid var(--wig-border-mid)', background: 'var(--wig-tint)' }}>
          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--wig-heading)', marginBottom: '6px' }}>
            {mode === 'pay_now' && (pending.some(l => l.amount == null) ? 'Send these payouts now?' : `Send $${moneyText(pendingTotal)} now?`)}
            {mode === 'hold' && 'Put this payout on hold?'}
            {mode === 'release' && 'Release the hold?'}
            {mode === 'check' && (!(shareNet > 0) ? 'Record this share as settled' : paidBy === 'ach' ? 'Record the ACH' : 'Record the check')}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--wig-ink)', marginBottom: '10px' }}>
            {mode === 'pay_now' && <>This sends {pending.map(l => `${(l.label || TRANSFER_KIND_LABEL[l.kind]).toLowerCase()} to ${l.to}`).join(', ')} immediately{status === 'scheduled' ? `, instead of on ${payDateLong(payout.due_on)}` : ''}{status === 'on_hold' ? ' and lifts the hold' : ''}. It cannot be undone. The payout statement email waits for the next morning run, so everything paid today goes in one email per person.</>}
            {mode === 'hold' && <>Nothing on this payment will be paid, on {payDateShort(payout.due_on)} or any later run, until someone releases the hold. A reason is required.</>}
            {mode === 'release' && <>It will pay on {payDateLong(payout.due_on)} if that date is still ahead; if it has passed, on the next pay date after today.</>}
            {mode === 'check' && withhold > 0 && <><strong>{shareNet > 0 ? `Pay $${moneyText(shareNet)}` : 'Pay nothing'}</strong>: the ${moneyText(payment.coi_share_amount)} share less ${moneyText(withhold)} {WITHHOLDING_NAME}. </>}
            {mode === 'check' && <>{shareNet > 0 ? <>Once the {paidBy === 'ach' ? 'ACH is sent from the bank' : 'check is mailed'}: this</> : 'This'} marks the COI's ${moneyText(payment.coi_share_amount)} share as paid. Their payout statement goes out on the next morning run, so everything recorded for them today is in one email.</>}
          </div>
          {mode === 'check' && !(shareNet > 0) ? null : mode === 'check' ? (
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <select value={paidBy} onChange={e => setPaidBy(e.target.value)} aria-label="Paid by"
                style={{ ...textareaStyle, minHeight: 0, width: '130px' }}>
                <option value="check">Check</option>
                <option value="ach">ACH</option>
              </select>
              <input value={checkNumber} onChange={e => setCheckNumber(e.target.value)} maxLength={40}
                placeholder={paidBy === 'ach' ? 'ACH reference (optional)' : 'Check number (required)'}
                style={{ ...textareaStyle, minHeight: 0, flex: 1, minWidth: '180px' }} />
              <input type="date" value={checkDate} onChange={e => setCheckDate(e.target.value)}
                style={{ ...textareaStyle, minHeight: 0, width: '170px' }} />
            </div>
          ) : (
            <textarea value={note} onChange={e => setNote(e.target.value)} maxLength={500}
              placeholder={mode === 'hold' ? 'Reason for the hold (required)' : 'Note (optional)'}
              style={textareaStyle} />
          )}
          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button type="button" disabled={busy} onClick={submit} style={withBusy(primaryButtonStyle, busy)}>
              {busy ? 'Working...' : mode === 'pay_now' ? 'Yes, pay now' : mode === 'hold' ? 'Place hold' : mode === 'check' ? (!(shareNet > 0) ? 'Record as settled' : paidBy === 'ach' ? 'Record ACH' : 'Record check') : 'Release hold'}
            </button>
            <button type="button" disabled={busy} onClick={() => setMode(null)} style={withBusy(buttonStyle, busy)}>Cancel</button>
          </div>
        </div>
      )}

      {message && <p style={{ color: PAYOUT_GREEN, fontSize: '13px', marginTop: '12px', marginBottom: 0 }}>{message}</p>}
      {warning && <p style={{ color: PAYOUT_ORANGE, fontWeight: 600, fontSize: '13px', marginTop: '12px', marginBottom: 0 }}>{warning}</p>}
      {error && <p style={{ color: PAYOUT_RED, fontSize: '13px', marginTop: '12px', marginBottom: 0 }}>{error}</p>}

      {/* ─── Every date it was given, and every change ──────────────────── */}
      {history.length > 0 && (
        <div style={{ marginTop: '22px' }}>
          <div style={labelStyle}>Payout history</div>
          {history.map(e => (
            <div key={e.id} style={{ display: 'flex', gap: '14px', padding: '7px 0', borderBottom: '1px solid var(--wig-border-soft)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', color: 'var(--wig-muted)', width: '150px', flexShrink: 0 }}>{whenText(e.created_at)}</span>
              <span style={{ fontSize: '13px', color: payoutEventColor(e), flex: 1, minWidth: '220px' }}>
                {describePayoutEvent(e, nameOf)}
              </span>
            </div>
          ))}
        </div>
      )}

      {children && (
        <div style={{ marginTop: '22px', paddingTop: '18px', borderTop: '1px solid var(--wig-border-soft)' }}>{children}</div>
      )}
    </div>
  )
}

// The headline once the schedule has nothing left to send: what went out and
// when, or why nothing ever needed to.
function PaidSummary({ payment, payout, nameOf }) {
  const lines = paidLines(payment)
  if (lines.length === 0) {
    const why = payment.coi_paid_via_ert
      ? 'The COI share is paid by ERT outside the portal, so the payout schedule does not apply to it.'
      : payment.rev_paid === 'Not Due'
        ? 'Nothing to pay out: no share was due on this payment.'
        : payment.rev_paid === 'Kept by IAG'
          ? 'Nothing to pay out: the COI share is kept by IAG.'
        : payment.rev_paid === 'Paid Outside'
          ? (payment.outside_share_done
            ? 'The COI share was paid outside the portal and is checked off on Progress.'
            : 'The COI share is paid outside the portal, so the payout schedule does not apply to it. Check it off on Progress once it is paid.')
        : payment.rev_paid === 'processing'
          ? 'A transfer is in progress right now.'
          : 'Nothing left to pay out on this payment.'
    return <p style={{ fontSize: '14px', color: 'var(--wig-muted)', margin: 0 }}>{why}</p>
  }
  return (
    <div>
      <div style={{ fontSize: '20px', fontWeight: 800, letterSpacing: '-0.02em', color: PAYOUT_GREEN }}>Paid</div>
      {payout.early_at && (
        <div style={{ fontSize: '13px', color: PAYOUT_ORANGE, fontWeight: 600, marginTop: '4px' }}>
          Paid early by {nameOf(payout.early_by)} on {whenText(payout.early_at)}.
        </div>
      )}
      <div style={{ marginTop: '10px' }}>
        {lines.map(l => (
          <div key={l.kind} style={{ display: 'flex', gap: '10px', padding: '6px 0', borderBottom: '1px solid var(--wig-border-soft)', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', color: 'var(--wig-ink)', flex: 1, minWidth: '160px' }}>{l.label || TRANSFER_KIND_LABEL[l.kind]} to {l.to}
              {l.withheld > 0 && <span style={{ display: 'block', fontSize: '12px', color: 'var(--wig-muted)' }}>${moneyText(l.share)} share less ${moneyText(l.withheld)} {WITHHOLDING_NAME}</span>}
            </span>
            <span style={{ fontSize: '12.5px', color: 'var(--wig-muted)' }}>sent {whenText(l.at)}</span>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--wig-ink)' }}>${moneyText(l.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
