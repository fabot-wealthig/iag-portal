import { useEffect, useState } from 'react'
import AddonFeeFields, { AddAddonLink, EMPTY_ADDON, addonBlockReason, addonCharged, addonPayload, addonStrategyOf, takesAddon } from './shared/AddonFeeFields'
import { callApi } from '../lib/api'
import { isSandboxCoi } from '../lib/stripeMode'
import { computeClientFeePoolPreview, computeFeePctWaterfallPreview, computePreview, computeProviderPreview, fmtMoney } from '../lib/revenuePreview'
import DiscountFields, { chargedFee, DISCOUNT_TOO_BIG, discountBlockReason, discountPayload, discountTooBig } from './shared/DiscountFields'
import FeeLinesField, { EMPTY_FEE_LINES, feeLinesBlockReason, feeLinesPayload, feeLinesTotal } from './shared/FeeLinesField'
import LegalFirmField, { legalFirmChoice, legalFirmPayload } from './shared/LegalFirmField'
import { MoneyInput } from './shared/MoneyInput'
import NotificationPickers from './shared/NotificationPickers'
import TeamPicker, { useTeamRoster } from './shared/TeamPicker'
import StrategyInputs, { EMPTY_STRATEGY_INPUTS, providerInputPrompt, providerInputsReady, providerRowPayload } from './StrategyInputs'

