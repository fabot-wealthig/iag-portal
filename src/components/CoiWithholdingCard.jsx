import { useEffect, useState } from 'react'
import { callApi } from '../lib/api'
import { NameLink } from './shared/TrackKit'
import { SkeletonText } from './shared/Skeleton'
import { moneyText, PAYOUT_ORANGE, WITHHOLDING_NAME } from '../lib/payoutText'
import { buttonRowStyle, buttonStyle, dateText, errorTextStyle, inputStyle, labelStyle, okTextStyle, primaryButtonStyle, subheadStyle, textareaStyle, withBusy } from './shared/actionStyles'

const introStyle = { fontSize: '13px', lineHeight: 1.55, color: 'var(--wig-muted)', margin: '0 0 12px' }
const lineStyle = { fontSize: '13px', lineHeight: 1.55, color: 'var(--wig-ink)' }

/**
 * Overpayment Reconciliation on a COI's profile (IAG, Brittany 2026-12-22): an
 * amount withheld from their next payouts because they were overpaid before.
 * Entering one moves no money; the next share paid to them is smaller by it, and
 * what one payout cannot cover carries over. Superadmins only, and the reason is
 * never shown to the COI. Writes are never retried (lib/api.js).
 */
export default function CoiWithholdingCard({ memberNumber, byCheck = false, onOpenClient }) {
  const [data, setData] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [mode, setMode] = useState(null) // 'add' | 'confirm' | an entry's id (cancel)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let live = true
    setData(null); setLoadError(''); setMode(null); setAmount(''); setReason(''); setError(''); setMessage('')
    callApi('load_coi_withholdings', { member_number: memberNumber })
      .then(d => { if (live) setData(d) })
      .catch(err => { if (live) setLoadError(err.message) })
    return () => { live = false }
  }, [memberNumber])

  const typed = Math.round(Number(amount.replace(/[$,\s]/g, '')) * 100) / 100

  function ask() {
    if (!(typed > 0)) { setError('Enter an amount above $0.'); return }
    if (!reason.trim()) { setError('Please give a reason.'); return }
    setError(''); setMode('confirm')
  }

  async function send(action, payload, done) {
    setBusy(true); setError(''); setMessage('')
    try {
      setData(await callApi(action, { member_number: memberNumber, ...payload }))
      setMessage(done); setMode(null); setAmount(''); setReason('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (loadError) return <p style={{ ...errorTextStyle, margin: 0 }}>{loadError}</p>
  if (!data) return <SkeletonText lines={2} />
  const adding = mode === 'add' || mode === 'confirm'

  return (
    <>
      {data.left > 0 ? (
        <p style={{ ...lineStyle, fontSize: '15px', fontWeight: 700, margin: '0 0 4px' }}>
          <span style={{ color: PAYOUT_ORANGE }}>${moneyText(data.left)}</span> still to withhold
        </p>
      ) : null}
      <p style={introStyle}>
        Withholds an amount from this COI's next payouts, for example when they were overpaid before.
        {byCheck ? ' Paid by Hand shows the smaller amount to pay.' : ' Enter it before you press Pay now.'} If one payout does not cover it, the rest carries over to the next. Their statement shows it as "{WITHHOLDING_NAME}".
      </p>

      {mode === null && (
        <button type="button" style={buttonStyle} onClick={() => { setMode('add'); setError(''); setMessage('') }}>Withhold an amount</button>
      )}

      {adding && (
        <div style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--wig-border-mid)', background: 'var(--wig-tint)' }}>
          {mode === 'confirm' ? (
            <p style={{ ...lineStyle, margin: '0 0 12px' }}>
              Withhold <strong>${moneyText(typed)}</strong> from this COI's next payouts? It comes off the next money paid to them, whether by Pay now, the morning run or a recorded check.
            </p>
          ) : (
            <>
              <label style={{ display: 'block', maxWidth: '220px', marginBottom: '12px' }}>
                <span style={labelStyle}>Amount to withhold</span>
                <input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" style={inputStyle} />
              </label>
              <label style={{ display: 'block' }}>
                <span style={labelStyle}>Reason (the COI does not see this)</span>
                <textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} placeholder="e.g. Overpaid on the November statement" style={textareaStyle} />
              </label>
            </>
          )}
          <div style={{ ...buttonRowStyle, marginTop: '10px' }}>
            {mode === 'confirm'
              ? <button type="button" disabled={busy} style={withBusy(primaryButtonStyle, busy)} onClick={() => send('add_coi_withholding', { amount: typed, reason: reason.trim() }, `$${moneyText(typed)} will be withheld from their next payouts.`)}>{busy ? 'Saving...' : 'Yes, withhold it'}</button>
              : <button type="button" style={primaryButtonStyle} onClick={ask}>Continue</button>}
            <button type="button" disabled={busy} style={withBusy(buttonStyle, busy)} onClick={() => { setMode(mode === 'confirm' ? 'add' : null); setError('') }}>{mode === 'confirm' ? 'Back' : 'Cancel'}</button>
          </div>
        </div>
      )}

      {message && <p style={okTextStyle}>{message}</p>}
      {error && <p style={errorTextStyle}>{error}</p>}

      {data.entries.length > 0 && (
        <div style={{ marginTop: '20px' }}>
          <div style={subheadStyle}>History</div>
          {data.entries.map(e => (
            <div key={e.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--wig-border-soft)' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                <span style={{ ...lineStyle, fontWeight: 700 }}>${moneyText(e.amount)}</span>
                <span style={{ ...lineStyle, flex: 1, minWidth: '180px', overflowWrap: 'anywhere' }}>{e.reason}</span>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: e.left > 0 ? PAYOUT_ORANGE : 'var(--wig-muted)' }}>
                  {e.left > 0 ? `$${moneyText(e.left)} left` : e.cancelled_amount > 0 && !(e.used > 0) ? 'Cancelled' : 'Done'}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--wig-muted)', marginTop: '3px' }}>Entered by {e.created_by}, {dateText(e.created_at)}</div>
              {e.uses.map(u => (
                <div key={u.payment_id} style={{ ...lineStyle, marginTop: '4px' }}>
                  ${moneyText(u.amount)} {u.sending ? 'being withheld' : 'withheld'} from <NameLink onClick={onOpenClient && u.client_id ? () => onOpenClient(u.client_id) : undefined} title="Open client profile">{u.client_name || 'a payment'}</NameLink>'s payment, {dateText(u.at)}
                </div>
              ))}
              {e.cancelled_amount > 0 && <div style={{ ...lineStyle, marginTop: '4px' }}>${moneyText(e.cancelled_amount)} cancelled by {e.cancelled_by}, {dateText(e.cancelled_at)}</div>}
              {e.left > 0 && (mode === e.id ? (
                <div style={{ ...buttonRowStyle, marginTop: '8px' }}>
                  <span style={{ ...lineStyle, fontWeight: 600 }}>Stop withholding the ${moneyText(e.left)} that is left?{e.used > 0 ? ' What was already withheld stays withheld.' : ''}</span>
                  <button type="button" disabled={busy} style={withBusy(primaryButtonStyle, busy)} onClick={() => send('cancel_coi_withholding', { id: e.id }, `$${moneyText(e.left)} will no longer be withheld.`)}>{busy ? 'Saving...' : 'Yes, cancel it'}</button>
                  <button type="button" disabled={busy} style={withBusy(buttonStyle, busy)} onClick={() => setMode(null)}>Keep it</button>
                </div>
              ) : mode === null && (
                <button type="button" onClick={() => { setMode(e.id); setError(''); setMessage('') }} style={{ ...buttonStyle, padding: '6px 12px', fontSize: '12px', marginTop: '8px' }}>Cancel what is left</button>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
