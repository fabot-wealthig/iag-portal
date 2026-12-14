import { useEffect, useState } from 'react'
import { callApi } from '../lib/api'
import { SkeletonRow } from './shared/Skeleton'
import { BareMoneyInput } from './shared/MoneyInput'
import { buttonStyle, primaryButtonStyle, withBusy, labelStyle, inputStyle, textareaStyle, buttonRowStyle, errorTextStyle, okTextStyle } from './shared/actionStyles'
import TeamPicker, { teamName, useTeamRoster } from './shared/TeamPicker'

// The internal team's shares of one payment (Phase B2), as snapshotted when it
// cleared: who, which role, the rate and the amount, off the payment's Net Profit
// Pool, with what is left for IAG. Superadmins only (what each staff member earns —
// Jake); PaymentDetail does not mount it for anyone else, and the server refuses.

const ROLE_LABELS = {
  advisor: 'Advisor',
  advisor_lead: 'Advisor Lead',
  is: 'Implementation Specialist',
  is_team_lead: 'Implementation Specialist Team Lead',
  coi_manager: 'COI Manager',
  coi_curator: 'COI Curator',
  staff_coi: 'Staff COI',
}

// A share's payout status, in the Payout pill's words.
function statusText(s) {
  if (s.status === 'void' && s.void_reason === 'edited') return { text: 'Edited to $0', color: 'var(--wig-muted)' }
  if (s.status === 'void') return { text: `Void${s.void_reason ? ` (${s.void_reason})` : ''}`, color: '#EE6A33' }
  if (s.status === 'paid') return { text: `Paid ${s.paid_at ? new Date(s.paid_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}`.trim(), color: '#1b9254' }
  if (s.status === 'reported') return { text: `On payroll report ${s.reported_at ? new Date(s.reported_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}`.trim(), color: '#1b9254' }
  if (s.status === 'processing') return { text: 'In progress', color: 'var(--wig-ink)' }
  if (s.status === 'held') return { text: 'No payout account', color: '#EE6A33' }
  if (s.status === 'failed') return { text: `Failed${s.failure_reason ? `: ${s.failure_reason}` : ''}`, color: '#d93025' }
  return { text: 'Owed', color: 'var(--wig-ink)' }
}

const money = (n) => Number(n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const round2 = (n) => Math.round(n * 100) / 100

// Void ONLY because the payment is sandbox: test money, never paid (Jake,
// 2026-10-06), but the figures are what a live payment would pay — so the row
// is not struck through and the totals count it (Jake, 2026-10-12). A refund
// void still leaves the totals, because then nothing is owed at all.
const sandboxVoid = (s) => s.status === 'void' && s.void_reason === 'sandbox payment'
// A superadmin may edit a share (IAG 2026-11-19, `edit_team_share`) until it has
// gone out; never a staff COI's, which is the COI's own share.
const editable = (s) => s.role !== 'staff_coi' &&
  (['owed', 'held', 'failed'].includes(s.status) || (s.status === 'void' && ['edited', 'sandbox payment'].includes(s.void_reason)))
const shortDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '')