const inputStyle = { padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--wig-border-strong)', background: 'var(--wig-input)', color: 'var(--wig-ink)', fontSize: '14px', width: '100%', boxSizing: 'border-box', fontFamily: 'Inter, sans-serif' }
const selectStyle = { ...inputStyle, background: 'var(--wig-card)' }
const labelStyle = { fontSize: '11px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block', marginBottom: '6px' }
const sectionEyebrowStyle = { fontSize: '12px', color: '#1D64A8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px' }
const innerBoxStyle = { background: 'var(--wig-tint)', border: '1px solid var(--wig-border-chip)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }
const rowStyle = (strong) => ({ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '13px', color: 'var(--wig-ink)', marginBottom: '4px', fontWeight: strong ? 700 : 400 })

/**
 * One client, one strategy, one request. `clientPicker` is rendered as the first
 * question when the caller has no client in hand yet — the Tax Strategies tab
 * starts from the strategy and asks who it is for — and `fixedStrategyKey`
 * hides the strategy select where the screen has already chosen one.
 */
export default function ClientPaymentForm({ client, member, strategies, fixedStrategyKey, clientPicker, onSubmitted, onCancel }) {
  const [strategyKey, setStrategyKey] = useState(fixedStrategyKey || '')
  const [offsetAmount, setOffsetAmount] = useState('')
  const [standardFee, setStandardFee] = useState('')
  // The Implementation Fee asks its fee as lines, one per strategy billed (FeeLinesField).
  const [feeLines, setFeeLines] = useState(EMPTY_FEE_LINES)
  const [notes, setNotes] = useState('')
  // Migration 101: the client already has IAG's invoice, so the portal emails
  // them nothing about this payment, ever (start_client_payment).
  const [invoicedOutside, setInvoicedOutside] = useState(false)
  // Taken OFF the standard fee (Jake, 2026-11-11): the previews and the server
  // read the fee charged, `fee` below.
  const [discountAmount, setDiscountAmount] = useState('')
  const [discountReason, setDiscountReason] = useState('')
  // Required by default: a repeat client on the same strategy may not need a new
  // legal opinion letter, but that is the tax advisor's call and it has to be
  // made deliberately. Held as "required" rather than "waived" so the checkbox
  // reads as the thing being turned OFF, and inverted once, on the way out.
  const [legalRequired, setLegalRequired] = useState(true)
  // The provider strategies' inputs, held apart from the two amounts above
  // rather than reusing them: only one set is ever on screen, and a premium
  // left behind in the offset field would be sent as an offset.
  const [strategyInputs, setStrategyInputs] = useState(EMPTY_STRATEGY_INPUTS)
  // An Implementation Fee billed in the same request as LEOS; null until added.
  const [addonFee, setAddonFee] = useState(null)
  // Whether the roster behind the two pickers actually arrived. It decides one
  // thing only: whether a recipient list is sent at all.
  const [rosterReady, setRosterReady] = useState(false)
  const [recipientIds, setRecipientIds] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  // Every payee, null until load_payees answers; the legal-firm picker filters it.
  const [payees, setPayees] = useState(null)
  const [payeesError, setPayeesError] = useState('')
  const [legalFirmId, setLegalFirmId] = useState('')
  // WHO earns on this payment (internal team share): both required, pre-filled
  // from the client's defaults and re-filled whenever a different client is picked.
  const { team } = useTeamRoster()
  const [advisorId, setAdvisorId] = useState(client?.advisor_id || '')
  const [isId, setIsId] = useState(client?.is_id || '')
  useEffect(() => {
    setAdvisorId(client?.advisor_id || '')
    setIsId(client?.is_id || '')
  }, [client?.id, client?.advisor_id, client?.is_id])

  useEffect(() => {
    let live = true
    callApi('load_payees')
      .then(res => { if (live) setPayees(res.payees || []) })
      .catch(err => {
        if (!live) return
        setPayeesError(err.message)
        setPayees([])
      })
    return () => { live = false }
  }, [])

  const active = strategies.filter(s => s.active !== false)
  const strategy = active.find(s => s.key === strategyKey) || null

  // Who funds the strategy decides which half of this form is on screen. On a
  // provider strategy the client never pays through the portal, so there is no
  // offset, no fee and no letter to ask about — only the strategy's own inputs
  // and what they are expected to earn.
  const providerFunded = strategy?.funded_by === 'provider'
  // Billed through this portal exactly like LEOS, and with NONE of LEOS's
  // arithmetic under it: the fee IS the pool, so there is no offset to ask for
  // and no legal opinion letter to waive. It is the model rather than
  // `funded_by` that says so — the client funds both.
  const clientFeePool = strategy?.model === 'client_fee_pool'
  // Billed through this portal like LEOS with ONE hard cost under it: the
  // attorney's percentage of the fee. Same single question on the form as
  // `client_fee_pool` — there is no offset and no letter to waive — and a
  // waterfall of its own below it.
  const feePctWaterfall = strategy?.model === 'fee_pct_waterfall'

  // The legal fee is transferred to a firm when the money clears, so a request
  // that has one names the firm now: LEOS unless the letter is waived, and
  // every NBDT request (the attorney fee). The firm has to be in this COI's
  // Stripe mode, which the server checks again. LEOS's letter defaults to paid
  // outside the portal (shared/LegalFirmField.jsx).
  const needsLegalFirm = !!strategy && (feePctWaterfall || (!providerFunded && !clientFeePool && legalRequired))
  const legalOutsideAllowed = !!strategy && !providerFunded && !clientFeePool && !feePctWaterfall
  const sandboxMode = isSandboxCoi(member)
  const legalFirms = (payees || []).filter(p => p.kind === 'legal_firm' && p.active !== false && (p.sandbox === true) === sandboxMode)
  const chosenLegalFirm = legalFirmChoice(legalFirmId, legalFirms, legalOutsideAllowed)
  const legalBlock = needsLegalFirm && !chosenLegalFirm ? 'Choose the legal firm before submitting.' : ''

  const offset = Number(offsetAmount)
  // The STANDARD fee typed (or the lines' total), and what the client is
  // charged: it less the discount. Every preview and check reads the charge.
  const standard = clientFeePool ? feeLinesTotal(feeLines) : Number(standardFee)
  const fee = chargedFee(standard, discountAmount)
  const discountBlock = discountBlockReason(discountAmount, discountReason)
    || (discountTooBig(standard, discountAmount) ? DISCOUNT_TOO_BIG : '')
  const amountsReady = Number.isFinite(offset) && offset > 0 && Number.isFinite(fee) && fee > 0
  // The one figure this model asks for. A blank field is 0 and a typo is NaN,
  // and neither is greater than zero.
  const feeReady = fee > 0
  const inputsReady = !!strategy && providerInputsReady(strategy, strategyInputs)

  const preview = (strategy && member && !providerFunded && !feePctWaterfall && amountsReady)
    ? computePreview(strategy, member, offset, fee, !legalRequired)
    : null
  const feePoolPreview = (strategy && member && clientFeePool && feeReady)
    ? computeClientFeePoolPreview(strategy, member, fee)
    : null
  const feePctPreview = (strategy && member && feePctWaterfall && feeReady)
    ? computeFeePctWaterfallPreview(strategy, member, fee)
    : null
  const providerPreview = (strategy && member && providerFunded && inputsReady)
    ? computeProviderPreview(strategy, member, {
      tierKey: strategyInputs.tierKey,
      premium: strategyInputs.premium,
      firstYear: strategyInputs.clientStatus === 'first',
      investment: strategyInputs.investment,
      implFeeCharged: strategyInputs.implFeeCharged,
    })
    : null
  const addonStrategy = addonStrategyOf(strategies)
  const addon = takesAddon(strategy) && addonStrategy ? addonFee : null
  const addonPreview = (addon && member && addonCharged(addon) > 0)
    ? computeClientFeePoolPreview(addonStrategy, member, addonCharged(addon))
    : null
  const poolNegative = !!preview && preview.pool < 0

  const prompt = providerInputPrompt(strategy)
  const providerBlockReason =
    !inputsReady ? `${prompt.charAt(0).toUpperCase()}${prompt.slice(1)} before submitting.`
    : providerPreview && providerPreview.pool <= 0 ? 'These inputs leave no revenue to share.'
    : ''

  const blockReason =
    !strategyKey ? 'Choose a strategy before submitting.'
    : !client ? 'Choose a client before submitting.'
    : !advisorId || !isId ? 'Choose the Advisor and the Implementation Specialist before submitting.'
    : providerFunded ? providerBlockReason
    : clientFeePool ? (feeLinesBlockReason(feeLines) || discountBlock)
    : feePctWaterfall
      ? (standard > 0 ? (legalBlock || discountBlock) : 'Enter the fee amount before submitting.')
    : !(offset > 0 && standard > 0) ? 'Enter the offset amount and the standard client fee before submitting.'
    : discountBlock || (poolNegative ? 'The client fee must cover the hard costs and the processing fee.' : legalBlock) || (addon ? addonBlockReason(addon) : '')
  const blockSubmit = submitting || !!blockReason

  const discountFields = (
    <DiscountFields amount={discountAmount} reason={discountReason} standard={standard}
      onChange={({ amount, reason }) => { setDiscountAmount(amount); setDiscountReason(reason) }} />
  )

  const legalFirmField = needsLegalFirm && (
    <LegalFirmField payees={payees} payeesError={payeesError} firms={legalFirms}
      value={chosenLegalFirm} onChange={setLegalFirmId} outsideAllowed={legalOutsideAllowed}
      emptyMessage={`No legal firm is set up in ${sandboxMode ? 'sandbox' : 'live'} mode. Add one under Automation & Config → Payees.`} />
  )

  async function handleSubmit() {
    if (blockSubmit) return
    setSubmitting(true); setError('')
    try {
      const res = await callApi('start_client_payment', {
        client_id: client.id,
        strategy_key: strategyKey,
        notes,
        ...(!providerFunded && invoicedOutside ? { invoiced_outside: true } : {}),
        advisor_id: advisorId,
        is_id: isId,
        // Sent only when the roster loaded, so the form never names people it
        // could not show: the server seeds exactly the list it is given, and
        // nobody at all when none arrives.
        ...(rosterReady ? { recipient_team_ids: recipientIds } : {}),
        // A provider strategy sends the strategy's own inputs and no fee at
        // all — nothing is invoiced, so an offset and a total fee would be two
        // numbers nobody quoted. A client_fee_pool or fee_pct_waterfall one
        // sends the fee and NOTHING ELSE: the server refuses to read an offset
        // there, and a waiver flag would claim a letter neither strategy
        // orders — the attorney fee is a percentage the server works out, not
        // a line this form decides.
        ...(providerFunded
          ? providerRowPayload(strategy, strategyInputs)
          : clientFeePool
            ? { ...feeLinesPayload(feeLines), total_fee: undefined, standard_fee: String(standard), ...discountPayload(discountAmount, discountReason) }
          : feePctWaterfall
            ? { standard_fee: standardFee, ...discountPayload(discountAmount, discountReason) }
            : {
              offset_amount: offsetAmount,
              standard_fee: standardFee,
              legal_fee_waived: !legalRequired,
              ...discountPayload(discountAmount, discountReason),
              ...(addon ? addonPayload(addon) : {}),
            }),
        ...(needsLegalFirm ? legalFirmPayload(chosenLegalFirm) : {}),
      })
      onSubmitted(res)
    } catch (err) {
      // start_client_payment is a write — the server's wording is the wording
      // the admin sees, including which number it refused.
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <div style={{ background: 'var(--wig-tint)', border: '1px solid var(--wig-border-chip)', borderRadius: '10px', padding: '16px' }}>
      {/* The first question, when there is one: everything below is about a
          client, so nothing else is asked for until one is named. */}
      {clientPicker && (
        <div style={{ marginBottom: '16px' }}>
          <label style={labelStyle}>Client</label>
          {clientPicker}
        </div>
      )}

      {!fixedStrategyKey && (
        <div style={{ marginBottom: '16px' }}>
          <label style={labelStyle}>Strategy</label>
          <select value={strategyKey} onChange={e => setStrategyKey(e.target.value)} style={selectStyle}>
            <option value="">-- Select --</option>
            {active.map(s => <option key={s.key} value={s.key}>{s.name}</option>)}
          </select>
        </div>
      )}

      {/* The strategy decides every number below it, so nothing else is asked
          for until one is chosen. */}
      {strategy && (
        <>
          <div style={innerBoxStyle}>
            {providerFunded ? (
              <>
                <div style={sectionEyebrowStyle}>Revenue details</div>
                <StrategyInputs strategy={strategy} value={strategyInputs}
                  onChange={patch => setStrategyInputs(v => ({ ...v, ...patch }))} />
                {providerPreview && <ProviderRevenuePreview preview={providerPreview} />}
              </>
            ) : clientFeePool ? (
              <>
                <div style={sectionEyebrowStyle}>Fee details</div>
                <FeeLinesField lines={feeLines} onChange={setFeeLines} strategies={strategies}
                  selfKey={strategy.key} selfName={strategy.name} />
                {discountFields}

                {feePoolPreview && <ClientFeePoolPreview preview={feePoolPreview} />}
              </>
            ) : feePctWaterfall ? (
              <>
                <div style={sectionEyebrowStyle}>Fee details</div>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '140px' }}>
                    <label style={labelStyle}>Standard fee</label>
                    <MoneyInput value={standardFee} onChange={setStandardFee} />
                  </div>
                </div>
                {legalFirmField}
                {discountFields}

                {feePctPreview && <FeePctWaterfallPreview preview={feePctPreview} />}
              </>
            ) : (
              <>
                <div style={sectionEyebrowStyle}>Fee details</div>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '140px' }}>
                    <label style={labelStyle}>Offset amount</label>
                    <MoneyInput value={offsetAmount} onChange={setOffsetAmount} />
                  </div>
                  <div style={{ flex: 1, minWidth: '140px' }}>
                    <label style={labelStyle}>Standard client fee</label>
                    <MoneyInput value={standardFee} onChange={setStandardFee} />
                  </div>
                </div>

                {/* Sits with the amounts because it IS one: unticking it takes
                    the flat legal fee out of the preview below, and the fee the
                    client is invoiced is quoted on the strength of the answer. */}
                <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13px', color: 'var(--wig-ink)', cursor: 'pointer', marginTop: '12px' }}>
                  <input type="checkbox" checked={legalRequired} onChange={e => setLegalRequired(e.target.checked)}
                    style={{ accentColor: '#1D64A8', cursor: 'pointer' }} />
                  Legal opinion letter required
                </label>
                {legalFirmField}
                {discountFields}

                {preview && <RevenuePreview preview={preview} />}
                {!addon && addonStrategy && takesAddon(strategy) && (
                  <div style={{ marginTop: '12px' }}><AddAddonLink onClick={() => setAddonFee(EMPTY_ADDON)} /></div>
                )}
              </>
            )}
            {/* Still true where the client never pays through the portal: the
                mode decides which Stripe moves the COI's share. Nothing to say
                until there is a client to say it about. */}
            {client && member && <ModeLine member={member} />}
          </div>

          {addon && (
            <div style={innerBoxStyle}>
              <div style={sectionEyebrowStyle}>Implementation Fee on the same request</div>
              <AddonFeeFields value={addon} onChange={setAddonFee} onRemove={() => setAddonFee(null)}
                strategies={strategies} strategy={addonStrategy} />
              {addonPreview && <ClientFeePoolPreview preview={addonPreview} cardNote={false} />}
              {fee > 0 && addonCharged(addon) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--wig-border-soft)', fontSize: '14px', fontWeight: 600, color: 'var(--wig-ink)' }}>
                  <span>Client pays in one payment</span><span>${fmtMoney(Math.round((fee + addonCharged(addon)) * 100) / 100)}</span>
                </div>
              )}
            </div>
          )}

          <div style={innerBoxStyle}>
            <div style={sectionEyebrowStyle}>Team on this payment</div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: '180px' }}>
                <label style={labelStyle}>Advisor</label>
                <TeamPicker role="advisor" value={advisorId} onChange={setAdvisorId} team={team} style={selectStyle} />
              </div>
              <div style={{ flex: 1, minWidth: '180px' }}>
                <label style={labelStyle}>Implementation Specialist</label>
                <TeamPicker role="is" value={isId} onChange={setIsId} team={team} style={selectStyle} />
              </div>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--wig-muted)', marginTop: '8px' }}>
              Pre-filled from the client. A client with none set takes these as their defaults.
            </div>
          </div>

          {!providerFunded && (
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '13px', color: 'var(--wig-ink)', cursor: 'pointer' }}>
                <input type="checkbox" checked={invoicedOutside} onChange={e => setInvoicedOutside(e.target.checked)}
                  style={{ accentColor: '#1D64A8', cursor: 'pointer' }} />
                Invoiced outside the portal
              </label>
              {invoicedOutside && (
                <div style={{ fontSize: '12px', color: 'var(--wig-muted)', marginTop: '6px' }}>
                  The client is never emailed about this payment: no request, reminders, invoice or receipt. Record the check or wire on the payment when it arrives.
                </div>
              )}
            </div>
          )}

          <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3}
              placeholder="Optional, for reference"
              style={{ ...inputStyle, resize: 'vertical' }} />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <NotificationPickers
              recipientIds={recipientIds}
              onRecipients={setRecipientIds}
              onRosterReady={setRosterReady}
            />
          </div>
        </>
      )}

      {blockReason && !submitting && (
        <div style={{ fontSize: '12px', color: '#EE6A33', fontWeight: 600, marginBottom: '8px' }}>{blockReason}</div>
      )}

      <div style={{ display: 'flex', gap: '8px', alignItems: 'stretch' }}>
        <button onClick={handleSubmit} disabled={blockSubmit}
          style={{ flex: 1, padding: '12px', borderRadius: '8px', background: blockSubmit ? '#93b4e8' : 'linear-gradient(135deg, #1D64A8 0%, #2E86C7 100%)', border: 'none', color: '#fff', fontSize: '15px', fontWeight: 600, cursor: blockSubmit ? 'not-allowed' : 'pointer', fontFamily: 'Inter, sans-serif' }}>
          {submitting
            ? (providerFunded || invoicedOutside ? 'Saving...' : 'Sending...')
            : (providerFunded ? 'Create revenue record' : invoicedOutside ? 'Create payment' : 'Send Payment Request')}
        </button>
        <button onClick={onCancel} disabled={submitting}
          style={{ padding: '12px 24px', borderRadius: '8px', border: '1px solid var(--wig-border-mid)', background: 'transparent', color: 'var(--wig-muted)', fontSize: '14px', fontWeight: 600, cursor: submitting ? 'not-allowed' : 'pointer', fontFamily: 'Inter, sans-serif' }}>
          Cancel
        </button>
      </div>

      {error && <p style={{ color: '#d93025', fontSize: '13px', marginTop: '12px', marginBottom: 0 }}>{error}</p>}
    </div>
  )
}

