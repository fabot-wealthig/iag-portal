import { useState } from 'react'
import { callApi } from '../lib/api'
import { ProfileCard, formLabelStyle } from './shared/ProfileKit'
import { coiLineOf } from './shared/CoiName'
import {
  bodyStyle, buttonRowStyle, buttonStyle, disabledButtonStyle, errorTextStyle, inputStyle, money, primaryButtonStyle,
  subheadStyle, textareaStyle, warnTextStyle, withBusy,
} from './shared/actionStyles'

// Move to another COI (IAG, Brittany 2026-12-22; superadmin only). Pick the COI,
// see what happens to each payment's money, choose whether to merge into the same
// person already set up there, give a reason, confirm. The server
// (move_client_coi) works it all out again on the confirm and refuses if anything
// has gone out. flows/client-payment-request.md *Moving a client to another COI*.

const cell = { padding: '8px 10px', fontSize: '13px', color: 'var(--wig-ink)', borderBottom: '1px solid var(--wig-border-soft)', textAlign: 'left', verticalAlign: 'top' }
const head = { ...cell, fontSize: '11px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }
const faint = { color: 'var(--wig-faint)' }

const dollars = (v) => `$${money(v)}`
const arrow = (a, b) => (Number(a) === Number(b) ? dollars(b) : `${dollars(a)} → ${dollars(b)}`)
const pct = (v) => (v == null ? '' : ` (${Number(v)}%)`)

const KIND_TEXT = {
  unpaid: 'Not paid yet. It follows the client and pays the new COI when it clears.',
  void: 'Void. Moves as it stands.',
  refunded: 'Refunded. Moves as it stands; nothing is paid on it.',
}

export default function MoveClientCard({ client, member, members = [], onMoved }) {
  const [toCoi, setToCoi] = useState('')
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [mergeInto, setMergeInto] = useState('')
  const [reason, setReason] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [warnings, setWarnings] = useState(null)

  const options = members
    .filter(m => m.member_number !== member.member_number && (m.status || 'Active') === 'Active' && !!m.sandbox === !!member.sandbox)
    .sort((a, b) => coiLineOf(a).localeCompare(coiLineOf(b)))

  async function pick(number) {
    setToCoi(number); setPreview(null); setError(''); setConfirming(false); setMergeInto('')
    if (!number) return
    setLoading(true)
    try {
      const res = await callApi('move_client_coi', { client_id: client.id, to_coi: number, preview: true })
      setPreview(res)
      setMergeInto((res.merge_candidates || []).find(c => c.same_name)?.id || '')
    } catch (err) {
      setError(err.message)
    } finally { setLoading(false) }
  }

  async function move() {
    setBusy(true); setError('')
    try {
      const res = await callApi('move_client_coi', { client_id: client.id, to_coi: toCoi, merge_into: mergeInto || undefined, reason: reason.trim() })
      if (res.warnings?.length) { setWarnings({ res, list: res.warnings }); return }
      onMoved(res)
    } catch (err) {
      setError(err.message); setConfirming(false)
    } finally { setBusy(false) }
  }

  if (warnings) {
    return (
      <ProfileCard title="Move to another COI">
        <p style={bodyStyle}>The client was moved, but:</p>
        {warnings.list.map((w, i) => <p key={i} style={warnTextStyle}>{w}</p>)}
        <p style={{ ...bodyStyle, marginTop: '12px' }}>Tell Jake so the file can be filed again.</p>
        <button style={primaryButtonStyle} onClick={() => onMoved(warnings.res)}>Open the moved client</button>
      </ProfileCard>
    )
  }

  const candidates = preview?.merge_candidates || []
  const blocked = preview?.blocked || null
  const canMove = preview && !blocked && reason.trim().length > 0

  return (
    <ProfileCard title="Move to another COI">
      <p style={bodyStyle}>
        Moves this client, with every payment, from {coiLineOf(member)} to another COI. Each paid payment's split is
        worked out again as if it had been paid under the new COI: the COI's share, the Net Profit Pool and the team's
        shares. Only while none of it has been paid out. Invoices and receipts already sent keep the number printed on them.
      </p>

      <div style={{ maxWidth: '420px', marginBottom: '16px' }}>
        <label style={formLabelStyle}>New COI</label>
        <select value={toCoi} onChange={e => pick(e.target.value)} style={{ ...inputStyle, background: 'var(--wig-card)' }} disabled={busy}>
          <option value="">-- Select --</option>
          {options.map(m => <option key={m.member_number} value={m.member_number}>{`${coiLineOf(m)} (${m.member_number})`}</option>)}
        </select>
      </div>

      {loading && <p style={{ ...bodyStyle, ...faint }}>Working out the money...</p>}

      {preview && (
        <>
          <div style={subheadStyle}>What happens to each payment</div>
          {preview.payments.length === 0
            ? <p style={bodyStyle}>This client has no payments.</p>
            : (
              <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '16px' }}>
                <thead>
                  <tr>
                    <th style={head}>Payment</th>
                    <th style={head}>COI share</th>
                    <th style={head}>Net Profit Pool</th>
                    <th style={head}>Team</th>
                    <th style={head}>COI share paid</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.payments.map(p => (
                    <tr key={p.id}>
                      <td style={cell}>
                        <div style={{ fontWeight: 600 }}>{p.strategy}</div>
                        <div style={faint}>{p.amount != null ? dollars(p.amount) : ''}</div>
                      </td>
                      {p.kind === 'resplit' && p.after
                        ? (
                          <>
                            <td style={cell}>{arrow(p.before.coi_share_amount, p.after.coi_share_amount)}{pct(p.after.coi_share_pct)}</td>
                            <td style={cell}>{arrow(p.before.net_profit_pool, p.after.net_profit_pool)}</td>
                            <td style={cell}>{arrow(p.before.team_total, p.after.team_total)}</td>
                            <td style={cell}>
                              {p.after.paid_how}
                              {p.after.hold === 'released' && <div style={faint}>The old COI's payout hold comes off.</div>}
                              {p.after.hold === 'held' && <div style={faint}>Held: the new COI's payouts are on hold.</div>}
                            </td>
                          </>
                        )
                        : <td style={cell} colSpan={4}>{p.block ? '' : KIND_TEXT[p.kind] || ''}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          {preview.payments.filter(p => p.block).map(p => <p key={p.id} style={warnTextStyle}>{p.block}</p>)}
          {blocked && <p style={warnTextStyle}>This client cannot move until that is sorted out.</p>}
          {preview.liaison_cleared && !mergeInto && (
            <p style={bodyStyle}>The client's liaison does not work with {preview.to.name}, so they come off the client.</p>
          )}

          {candidates.length > 0 && (
            <div style={{ margin: '16px 0' }}>
              <div style={subheadStyle}>Already set up under {preview.to.name}?</div>
              {candidates.map(c => (
                <label key={c.id} style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13.5px', color: 'var(--wig-ink)', marginBottom: '6px', cursor: 'pointer' }}>
                  <input type="radio" name="merge" checked={mergeInto === c.id} onChange={() => setMergeInto(c.id)} />
                  Merge into {c.name} ({c.client_number})
                </label>
              ))}
              <label style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '13.5px', color: 'var(--wig-ink)', cursor: 'pointer' }}>
                <input type="radio" name="merge" checked={mergeInto === ''} onChange={() => setMergeInto('')} />
                Keep as its own client (the next number under {preview.to.name})
              </label>
              {mergeInto && (
                <p style={{ ...bodyStyle, ...faint, marginTop: '8px' }}>
                  The payments, invoices, receipts and notes move onto that client, and {client.client_number} is removed. Its number is never issued again.
                </p>
              )}
            </div>
          )}

          <div style={{ marginBottom: '12px' }}>
            <label style={formLabelStyle}>Reason *</label>
            <textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} style={textareaStyle} placeholder="Why the client is moving" disabled={busy} />
          </div>

          {!confirming
            ? (
              <div style={buttonRowStyle}>
                <button style={canMove ? primaryButtonStyle : disabledButtonStyle} disabled={!canMove} onClick={() => setConfirming(true)}
                  title={blocked ? 'This client cannot move yet' : !reason.trim() ? 'Give a reason first' : ''}>
                  Move client
                </button>
              </div>
            )
            : (
              <div>
                <p style={{ ...bodyStyle, fontWeight: 600 }}>
                  {mergeInto
                    ? `Merge ${client.client_number} into ${candidates.find(c => c.id === mergeInto)?.client_number} under ${preview.to.name}?`
                    : `Move ${client.client_number} to ${preview.to.name}?`}
                </p>
                <div style={buttonRowStyle}>
                  <button style={withBusy(primaryButtonStyle, busy)} disabled={busy} onClick={move}>{busy ? 'Moving...' : 'Confirm move'}</button>
                  <button style={buttonStyle} disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
                </div>
              </div>
            )}
        </>
      )}

      {error && <p style={errorTextStyle}>{error}</p>}
    </ProfileCard>
  )
}
