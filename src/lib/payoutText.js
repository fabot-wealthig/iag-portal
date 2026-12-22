// The payout schedule in words — the ONE place a pay date, a payout status and a
// change to either is phrased, so the payment detail, Accounting → Payouts and
// the schedule settings can never describe the same fact two ways (Jake,
// 2026-09-24: when money goes out, and anything that changed that, must be
// plain to see).
//
// Pay dates arrive as "YYYY-MM-DD" Eastern calendar days. They are formatted at
// UTC midnight so no browser timezone can shift them a day.

export const PAYOUT_ORANGE = '#EE6A33'
export const PAYOUT_GREEN = '#1b9254'
export const PAYOUT_BLUE = '#1D64A8'
export const PAYOUT_RED = '#d93025'

function parseDay(day) {
  if (!day) return null
  const [y, m, d] = String(day).slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(Date.UTC(y, m - 1, d))
}

/** "Friday, October 2, 2026" — the headline form. */
export function payDateLong(day) {
  const d = parseDay(day)
  return d ? d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '—'
}

/** "Fri, Oct 2" — the compact form for rows and history lines. */
export function payDateShort(day) {
  const d = parseDay(day)
  return d ? d.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }) : '—'
}

/** "Sep 24, 2026, 3:14 PM" — when something was DONE, in the viewer's own clock. */
export function whenText(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

/** Whole days from `today` to `day` (both "YYYY-MM-DD"); negative when past. */
export function daysUntil(day, today) {
  const a = parseDay(today)
  const b = parseDay(day)
  if (!a || !b) return null
  return Math.round((b - a) / 86400000)
}

/** "today", "tomorrow", "in 8 days", "3 days ago". */
export function relativeDay(day, today) {
  const n = daysUntil(day, today)
  if (n == null) return ''
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n > 1) return `in ${n} days`
  if (n === -1) return 'yesterday'
  return `${-n} days ago`
}

export function moneyText(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'
}

/** What IAG calls money withheld from a COI who was overpaid before (Brittany, 2026-12-22). */
export const WITHHOLDING_NAME = 'Overpayment Reconciliation'

/** What a COI is really sent: the share less anything withheld, added in cents. */
export function lessWithheld(share, withheld) {
  return (Math.round(Number(share || 0) * 100) - Math.round(Number(withheld || 0) * 100)) / 100
}

/**
 * What comes off each share when a COI's balance is taken across several, in the
 * order given (the first ones paid use it up). Answers one figure per share.
 */
export function spreadWithheld(shares, balance) {
  let left = Math.round(Number(balance || 0) * 100)
  return shares.map(share => {
    const take = Math.min(left, Math.round(Number(share || 0) * 100))
    left -= take
    return take / 100
  })
}

export const TRANSFER_KIND_LABEL = {
  rev_share: 'COI revenue share',
  legal_fee: 'Legal fee',
  admin_fee: 'Administration fee',
  team_share: 'Team share',
}

/** A revenue share is the COI's, unless the mothership is paid in its place (IAG, 2026-11-23). */
export function transferKindLabel(kind, toMothership) {
  return kind === 'rev_share' && toMothership ? 'Mothership revenue share' : TRANSFER_KIND_LABEL[kind]
}

export const WEEKDAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
]

/** "Weekly, every Friday" / "Monthly, on the 15th". */
export function cadenceText(row) {
  if (!row) return '—'
  if (row.cadence === 'weekly') {
    const wd = WEEKDAYS.find(w => w.value === Number(row.pay_weekday))
    return `Weekly, every ${wd ? wd.label : 'weekday'} (for the prior Monday to Sunday)`
  }
  return `Monthly, on the ${ordinal(row.pay_day_of_month)} (for the prior month)`
}

export function ordinal(n) {
  const v = Number(n)
  if (!Number.isFinite(v)) return '—'
  const s = ['th', 'st', 'nd', 'rd']
  const m = v % 100
  return v + (s[(m - 20) % 10] || s[m] || s[0])
}

/**
 * One payout_events line as a sentence. `nameOf` turns an admin email into a
 * name where the caller has the roster; "system" is the pipeline itself.
 */