const sectionStyle = { background: 'var(--wig-card)', border: '1px solid var(--wig-border-soft)', borderRadius: '16px', boxShadow: 'var(--wig-shadow-card)', padding: '24px', marginBottom: '20px' }
const eyebrowStyle = { fontSize: '13px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '16px' }
const thStyle = { textAlign: 'left', padding: '8px 12px', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--wig-muted)', borderBottom: '1px solid var(--wig-border-soft)', whiteSpace: 'nowrap' }
const tdStyle = { padding: '9px 12px', fontSize: '13px', color: 'var(--wig-ink)', borderBottom: '1px solid var(--wig-border-soft)', whiteSpace: 'nowrap' }
const totalStyle = { ...tdStyle, fontWeight: 700, borderBottom: 'none' }
// The Payout card's own sub-heading ("What will be paid", "Payout history").
const subheadStyle = { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--wig-faint)', marginBottom: '8px' }

// `refreshKey` changes when the payment clears or is refunded, which is when the
// shares change.
// `bare`: drawn inside the Payout card (PaymentDetail.jsx) under a sub-heading,
// rather than as a card of its own.
// The COI's own share (or the mothership's, paid in its place) is in the same
// picker (IAG 2026-11-25, `edit_coi_share`): its percent is of the Available
// Revenue Pool, and the Net Profit Pool follows it (Brittany, 2026-11-30): the
// team's shares are recalculated at their rates, except any set by hand.
// `onChanged` reloads the payment, whose Payout figures it moves.
const COI_PICK = 'coi'

export default function TeamSharesCard({ paymentId, refreshKey, shareOwner = 'the COI', bare = false, onChanged }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [shareId, setShareId] = useState('')
  const [by, setBy] = useState('rate')
  const [value, setValue] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState('')
  // Change Advisor or IS (IAG 2026-12-14, `change_payment_team`).
  const { team } = useTeamRoster()
  const [changing, setChanging] = useState(false)
  const [advisorId, setAdvisorId] = useState('')
  const [isId, setIsId] = useState('')
  const [pairReason, setPairReason] = useState('')
  const [clientDefaults, setClientDefaults] = useState(true)

  useEffect(() => {
    let live = true
    setError('')
    callApi('load_payment_team_shares', { payment_id: paymentId })
      .then(d => { if (live) setData(d) })
      .catch(err => { if (live) setError(err.message) })
    return () => { live = false }
  }, [paymentId, refreshKey])

  // The server's team_total / iag_remainder leave every void out; a sandbox void
  // is put back so the card reads as the live payment would.
  const sandboxShares = data?.shares ? data.shares.filter(sandboxVoid) : []
  // Staff COI rows stay out, as on the server: that is the COI's share, off the pool.
  const extra = round2(sandboxShares.filter(s => s.role !== 'staff_coi').reduce((sum, s) => sum + Number(s.amount || 0), 0))
  const totals = {
    team: round2(Number(data?.team_total || 0) + extra),
    iag: data?.iag_remainder == null ? null : round2(Number(data.iag_remainder) - extra),
    sandbox: sandboxShares.length > 0,
  }

  const coi = data?.coi_share || null
  const coiEditable = coi?.editable === true
  const editableShares = data?.shares ? data.shares.filter(editable) : []
  // The COI's share in the team rows' shape, so the form reads one kind of thing.
  const coiPick = coiEditable ? { id: COI_PICK, rate_pct: coi.pct ?? 0, amount: coi.amount ?? 0, base_amount: coi.pool } : null
  const picked = shareId === COI_PICK ? coiPick : editableShares.find(s => s.id === shareId) || null
  const preview = (() => {
    if (!picked || value === '') return null
    const n = Number(value)
    if (!Number.isFinite(n) || n < 0) return null
    const base = Number(picked.base_amount || 0)
    return by === 'rate'
      ? `New amount: $${money(round2(base * n / 100))}`
      : `New rate: ${base > 0 ? Math.round(n / base * 100000) / 1000 : 0}% of $${money(base)}`
  })()

  const openForm = () => {
    setEditing(true); setChanging(false); setShareId(''); setBy('rate'); setValue(''); setReason(''); setFormError(''); setSaved('')
  }
  const openPairForm = () => {
    setChanging(true); setEditing(false); setAdvisorId(data?.advisor_id || ''); setIsId(data?.is_id || ''); setPairReason(''); setClientDefaults(true); setFormError(''); setSaved('')
  }
  const savePair = async () => {
    if (!advisorId || !isId) { setFormError('Pick both the Advisor and the Implementation Specialist.'); return }
    if (advisorId === data?.advisor_id && isId === data?.is_id) { setFormError('Those are already the Advisor and Implementation Specialist on this payment.'); return }
    if (!pairReason.trim()) { setFormError('Give a reason for the change.'); return }
    setBusy(true); setFormError('')
    try {
      const d = await callApi('change_payment_team', { payment_id: paymentId, advisor_id: advisorId, is_id: isId, reason: pairReason.trim(), client_defaults: clientDefaults })
      setData(d)
      setChanging(false)
      setSaved(`The Advisor is now ${teamName(team, advisorId)} and the Implementation Specialist ${teamName(team, isId)}.${d.calculated ? ' Their shares were recalculated.' : ''}`)
      if (onChanged) onChanged()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const pairForm = changing && (
    <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--wig-border-soft)', display: 'grid', gap: '14px', maxWidth: '520px' }}>
      <p style={{ fontSize: '13px', color: 'var(--wig-muted)', margin: 0 }}>
        Changes who is the Advisor and the Implementation Specialist on this payment only, for example when the two were entered the wrong way round. Once the payment has cleared, the Advisor, Advisor Lead, Implementation Specialist and Implementation Specialist Team Lead shares are worked out again off the same Net Profit Pool, at today's rates. {shareOwner}'s share and the COI manager's do not change; what the change adds or takes off is IAG's. Not possible once one of those shares is paid, on a payroll report, or set by hand.
      </p>
      <div>
        <label style={labelStyle}>Advisor</label>
        <TeamPicker role="advisor" value={advisorId} onChange={setAdvisorId} team={team} style={inputStyle} />
      </div>
      <div>
        <label style={labelStyle}>Implementation Specialist</label>
        <TeamPicker role="is" value={isId} onChange={setIsId} team={team} style={inputStyle} />
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', color: 'var(--wig-ink)', cursor: 'pointer' }}>
        <input type="checkbox" checked={clientDefaults} onChange={e => setClientDefaults(e.target.checked)} /> Also set them as the client's Advisor and Implementation Specialist
      </label>
      <div>
        <label style={labelStyle}>Reason</label>
        <textarea style={textareaStyle} value={pairReason} maxLength={500} placeholder="e.g. Advisor and Implementation Specialist were entered the wrong way round" onChange={e => setPairReason(e.target.value)} />
      </div>
      <div style={buttonRowStyle}>
        <button type="button" style={withBusy(primaryButtonStyle, busy)} disabled={busy} onClick={savePair}>{busy ? 'Saving…' : 'Save change'}</button>
        <button type="button" style={buttonStyle} disabled={busy} onClick={() => { setChanging(false); setFormError('') }}>Cancel</button>
      </div>
      {formError && <p style={{ ...errorTextStyle, marginTop: 0 }}>{formError}</p>}
    </div>
  )
  const pairButton = !changing && !editing && data && !data.refunded && (
    <button type="button" style={buttonStyle} onClick={openPairForm}>Change Advisor or IS</button>
  )
  const pickShare = (id) => {
    setShareId(id)
    const s = id === COI_PICK ? coiPick : editableShares.find(x => x.id === id)
    setValue(s ? String(by === 'rate' ? s.rate_pct : s.amount) : '')
  }
  const pickBy = (next) => {
    setBy(next)
    setValue(picked ? String(next === 'rate' ? picked.rate_pct : picked.amount) : '')
  }
  const save = async () => {
    if (!picked) { setFormError('Pick the share to edit.'); return }
    if (value === '' || !Number.isFinite(Number(value))) { setFormError(by === 'rate' ? 'Enter the new percent.' : 'Enter the new amount.'); return }
    if (!reason.trim()) { setFormError('Give a reason for the change.'); return }
    setBusy(true); setFormError('')
    try {
      const isCoi = picked.id === COI_PICK
      const body = isCoi ? { payment_id: paymentId, reason: reason.trim() } : { share_id: picked.id, reason: reason.trim() }
      if (by === 'rate') body.rate_pct = Number(value)
      else body.amount = Number(value)
      const d = await callApi(isCoi ? 'edit_coi_share' : 'edit_team_share', body)
      setData(d)
      setEditing(false)
      setSaved(isCoi ? `${coi.name}'s share was changed.` : `${picked.member_name}'s ${ROLE_LABELS[picked.role] || picked.role} share was changed.`)
      if (isCoi && onChanged) onChanged()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={bare ? undefined : sectionStyle}>
      <div style={bare ? subheadStyle : eyebrowStyle}>Team shares</div>
      {error ? (
        <p style={{ color: '#d93025', fontSize: '13px', margin: 0 }}>{error}</p>
      ) : !data ? (
        <><SkeletonRow /><SkeletonRow /></>
      ) : !data.calculated ? (
        <>
          <p style={{ fontSize: '13.5px', color: 'var(--wig-muted)', margin: 0 }}>Calculated when the payment clears, from its Net Profit Pool (what is left after {shareOwner}'s share).</p>
          {saved && !changing && <p style={okTextStyle}>{saved}</p>}
          {pairButton && <div style={{ marginTop: '14px' }}>{pairButton}</div>}
          {pairForm}
        </>
      ) : (
        <>
          {coi && coi.edited_at && (
            <p style={{ fontSize: '13px', color: 'var(--wig-muted)', margin: '0 0 12px' }}>
              <strong style={{ color: 'var(--wig-ink)' }}>{coi.name}'s share</strong> is ${money(coi.amount)} ({coi.pct}% of the ${money(coi.pool)} pool). Edited by {coi.edited_by} {shortDate(coi.edited_at)}{coi.original_amount != null ? ` (was ${coi.original_pct}% · $${money(coi.original_amount)})` : ''}: {coi.edit_reason}. The Net Profit Pool and the team's shares below follow it, except any set by hand.
            </p>
          )}
          <p style={{ fontSize: '13px', color: 'var(--wig-muted)', margin: '0 0 12px' }}>
            Off a Net Profit Pool of <strong style={{ color: 'var(--wig-ink)' }}>${money(data.net_profit_pool)}</strong> (what was left after {shareOwner}'s share{Number(coi?.ert_split_amount) > 0 ? ` and ERT's share of $${money(coi.ert_split_amount)}` : ''}), at the rates in force when it cleared.
          </p>
          {data.shares.length === 0 ? (
            <p style={{ fontSize: '13.5px', color: 'var(--wig-muted)', margin: 0 }}>No team shares on this payment.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Inter, sans-serif' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Person</th>
                    <th style={thStyle}>Role</th>
                    <th style={thStyle}>Rate</th>
                    <th style={thStyle}>Amount</th>
                    <th style={thStyle}>Paid by</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.shares.map(s => {
                    const voided = s.status === 'void' && !sandboxVoid(s) && s.void_reason !== 'edited'
                    const cell = voided ? { ...tdStyle, color: 'var(--wig-faint)', textDecoration: 'line-through' } : tdStyle
                    return (
                      <tr key={s.id}>
                        <td style={{ ...cell, fontWeight: 600 }}>
                          {s.member_name}
                          {s.edited_at && (
                            <div style={{ fontSize: '11px', fontWeight: 400, color: 'var(--wig-muted)', whiteSpace: 'normal', maxWidth: '260px' }}>
                              Edited by {s.edited_by} {shortDate(s.edited_at)}{s.original_amount != null ? ` (was ${s.original_rate_pct}% · $${money(s.original_amount)})` : ''}: {s.edit_reason}
                            </div>
                          )}
                        </td>
                        <td style={cell}>{ROLE_LABELS[s.role] || s.role}{s.level != null ? ` (L${s.level})` : ''}{s.role === 'staff_coi' && <div style={{ fontSize: '11px', color: 'var(--wig-muted)' }}>The COI's share, off the pool</div>}</td>
                        <td style={cell}>{s.rate_pct}%</td>
                        <td style={cell}>${money(s.amount)}</td>
                        <td style={cell}>{s.pay_method === 'stripe' ? 'Stripe' : 'Payroll'}</td>
                        <td style={{ ...tdStyle, color: statusText(s).color, fontWeight: 600, whiteSpace: 'normal' }}>
                          {statusText(s).text}
                        </td>
                      </tr>
                    )
                  })}
                  <tr>
                    <td style={totalStyle} colSpan={3}>Team total</td>
                    <td style={totalStyle} colSpan={3}>${money(totals.team)}</td>
                  </tr>
                  <tr>
                    <td style={{ ...totalStyle, color: 'var(--wig-muted)', fontWeight: 600 }} colSpan={3}>IAG keeps</td>
                    <td style={{ ...totalStyle, color: 'var(--wig-muted)', fontWeight: 600 }} colSpan={3}>${money(totals.iag)}</td>
                  </tr>
                </tbody>
              </table>
              {totals.sandbox && (
                <p style={{ fontSize: '12.5px', color: 'var(--wig-muted)', margin: '10px 0 0' }}>
                  Sandbox payment: these are the amounts a live payment would pay. Nothing is paid to anyone.
                </p>
              )}
            </div>
          )}
          {saved && !editing && !changing && <p style={okTextStyle}>{saved}</p>}
          {!editing && !changing && (
            <div style={{ marginTop: '14px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {(editableShares.length > 0 || coiEditable) && <button type="button" style={buttonStyle} onClick={openForm}>Edit a share</button>}
              {pairButton}
            </div>
          )}
          {pairForm}
          {editing && (
            <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--wig-border-soft)', display: 'grid', gap: '14px', maxWidth: '520px' }}>
              <p style={{ fontSize: '13px', color: 'var(--wig-muted)', margin: 0 }}>
                For a one-off case on this payment only. A share can be changed until it is paid (by Stripe or a recorded check) or put on a payroll report. Setting it to 0 means nothing is paid. Changing {shareOwner}'s share moves the Net Profit Pool, and the team's shares are recalculated at their rates, except any set by hand. What is taken off a team member's share stays with IAG.
              </p>
              <div>
                <label style={labelStyle}>Share</label>
                <select style={inputStyle} value={shareId} onChange={e => pickShare(e.target.value)}>
                  <option value="">Pick a share…</option>
                  {coiPick && (
                    <option value={COI_PICK}>{coi.name} · {coi.kind === 'mothership' ? 'Mothership' : 'COI'} · {coi.pct}% · ${money(coi.amount)}</option>
                  )}
                  {editableShares.map(s => (
                    <option key={s.id} value={s.id}>{s.member_name} · {ROLE_LABELS[s.role] || s.role} · {s.rate_pct}% · ${money(s.amount)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Change by</label>
                <div style={{ display: 'flex', gap: '18px', fontSize: '13.5px', color: 'var(--wig-ink)', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                    <input type="radio" checked={by === 'rate'} onChange={() => pickBy('rate')} /> {shareId === COI_PICK ? 'Percent of the Available Revenue Pool' : 'Percent of the Net Profit Pool'}
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                    <input type="radio" checked={by === 'amount'} onChange={() => pickBy('amount')} /> Dollar amount
                  </label>
                </div>
              </div>
              <div>
                <label style={labelStyle}>{by === 'rate' ? 'New percent' : 'New amount'}</label>
                {by === 'rate' ? (
                  <input style={inputStyle} inputMode="decimal" value={value} placeholder="0" onChange={e => setValue(e.target.value.replace(/[^0-9.]/g, ''))} />
                ) : (
                  <BareMoneyInput value={value} onChange={setValue} />
                )}
                {preview && <div style={{ fontSize: '12.5px', color: 'var(--wig-muted)', marginTop: '6px' }}>{preview}</div>}
              </div>
              <div>
                <label style={labelStyle}>Reason</label>
                <textarea style={textareaStyle} value={reason} maxLength={500} placeholder="e.g. No implementation specialist on this client" onChange={e => setReason(e.target.value)} />
              </div>
              <div style={buttonRowStyle}>
                <button type="button" style={withBusy(primaryButtonStyle, busy)} disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save share'}</button>
                <button type="button" style={buttonStyle} disabled={busy} onClick={() => { setEditing(false); setFormError('') }}>Cancel</button>
              </div>
              {formError && <p style={{ ...errorTextStyle, marginTop: 0 }}>{formError}</p>}
            </div>
          )}
        </>
      )}
    </div>
  )
}