/**
 * Which Stripe this request will run on, said out loud BEFORE the admin presses
 * send. The rule is the backend's (utils/stripe-mode.ts): the COI's sandbox
 * toggle, which every one of their clients inherits.
 * The live line is orange because "real money" is the sentence that should stop
 * somebody who did not mean it.
 */
function ModeLine({ member }) {
  const sandbox = isSandboxCoi(member)
  return (
    <div style={{ marginTop: '10px', fontSize: '12px', fontWeight: 600, color: sandbox ? 'var(--wig-muted)' : '#EE6A33' }}>
      {sandbox
        ? 'Sandbox payment — this COI is in sandbox mode; no real money moves.'
        : 'Live payment — real money.'}
    </div>
  )
}

function RevenuePreview({ preview }) {
  return (
    <div style={{ marginTop: '14px', padding: '10px 12px', background: 'var(--wig-card)', borderRadius: '8px', border: '1px solid var(--wig-border-chip)' }}>
      <div style={{ fontSize: '11px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>Revenue share preview</div>
      <div style={rowStyle(false)}><span>Client fee</span><span>${fmtMoney(preview.fee)}</span></div>
      {preview.hasAdminFee && <div style={rowStyle(false)}><span>{preview.adminLabel}</span><span>${fmtMoney(preview.adminFee)}</span></div>}
      <div style={rowStyle(false)}><span>{preview.legalLabel}</span><span>${fmtMoney(preview.legal)}</span></div>
      <div style={rowStyle(false)}><span>{preview.processingLabel}</span><span>${fmtMoney(preview.processing)}</span></div>
      <div style={{ ...rowStyle(true), borderTop: '1px solid var(--wig-border-chip)', paddingTop: '6px', marginTop: '6px' }}>
        <span>Available Revenue Pool</span><span>${fmtMoney(preview.pool)}</span>
      </div>
      {preview.pool < 0
        ? <div style={{ fontSize: '12px', color: '#d93025', marginTop: '8px' }}>Hard costs and the processing fee exceed the client fee</div>
        : (
          <div style={{ marginTop: '8px' }}>
            <div style={rowStyle(false)}><span>{preview.coiLabel}</span><span>${fmtMoney(preview.coiShare)}</span></div>
            {/* The figure is real and it is the COI's — it just does not travel
                through the portal, and the admin should know that before the
                request goes out. */}
            {preview.viaErt && (
              <div style={{ fontSize: '12px', color: 'var(--wig-muted)', marginBottom: '4px' }}>
                Paid to ERT outside the portal; ERT pays the COI.
              </div>
            )}
            {preview.ertShare != null && <div style={rowStyle(false)}><span>{preview.ertLabel}</span><span>${fmtMoney(preview.ertShare)}</span></div>}
            <div style={{ ...rowStyle(true), borderTop: '1px solid var(--wig-border-chip)', paddingTop: '6px', marginTop: '6px' }}>
              <span>Net Profit Pool (IAG)</span><span>${fmtMoney(preview.net)}</span>
            </div>
          </div>
        )}
    </div>
  )
}

// The Implementation Fee's preview: the LEOS shell above with the hard-cost
// lines GONE rather than shown as zeros — this strategy carries no
// administration fee, no legal opinion letter and no ERT processing fee, and
// three $0.00 rows would read as three costs that happened to come to nothing.
// The fee and the pool are the same figure, said twice on purpose: the second
// line is the one the COI's share is a percentage of.
function ClientFeePoolPreview({ preview, cardNote = true }) {
  return (
    <div style={{ marginTop: '14px', padding: '10px 12px', background: 'var(--wig-card)', borderRadius: '8px', border: '1px solid var(--wig-border-chip)' }}>
      <div style={{ fontSize: '11px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>Revenue share preview</div>
      {/* Said above the figures because it is what makes the fee the WHOLE
          pool: a card fee is added to the client's charge rather than taken out
          of what IAG receives, so nothing below it moves either way. */}
      {cardNote && <div style={{ fontSize: '12px', color: 'var(--wig-muted)', marginBottom: '8px', lineHeight: 1.6 }}>
        A card payment has 2.9% + $0.30 added to the client's charge. IAG receives the full fee however they pay.
      </div>}
      <div style={rowStyle(false)}><span>Client fee</span><span>${fmtMoney(preview.fee)}</span></div>
      <div style={{ ...rowStyle(true), borderTop: '1px solid var(--wig-border-chip)', paddingTop: '6px', marginTop: '6px' }}>
        <span>Available Revenue Pool</span><span>${fmtMoney(preview.pool)}</span>
      </div>
      <div style={{ marginTop: '8px' }}>
        {/* Drawn even at 0%: an excluded mothership earns nothing, and a line
            that says so is the difference between a rule and an omission. */}
        <div style={rowStyle(false)}><span>{preview.coiLabel}</span><span>${fmtMoney(preview.coiShare)}</span></div>
        {preview.ertShare != null && <div style={rowStyle(false)}><span>{preview.ertLabel}</span><span>${fmtMoney(preview.ertShare)}</span></div>}
        <div style={{ ...rowStyle(true), borderTop: '1px solid var(--wig-border-chip)', paddingTop: '6px', marginTop: '6px' }}>
          <span>Net Profit Pool (IAG)</span><span>${fmtMoney(preview.net)}</span>
        </div>
      </div>
    </div>
  )
}

// The Nevada Bank Dynasty Trust's preview: the LEOS shell with ONE hard-cost
// line instead of three — the attorney fee.
function FeePctWaterfallPreview({ preview }) {
  return (
    <div style={{ marginTop: '14px', padding: '10px 12px', background: 'var(--wig-card)', borderRadius: '8px', border: '1px solid var(--wig-border-chip)' }}>
      <div style={{ fontSize: '11px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>Revenue share preview</div>
      <div style={rowStyle(false)}><span>Client fee</span><span>${fmtMoney(preview.fee)}</span></div>
      <div style={rowStyle(false)}><span>{preview.attorneyLabel}</span><span>${fmtMoney(preview.attorneyFee)}</span></div>
      <div style={{ ...rowStyle(true), borderTop: '1px solid var(--wig-border-chip)', paddingTop: '6px', marginTop: '6px' }}>
        <span>Available Revenue Pool</span><span>${fmtMoney(preview.pool)}</span>
      </div>
      <div style={{ marginTop: '8px' }}>
        <div style={rowStyle(false)}><span>{preview.coiLabel}</span><span>${fmtMoney(preview.coiShare)}</span></div>
        {/* The figure is real and it is the COI's — it just does not travel
            through the portal, and the admin should know that before the
            request goes out. */}
        {preview.viaErt && (
          <div style={{ fontSize: '12px', color: 'var(--wig-muted)', marginBottom: '4px' }}>
            Paid to ERT outside the portal; ERT pays the COI.
          </div>
        )}
        {preview.ertShare != null && <div style={rowStyle(false)}><span>{preview.ertLabel}</span><span>${fmtMoney(preview.ertShare)}</span></div>}
        <div style={{ ...rowStyle(true), borderTop: '1px solid var(--wig-border-chip)', paddingTop: '6px', marginTop: '6px' }}>
          <span>Net Profit Pool (IAG)</span><span>${fmtMoney(preview.net)}</span>
        </div>
      </div>
    </div>
  )
}

// The provider strategies' preview: one pool the provider owes rather than a
// fee taken apart, so the waterfall above it collapses to a single line and its
// source. Below that line it is the LEOS preview exactly — same split, same ERT
// note, same net.
function ProviderRevenuePreview({ preview }) {
  return (
    <div style={{ marginTop: '14px', padding: '10px 12px', background: 'var(--wig-card)', borderRadius: '8px', border: '1px solid var(--wig-border-chip)' }}>
      <div style={{ fontSize: '11px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px' }}>Revenue share preview</div>
      <div style={rowStyle(true)}><span>{preview.poolLabel}</span><span>${fmtMoney(preview.pool)}</span></div>
      <div style={{ fontSize: '12px', color: 'var(--wig-muted)', marginBottom: '4px' }}>{preview.implNote}</div>
      {preview.pool <= 0
        ? <div style={{ fontSize: '12px', color: '#d93025', marginTop: '8px' }}>These inputs leave no revenue to share</div>
        : (
          <div style={{ marginTop: '8px', borderTop: '1px solid var(--wig-border-chip)', paddingTop: '6px' }}>
            <div style={rowStyle(false)}><span>{preview.coiLabel}</span><span>${fmtMoney(preview.coiShare)}</span></div>
            {/* The figure is real and it is the COI's — it just does not travel
                through the portal, and the admin should know that before the
                record is created. */}
            {preview.viaErt && (
              <div style={{ fontSize: '12px', color: 'var(--wig-muted)', marginBottom: '4px' }}>
                Paid to ERT outside the portal; ERT pays the COI.
              </div>
            )}
            {preview.ertShare != null && <div style={rowStyle(false)}><span>{preview.ertLabel}</span><span>${fmtMoney(preview.ertShare)}</span></div>}
            <div style={{ ...rowStyle(true), borderTop: '1px solid var(--wig-border-chip)', paddingTop: '6px', marginTop: '6px' }}>
              <span>Net Profit Pool (IAG)</span><span>${fmtMoney(preview.net)}</span>
            </div>
          </div>
        )}
    </div>
  )
}