export function describePayoutEvent(e, nameOf = (x) => x) {
  const who = e.actor === 'system' ? 'the system' : nameOf(e.actor)
  switch (e.event) {
    case 'scheduled':
      return `Payment cleared ${payDateShort(e.from_date)}. Scheduled to pay ${payDateLong(e.to_date)}.`
    case 'held':
      return `Put on hold by ${who}${e.reason ? `: "${e.reason}"` : ''}. It will not pay until released.`
    case 'released':
      return `Hold released by ${who}. Now pays ${payDateLong(e.to_date)}${e.from_date && e.from_date !== e.to_date ? ` (was ${payDateShort(e.from_date)})` : ''}.`
    case 'paid_now':
      // The press only — what came of it is the "transfer" line(s) after it.
      return e.from_date && e.to_date && String(e.from_date) > String(e.to_date)
        ? `Pay now pressed by ${who}, ahead of its scheduled date (${payDateShort(e.from_date)})${e.reason ? `: "${e.reason}"` : ''}.`
        : `Pay now pressed by ${who}${e.reason ? `: "${e.reason}"` : ''}.`
    case 'transfer':
      return transferText(e, who)
    case 'redated':
      return `Moved from ${payDateShort(e.from_date)} to ${payDateLong(e.to_date)} because ${who} changed the payout schedule.`
    case 'refunded':
      return `Refunded by ${who}${e.reason ? `: "${e.reason}"` : ''}. Nothing will be paid out on this payment.`
    case 'check_recorded': {
      const held = Number(e.detail?.withheld) > 0 ? ` $${moneyText(e.detail.withheld)} was withheld (${WITHHOLDING_NAME}).` : ''
      if (held && !(Number(e.detail?.amount) > 0)) return `Settled by ${who} with nothing to pay.${held}`
      return e.detail?.paid_by === 'ach'
        ? `Paid by ACH${e.detail?.check_number && String(e.detail.check_number).toUpperCase() !== 'ACH' ? `, reference ${e.detail.check_number}` : ''}, sent ${payDateLong(e.to_date)}. Recorded by ${who}.${held}`
        : `Paid by check #${e.detail?.check_number ?? '—'}, dated ${payDateLong(e.to_date)}. Recorded by ${who}.${held}`
    }
    case 'coi_moved': {
      // A client moved to another COI (backend actions/clients/move-coi.ts). The
      // team's figures stay off: they are superadmin-only.
      const d = e.detail || {}
      const b = d.before, a = d.after
      const share = b && a ? ` The COI's share went from $${moneyText(b.coi_share_amount ?? 0)} to $${moneyText(a.coi_share_amount ?? 0)} (${a.paid_how}).` : ''
      return `Client moved from ${d.from_coi_name || d.from_coi} to ${d.to_coi_name || d.to_coi} by ${who}${e.reason ? `: "${e.reason}"` : ''}.${share}`
    }
    case 'schedule_changed': {
      const n = Number(e.detail?.redated ?? 0)
      return `Payout schedule changed by ${who}. ${n === 0 ? 'No waiting payments changed date.' : `${n} waiting ${n === 1 ? 'payment' : 'payments'} moved to a new date.`}`
    }
    default:
      return `${e.event} by ${who}.`
  }
}

// One attempt to move money and what came of it (backend utils/transfer-history.ts).
// A team share carries no name and no amount: those are superadmin-only.
function transferText(e, who) {
  const d = e.detail || {}
  const what = transferKindLabel(d.kind, d.to && d.to !== 'the COI') || 'Transfer'
  const amount = d.amount != null ? ` of $${moneyText(d.amount)}` : ''
  const to = d.to ? ` to ${d.to}` : ''
  const by = e.actor === 'system' ? 'automatically' : `by ${who}`
  const why = e.reason ? `: ${String(e.reason).replace(/\.$/, '')}` : ''
  switch (d.outcome) {
    case 'sent': {
      if (!(Number(d.withheld) > 0)) return `${what}${amount} sent${to} ${by}.`
      const net = lessWithheld(d.amount, d.withheld)
      return net > 0
        ? `${what} of $${moneyText(net)} sent${to} ${by}: the $${moneyText(d.amount)} share less $${moneyText(d.withheld)} ${WITHHOLDING_NAME}.`
        : `${what}${amount} withheld in full (${WITHHOLDING_NAME}). Nothing was sent.`
    }
    case 'not_sent': return `${what}${amount} not sent: no payout account yet.`
    case 'failed': return `${what}${amount} failed${why}.`
    case 'unconfirmed': return `${what}${amount} never confirmed${why}.`
    default: return `${what} attempt ${by}.`
  }
}

/** The colour of a history line: green for money sent, orange for waiting, red for a failure. */
export function payoutEventColor(e) {
  if (e.event === 'held') return PAYOUT_ORANGE
  if (e.event !== 'transfer') return 'var(--wig-ink)'
  const o = e.detail?.outcome
  return o === 'sent' ? PAYOUT_GREEN : o === 'not_sent' ? PAYOUT_ORANGE : PAYOUT_RED
}

/** The headline word for a change, for chips and feed rows. */
export const PAYOUT_EVENT_LABEL = {
  scheduled: 'Scheduled',
  held: 'Held',
  released: 'Released',
  paid_now: 'Paid now',
  redated: 'Date moved',
  schedule_changed: 'Schedule changed',
  check_recorded: 'Check recorded',
  refunded: 'Refunded',
  transfer: 'Transfer',
  coi_moved: 'COI changed',
}

// How a recorded share was paid (migration 127): a check, or an ACH from IAG's
// bank. "ACH" alone is what the server stores when no reference was given.
export function paidByText(payment) {
  const ref = String(payment.rev_check_number || '').trim()
  if (payment.rev_paid_by === 'ach') return ref && ref.toUpperCase() !== 'ACH' ? `by ACH, reference ${ref}` : 'by ACH'
  return `by check #${ref}`
}
