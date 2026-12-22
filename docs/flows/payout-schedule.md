# FLOW — The payout schedule

WHEN a cleared payment's money goes out: the COI's revenue share and the legal and administration fees
paid to payees. Until 2026-09-24 every one of them was transferred the moment the payment cleared. IAG
asked for a cadence and for control over it, so they now go out on a **pay date** (v: 2026-09-24).

In plain words: when a payment clears, the portal works out everyone's share straight away and gives
the payment a pay date. On that date, in the morning run, the money goes out. Any admin can pay a
payment early or put it on hold, and every date and every change to it is recorded and shown.

## The rule

**ONE schedule** (Jake, 2026-09-24: no date windows — "set a schedule and use it"), set to **weekly on
Friday** from 2026-09-24 (migration 54). IAG switch it to monthly on the 15th themselves when Q4 ends.

| Schedule | Pays on |
| --- | --- |
| **Weekly** on a weekday (Mon–Fri) | that weekday of the week AFTER the Monday–Sunday week it cleared in |
| **Monthly** on a day (1–28) | that day of the month AFTER the one it cleared in |

- **The pay date is exactly the day the schedule names — no shifting for weekends or bank holidays**
  (Jake, 2026-09-24: "easier and less confusion"). A monthly 15th that is a Sunday pays that Sunday; a
  weekly Friday that is Christmas pays on Christmas. The Stripe transfer happens that day; when it lands
  in the COI's bank is their Connect payout timing, as always.
- **The schedule in force on the day the payment CLEARS decides**; a later edit re-dates only payments
  still waiting (see `save_payout_schedule`).
- **All dates are Eastern calendar days** (`YYYY-MM-DD`), because IAG, its COIs and the 06:00 Eastern run
  all live on that clock. "Cleared" is the day of `payment_date` for a client payment (the booking
  re-stamps it at clearing, so a row the sweep dates late keeps its real day), and the receipt's
  `revenue_received_at` for a provider row (so a receipt recorded late can be due at once).
- The arithmetic is `utils/payout-schedule.ts` (`payDateFor`, `nextPayDateAfter`). It still understands
  dated `window` rows (the table allows them); the screen no longer offers one and saves `windows: []`.

## The data

- **`payout_schedule`** (migration 50, deny-all RLS): ONE `default` row (no dates) plus dated `window`
  rows. `cadence` `monthly` (`pay_day_of_month` 1–28) or `weekly` (`pay_weekday` ISO 1–5). Windows may not
  overlap — refused by `save_payout_schedule`, not by the table.
- **`client_payments`** (migration 50): `payout_cleared_on`, `payout_due_on` (NULL until stamped),
  `payout_hold` + `_reason` / `_by` / `_at` (the CURRENT hold only), `payout_early_by` / `_at`.
- **`payout_events`** (migration 51, deny-all RLS): append-only history. `scheduled` (at clearing,
  `from` = cleared, `to` = pay date), `held` (reason), `released` (`to` = the new date), `paid_now`,
  `redated` (a schedule edit moved it), `schedule_changed` (payment_id NULL, `detail` = before/after and
  how many moved), `check_recorded` (migration 57), `refunded` (migration 62: the refund's reason,
  the admin as actor) and `coi_moved` (migration 130: the client moved to another COI, `detail` = from / to and
  the COI's share before and after; `client-payment-request.md` *Moving a client to another COI*). Written best-effort by `utils/payout-events.ts`: the history explains money, it never
  blocks it. The actor is the admin's email, or **"Stripe"** on a hold a dispute, a dashboard refund
  or a failed refund placed (v: 2026-09-29, *The controls*).
  **`transfer`** (migration 81, v88, 2026-10-07 — Jake: the history must show what WORKED and what did not):
  one line per attempt to move money and what came of it — `detail.outcome` `sent` / `not_sent` (no payout
  account) / `failed` / `unconfirmed` (an expired claim, `nightly-sweep.md`), `kind`, `amount`, `transfer_id`,
  `to`, the reason in `reason`. Written by wrappers around `runRevenueShare` / `runHardCostTransfers` /
  `runTeamShareTransfers` (`utils/transfer-history.ts`): a person's Pay now or Retry always (actor = them), the
  morning run's only when the outcome CHANGES (actor "system", "automatically"); team shares carry no name and no
  amount. `paid_now` now reads "Pay now pressed by …" — the press, never a claim that money moved. Transfer lines
  stay out of the Payouts screen's Changes feed and Last change column (`summarizeHistory`), which are about dates.
  **The card says a stuck state ONCE** (the header pill): the headline is the date ("Due Wednesday, October 7")
  with one line on why it waits, and a line's own chip shows only when there are several lines.

## Where the schedule bites

1. **Clearing** — `runRevenueShare` step (c) stamps the waterfall AND `payout_cleared_on` /
   `payout_due_on` in the SAME conditional update, so no row ever has figures without a date. A failed
   schedule read returns not-ok and stamps nothing (the sweep retries). The run that stamps writes the
   `scheduled` event when anything is left to transfer.
2. **Not Due, Via ERT, Via Team, Kept by IAG and Paid Outside are still settled at clearing** — none moves
   COI money (a Kept by IAG or Paid Outside share is left out of the clearing run's `scheduled` event, v96 /
   2026-11-02). **Paid Outside** (`members.payout_method` `outside`, VFO Services, IAG 2026-11-02): VFO bills
   IAG from its own portal, so the share is paid outside this one and an admin ticks "COI share paid outside
   the portal" on Progress (`outside_share_done`, `update_payment_step` step `outside_share`, like the ERT tick).
   **A COI switched to Kept by IAG or Paid outside later** (IAG, 2026-12-14): `update_coi` settles that COI's shares that
   have not gone out at once (`utils/coi-method-now.ts` `settleUnsentShares`, the same guard as step e2a: rev_paid null,
   Awaiting Payout Account or Failed; never a mothership's, Path A, a staff COI's or a refunded payment's), notes it on
   the COI, and answers `settled_now`. The team's shares are unchanged. A switch BACK leaves settled shares as they are.
3. **The gate** — `payoutGate(row)` answers `on_hold` (hold set, OR a refund active — v: 2026-09-29,
   below) or `scheduled` (date ahead). It is asked
   ONLY of an UNCLAIMED transfer (`rev_paid` / `{cost}_paid` null, `Awaiting Payout Account` or
   `Failed`): `runRevenueShare` step (e3) returns `{ ok: true, deferred, payout_due_on }` with nothing
   written; `runHardCostTransfers` returns state `scheduled` / `on_hold`. A resume of a claim in flight
   (`processing`) and the email of a transfer that already succeeded are past its reach.
4. **Sweep legs A and H** select only rows that are due (`payout_due_on <= today`, or NULL) and not held,
   plus claims in flight (a paid share still owed its email is leg S's since chat 24), **least recently offered first, then oldest
   pay date** (`sweep_a_at` / `sweep_h_at`, v: 2026-09-29 — so unfinishable rows cannot crowd out a row
   due today). A NULL date is an unstamped row, which the helper stamps and dates.
5. **Retry buttons** refuse a held or not-yet-due transfer with the control that moves it: Pay now, or
   Release.
6. **The webhook and `create_provider_receipt`** call the same helpers and so get the same gate; the
   receipt's per-row answer carries `deferred` and `payout_due_on`.
7. **Team shares paid by Stripe transfer** (Phase C, v: 2026-10-06; `flows/internal-team-share.md`) go out
   on the SAME pay date under the SAME gate: `runTeamShareTransfers` asks `payoutGate` of the payment
   before claiming a share, sweep leg P offers them, Pay now sends them. They live in
   `payment_team_shares`, so **`pendingTransfers` counts `team_share` only on a row carrying
   `team_stripe_pending`** — every caller that must see them reads it first through `attachTeamPending`
   (`utils/team-shares.ts`): Put on hold, Pay now, a schedule edit's re-dating, the Stripe dispute and
   dashboard-refund hold, Accounting → Payouts, the Payout card, the grids and the clearing run's
   `scheduled` event (written after the shares, so a payment whose only payout is a team share still gets
   its date line). A caller that forgets it silently treats the team share as paid.
8. **Team shares paid through payroll** (Phase D2, v: 2026-10-07) are NOT on the pay date: they go on the
   next payroll report (`flows/internal-team-share.md`), which takes only shares whose payment is not
   held — so `payout_hold` gates them too, and a **Stripe dispute or dashboard refund now holds a payment
   whose only owed money is payroll** (`team_payroll_owed`, `stripe-exceptions.ts`).
9. **A staff COI paid with their team pay** (Phase D1, v75) is settled at clearing as `rev_paid = "Via
   Team"` — like Via ERT, it moves no COI money; the share is a team share (7 or 8 above).

## The controls (any admin, Jake 2026-09-24)

Since v80 (2026-10-07) the payment detail's Pay now / Hold / Release stay open to every admin, but
`load_payouts`, `load_payout_schedule` and `save_payout_schedule` are SUPERADMIN only (`superadminOnly()`
in `router/dispatch.ts`): Accounting and Automation & Config are superadmin tabs (`flows/admin-invite.md` step 5).

- **`pay_payout_now`** — sets `payout_due_on` to today, lifts a hold the screen SHOWED (`override_hold:
  true`; the write is conditional on the hold flag it read, so a hold placed since the load is a 409,
  never wiped), stamps `payout_early_by/_at` only when the date was still AHEAD (an already-due payment is
  "sent now", not "paid early"), logs `paid_now`, then runs the share and the fees WITHOUT force. A double click cannot pay twice: the
  second press finds nothing unclaimed (400) or loses the claim inside the helper. Answers the detail
  body plus `pay_now` (per-transfer outcome).
- **`set_payout_hold`** — `hold: true` needs a reason (≤500) and a dated row with something left to pay;
  `hold: false` keeps a pay date still AHEAD, and moves a passed one to the next pay date strictly
  after today (a release "joins the next scheduled run"; Pay now is for today). Both writes are
  conditional on the flag they expect — a double click is a 409.
- **Holds Stripe places by itself** (v: 2026-09-29, `actions/payments/stripe-exceptions.ts`). A
  `charge.dispute.created` (a card chargeback, or an ACH return filed as a dispute) and a
  `charge.refunded` (money refunded from the Stripe DASHBOARD, outside the portal) put the payment's
  payouts ON HOLD automatically when anything is still unpaid (`pendingTransfers`, or since v78 a payroll
  team share still owed) — the same columns
  an admin's hold writes, with `payout_hold_by = "Stripe"`, the reason "Stripe dispute opened
  (<reason>)" or "Refunded in the Stripe dashboard (in full | in part)", and a `held` event in
  `payout_events` with actor **"Stripe"**. Conditional on the hold being off, so a second event is a
  no-op; a row already held, with nothing left to pay, or not yet cleared (no pay date) is left
  alone and the bell (`payment_disputed` / `stripe_refund_detected`) says which. **Release is the
  same button** — nothing distinguishes a Stripe hold once placed; a `charge.dispute.closed` bells
  who won and deliberately leaves the hold for a person to lift. None of it writes `payment_status`
  or moves money, and a `transfer.reversed` (a share or fee pulled back in the dashboard) only bells
  (`transfer_reversed`) — the portal still shows it paid. Until chat 17 all four events were
  acknowledged and dropped, so a disputed or refunded payment still paid out on its date.
- **A refund is a hold nobody can release** (v: 2026-09-29, backend v63; the Refund button,
  `flows/client-payment-request.md` *Refunds*). While `refund_status` is `processing`, `pending`,
  `refunded` or `recorded` (`refundActive`, `utils/refund.ts`), `payoutGate` answers `on_hold` and
  `pendingTransfers` answers `[]` — every money path asks one or the other, so nothing is ever paid
  on the payment again, and it sits on no Payouts list. `payout_hold` itself is NOT written: there is
  no flag for Release to lift. So **Pay now** and **Put on hold** refuse a refunded row (400 "Nothing
  on this payment is left to pay out."), **Record check** refuses it (409 "This payment has been
  refunded, so no check is owed.", its write also conditioned on `refund_status` null or `failed`),
  and the transfer claims in `revenue-share.ts` and `hard-costs.ts` repeat the same condition for a
  refund that lands between the gate and the claim (GOTCHA #37). The refund itself is refused once
  anything has gone out — the schedule is what makes that window days long.
- **A FAILED refund holds the payouts automatically** (`holdForFailedRefund`, `utils/refund.ts`). A
  `failed` refund is not active — it may be pressed again — but the money is back in IAG's balance
  and still owed to the client, so the failure writes an ordinary hold (`payout_hold_reason` "Refund
  failed: <why>", by the pressing admin, or "Stripe" when `refund.failed` / a failed `refund.updated`
  arrives; conditional on the hold being off; a `held` event) and bells `refund_failed`. Release is
  the person's decision, on the Payout card.
- **`save_payout_schedule`** — the whole schedule, validated. `preview: true` writes nothing and answers
  the next 6 pay dates plus every waiting payment it would move (`from` → `to`). A real save updates the
  default, inserts the new windows, THEN deletes the old ones (never left with no schedule), and
  re-dates payments whose date is still AHEAD, not held, not paid early — each move conditional on the
  date it read. A new date that has already passed goes to the next pay date after today instead
  (`clamped` in the preview), so a schedule edit never makes a waiting payment pay the next morning. Logs `schedule_changed` and one `redated` per move.
- **`load_payout_schedule`** — rows, the next 6 pay dates, and the last 10 schedule changes.
- **`load_payouts`** — every owed transfer as a line (status `scheduled` / `on_hold` / `due`), a LIVE
  Stripe payability check per distinct account (`ready` / `not_ready` / `none` / `unknown`, capped at
  40), `original_pay_date` + `last_change` per line, `recent_changes` (25), and `paid` (last 45 days).

## Wide holds — Hold all payouts, and one COI's (Brittany 2026-10-30, v: 2026-11-02)

IAG asked to "put ALL payments on hold for right now" as the first real invoices went out, and to hold
"any individual COI's payments" — a new COI with no W9 yet — until released. Both ride on the per-payment
hold above, which every payout path already obeys (`payoutGate`, the sweep's `payout_hold.eq.false`, the
payroll report), so neither adds a rule anywhere (`utils/payout-holds.ts`):

- **Hold all payouts** — `set_all_payouts_hold` (SUPERADMIN, Accounting → Payouts' top card,
  `shared/WideHoldCard.jsx`). The switch is the ONE row of `payout_controls` (migration 96, deny-all):
  `hold_all` + reason / by / at. ON (reason required, ≤300): the switch is claimed (a double click is a
  409), then every cleared, unheld, unrefunded payment with money still to go out — a transfer, or a
  payroll team share not yet reported — is held (`holdOwedPayments`). OFF: only those holds are lifted
  (`releaseScopedHolds`).
- **One COI's payouts** — `set_coi_payout_hold` (ANY admin, like a payment's Hold; the **Payout hold**
  card on the COI's Profile and an orange "Payouts on hold" chip in their hero). `members.payout_hold`
  + reason / by / at. It holds the WHOLE payment of that COI's clients — the COI's share, the team shares
  and the payee fees (Jake, 2026-11-02, Brittany's "release all payments for processing") — and leaves a
  signed note on the COI's profile either way.
- **Born held.** A payment that clears while either is on is held in the SAME write as its waterfall
  stamp (`revenue-share.ts`, `holdAtClearing`: Hold all first, then the COI's), so no payout attempt sees
  it unheld; the switch unreadable is a retry (`ok: false`), never a payout. A `held` event is logged.
- **Which hold is whose.** `client_payments.payout_hold_scope` is `all` or `coi` on a hold these placed,
  NULL on one an admin, Stripe or a failed refund placed. A release lifts only its own scope; a payment
  the OTHER wide hold still covers is HANDED to it (scope, reason and owner change; it stays held). Each
  released payment keeps a pay date still ahead and moves a passed one to the next pay date, like
  Release; `released` events are logged. The payment's Payout card shows the hold's reason ("All payouts
  on hold: …", "This COI's payouts are on hold: …").
- **Single-payment controls still work under a wide hold.** Release on one payment, or Pay now with its
  override, is a deliberate exception (it clears the scope). An admin's Hold, a Stripe dispute or refund
  hold, and a failed refund's hold TAKE OVER a wide hold (scope cleared), so that hold's release can never
  pay out a payment somebody held for its own reason.

## The screens

- **Payment detail → Payout card** (under Progress): the pay date in words ("Pays Friday, October 2,
  2026 — in 8 days"), or On hold (who, when, why), Due now, or Paid (when, and "Paid early by" if so);
  what will be paid (a moved date is read from the history below, not flagged above it — Jake); **Pay now** and **Put on hold / Release hold**, each behind a confirmation; the full payout
  history. The transfer steps read "Scheduled · Fri Oct 2" / "On hold" instead of a Retry. On a
  refunded payment the card offers no control (nothing is pending); a row never dated reads "This
  payment was refunded, so nothing will be paid out on it.", its header pill **Refunded — nothing
  paid**, and the history carries the `refunded` event. The **Refund** card sits directly beneath.
- **Team shares on the screens** (Phase C): what staff earn is superadmin-only (Jake), so a team line —
  "Team share", the person, "Team · <role>" under the name (a link to their Team profile) — is on Payouts'
  Upcoming and Paid lists for SUPERADMINS only (`load_payouts` filters by rank); the member's name links
  to their Team profile. The Payout card says only
  "Team share to the team by Stripe transfer —" (no amount) to anyone; the amounts are on the Team shares
  card. When the COI's share is settled (Paid, Not Due, Via ERT) but a payee fee or a team share is still
  owed, the server sends **`payout_rest`** (`restPayoutState`: `scheduled` / `on_hold` / `due` / `failed` /
  `no_account`) and the Payout pill speaks for THAT money — before it, a payment owing only a fee or a team
  share read "Not due". Since v82 a DUE fee or Stripe team share that failed reads **Failed**, one with no
  payout account **No payout account** (`transferTrouble`), even beside an owed COI share — before, both
  read "Due now"; the detail screens get it as `payout.trouble`.
- **Accounting → Paid by Hand** (2026-12-21): what is paid OUTSIDE the schedule — ERT, VFO, GFX, the law firm, check / ACH COIs —
  with check-offs and Record check from the list (`flows/paid-by-hand.md`). A check COI's share shows on both screens.
- **Accounting → Payouts**: next payout and current schedule at the top; **Upcoming** (On hold, Due now,
  then one group per pay date with totals; a "Last change" column says moved / held / released and by
  whom), **Paid** (last 45 days, on its date or paid early), **Changes** (every hold, release, early
  payment and schedule edit). `wigPayoutsView` remembers the view (#21: listed in BOTH key lists).
- **Automation & Config → Payout Schedule**: plain-English explanation, the **Payment schedule** (weekly
  on a weekday, or monthly on a day), **Review changes** → a confirmation listing every payment that will
  move → **Confirm and save**, and a change log with before/after.
- **One vocabulary everywhere** (Jake, 2026-09-24). Every grid that lists payments has a **Payment** pill
  (money in: Awaiting payment / Processing / Paid / Revenue received) and a **Payout** pill (money out:
  Scheduled · Fri, Oct 2 / On hold / Due now / In progress / Paid / Failed / No payout account / Payout
  account not ready / Not due / ERT to pay / Paid by ERT / **With team pay** (`Via Team`, a staff COI,
  v75) / **Kept by IAG** (`Kept by IAG`, v95) / **To pay outside** / **Paid outside** (`Paid Outside`, by
  `outside_share_done`, 2026-11-02) / **Refunded — nothing paid**, v: 2026-09-29, checked FIRST once the money has arrived), both from ONE function
  (`shared/PayoutPill.jsx`) — Accounting → Payments, a client's Payments tab, Tax Strategies' grids,
  Accounting → Payouts, the receipt detail ("Payout" column) and the Payout card header. **Sandbox** is a
  small tag under the client's name, never in a status column. The paperwork lines ("Confirmation not
  sent", "Invoice not sent") left the grid; they live on the Progress list and the overviews' Next action.
  Payouts' last column is **Last change** (a hold and its reason, a release, a schedule move, or —).
- **Step owners mean who has to act**: System (the portal, by itself), Admin, Client, Provider, or the COI's
  / payee's name; "IAG" is gone. **Provider records start with a ticked "Revenue received: $X" step**
  (no `amount`, so the Total does not double).

## COIs paid by check (IAG item 8, 2026-09-24)

IAG asked about BILL for COIs who don't want ACH; the answer built instead is a **payout method** per COI
(`members.payout_method` `stripe` | `check`, migration 56 — set on Add COI / Edit Profile; a check COI's
profile shows no Stripe card). Scheduling is unchanged. On the pay date `runRevenueShare` step **(e4)**
writes `rev_paid` **"Check Due"** instead of reading an account or transferring, and bells `coi_check_due`
(the tenth rule). "Check Due" is a latch: the sweep never re-offers it, retry refuses it, and it counts as
still owed (`pendingTransfers`). An admin pays it any way they like and presses **Record check or ACH** on
the Payout card (`record_check_payment`: **Paid by** `check` — number required — or `ach`, a payment sent from
IAG's own bank, Searle Hart's way (IAG, Brittany 2026-12-18, v151, migration 127) — reference optional, "ACH"
stored when none, so `rev_check_number` is filled for both and every "a number is recorded = paid" reader
holds; date defaults to today; allowed from Check Due or, early, from any unclaimed state; conditional on the
state read). That writes `rev_paid` succeeded with `rev_check_number` / `rev_paid_by` / `rev_check_recorded_by`
and logs `check_recorded` (`detail.paid_by`). **It sends NO statement** (since v151, as Pay now since v146): the
next morning run sends the COI ONE statement for everything recorded since their last (*Payout statements*,
below), its `[PAYOUT_NOTE]` reading "Your revenue share was mailed as check #1001 on … Please allow 7–10 business
days for it to arrive." and / or "Your revenue share was sent by ACH bank transfer on … (reference …). Please
allow 1–3 business days for it to reach your account." (Jake approved 2026-12-18; the Stripe sentence for a
Stripe COI). Pills read **Check due** / **Paid**; the Paid list says "By check #1234" or "By ACH, reference …"
(`paidByText`, `lib/payoutText.js`). Payee fees still go by Stripe transfer — COIs only.

**A weekly nudge until it is done** (v: 2026-09-29, sweep leg J, `flows/nightly-sweep.md`): a share
still **Check Due** a week or more past its pay date, and a **Via ERT** share whose "COI share paid to
ERT" tick is still off a week or more after the payment cleared, raise the `payout_followup` bell to
the payment's people — "COI check still not recorded" / "ERT share still not ticked" — then again
each week (timed by the sweep's own `payout_followup_at` stamp) until the check is recorded or the
tick is on. ERT's own cut on a split payment (`flows/coi-connect-setup.md` *Firms under ERT paid directly*, 2026-12-11) is chased the same way, "ERT's share still not checked".

## Overpayment Reconciliation — an amount withheld from a COI's next payouts (v: 2026-12-22, v155, migration 129)

A COI who was overpaid gives it back out of their next payouts (IAG, Brittany 2026-12-22). A superadmin enters an amount and a
reason on the COI's profile (`CoiWithholdingCard.jsx`; the COI never sees the reason). Entering it moves no money.

- **What it takes from:** the next COI share paid, by Pay now, the morning run, Retry or a recorded check / ACH, whichever is first;
  oldest entry first. What one payout cannot cover carries over. Only the COI's OWN money: never a share paid to a mothership in
  their place, Via ERT, outside, or Kept by IAG. Sandbox and live balances are apart (the entry takes the COI's mode).
- **What never changes:** `coi_share_amount`, the Net Profit Pool, team shares, Progress' figures. Only the payment is smaller.
- **Data:** `coi_withholdings` (the entries) and `coi_withholding_uses` (which payment took how much); left = amount − cancelled −
  uses, never stored. `client_payments.coi_withheld_amount`: NULL = not decided, 0 = none. `payout_statements.withheld`.
- **Stripe:** after the claim and before the transfer, `reserve_coi_withholding` fixes the figure on the row, so a retry under the
  same idempotency key always sends the same amount. A RESUMED transfer with no figure takes nothing (it may already have gone).
  Stripe refusing gives it back in the same write that says Failed (`fail_coi_transfer`). Withheld in full: no transfer, `succeeded`.
- **Check / ACH:** `record_coi_check` takes it and marks the share paid in one step. The screen sends the figure it showed
  (`withheld`); a different one now is refused, because the check written would be wrong. Nothing to pay needs no number.
- **Two at once** can never use the same dollar: the functions lock the payment, then the COI's entries.
- **Cancel** stops only what is left. **Delete sandbox test** gives a payment's withheld amount back (its uses go with it).
- **Statement:** PDF rows Total earned / Overpayment Reconciliation / Net payment; the email's figure is the net, plus "This is after
  an Overpayment Reconciliation of $X from the $Y you earned.", or, all withheld, "No payment was sent this time. The full amount
  went toward your Overpayment Reconciliation." A statement with nothing withheld is word for word as before.
- **Screens:** the Amount column is always what is really paid, the share and what is withheld in small print under it. Before a
  payout it is an estimate: Payouts takes it off the COI's due lines, then by date, then the held; Paid by Hand off the picked ones first.

## Payout statements — one email per person per payout (chat 24, v: 2026-10-26)

**Per COI, firm copied (v124, 2026-11-17):** a COI statement lists only that COI's clients (per mode)
and goes to the COI's **Primary Email** with its firm's **billing email** in Cc (`sendOne`'s
`copyTo`, skipped when already a recipient), or to whichever of the two exists; "Dear" the COI's
first name; the PDF names "person, firm". IAG asked for COIs to keep hearing about their own clients,
so a firm of three COIs gets three statements per run; the transfers are unchanged (one per payment,
`flows/coi-connect-setup.md`). The `payout_statements` row carries `member_number` and `firm_id`
(migration 105). Neither address on file rings **"COI has no email address"** (`coi_email_missing`,
`dedupe: "ever"`). From v120 to v123 it was one combined statement per firm to the billing email.

**IAG's ask (Brittany, 2026-10-22):** a COI paid for five clients used to get five emails, one per
payment; VFO Services does the same and IAG found it cluttered. Now each person gets ONE email with ONE
PDF listing every client in that payout. **The transfers are unchanged** — still one per payment, with
its own key, claim and refund race — and Stripe already bundles them into one bank deposit.

- **Who:** a COI share at `rev_paid` `succeeded` (a Stripe transfer, or a check recorded) with
  `rev_email_sent_at` null; a Stripe-paid team share (`pay_method` `stripe`, today one person) at `paid`
  with `email_sent_at` null. Kept by IAG, Paid Outside, Via ERT, Via Team and Not Due never reach `succeeded`, so get
  none, as before. Payroll team members are on the payroll report, as before.
- **When:** sweep leg S, every run, for everyone owed one (`flows/nightly-sweep.md`); and AT ONCE for the
  one person a press just paid — **Send revenue share email** (`retry_revenue_share`).
  **NOT Pay now** (v146, IAG Brittany 2026-12-11) **nor Record check or ACH** (v151, Brittany 2026-12-18): the
  money goes (or is recorded) at once, its statement waits for the next run, so ten presses for one COI make
  one email listing all ten. A press between the 6:00 and
  10:00 AM Eastern runs is emailed in the 8:00 or 10:00 run that day. A share sent at clearing (a receipt or
  webhook on its pay date) waits for the next run. `runRevenueShare` step (h) and `runTeamShareTransfers`
  draft NOTHING now.
- **The claim** (`utils/payout-statements.ts`): a `payout_statements` row (migration 90, deny-all RLS:
  kind, COI or team member, mode, `payout_date`, count, total, `status` drafting / sent / failed, `to_email`,
  `emailed`, `actor`) is inserted, then each candidate joins it by a conditional write of
  `client_payments.rev_statement_id` / `payment_team_shares.statement_id` (IS NULL), so a sweep and a Pay
  now landing together never email one share twice. A failed PDF or draft RELEASES the claim (status
  `failed`, `error`) for the next run; a run that died holding one is released after 15 minutes. Once the
  draft exists, nothing is released (a stamp failure is logged), or the shares would be emailed again.
- **Grouping:** by COI (the client's `coi_member_number`) or team member, AND by mode — a sandbox payment
  gets its own statement, subject prefixed `[SANDBOX] ` and the PDF eyebrow `SANDBOX`.
- **The email:** templates `COI_PAYOUT / coi_payout_statement` and `TEAM / team_payout_statement` (on Draft;
  tokens `[First Name]`, `[COI Name]` / `[Team Member Name]`, `[PAYOUT_DATE]`, `[STATEMENT_NUMBER]`,
  `[LINE_COUNT_TEXT]` "3 client payments", `[TOTAL]`, `[PAYOUT_NOTE]` the Stripe or check sentence). The old
  per-payment `coi_revenue_share` and `team_share_paid` are switched OFF, kept. Wording avoids the #50 phrases.
- **The PDF** `Revenue-Share-Statement-S-XXXXXXXX-<name>.pdf`: header (person, statement number `S-` + the
  first 8 of the id, paid date, count), then COI columns Client · Client # · Strategy · Reference · Received ·
  Amount received (a fee discount under it) · Level / share · Your share; team columns Client · Client # ·
  Strategy · Received · Role · Basis · Your share; a total row. Lines run oldest received first, then by client
  name; dates are short ("Oct 26, 2026") and every cell stays on one line except Strategy, Basis (at spaces) and
  Reference (anywhere). Not filed anywhere — the email is the record.
- **No email address:** a COI rings `coi_email_missing` once per payment (dedupe ever) and is skipped until
  one is added; the payment's "COI revenue share email" step stays open with its Send button.
- **A failure is SAID, never silent** (Jake, 2026-10-26, v102): a statement that could not go (no PDF, Gmail
  down or refusing, no address resolved; a team member with no email) rings **"Payout statement not sent -
  <person>"** on the existing `email_send_failed` rule (superadmins by default, `bellEmailProblem` in
  `utils/send-email.ts`), ONCE while unread however many runs retry, and marks it read when a later statement
  for that person goes (`clearEmailProblem`). The money is never held for an email.

## Emails

**Superseded for COIs and team members by the payout statement (above, chat 24); kept as history.**
The COI revenue share email is drafted when the share is TRANSFERRED, so its opening now reads "today we
sent your revenue share for the following payment" and a **Payment received on `[RECEIVED_DATE]`** row
names the day the money arrived (migration 52, applied WITH the backend deploy — the old code would
print the token raw). The payee fee email already said "today we sent", so it is unchanged.

## Operating notes

- **The sweep runs 10:00, 12:00 and 14:00 UTC** (06:00 / 08:00 / 10:00 Eastern, migration 53): a big pay
  date can exceed a leg's 50-row cap, and the follow-up runs finish it the same morning.
- **Stripe's automatic payouts to IAG's bank** would move held money out of Stripe before the pay date;
  a transfer then draws on an empty balance and fails (`Failed` + bell, retried by the sweep). IAG's
  Stripe payout schedule must be manual, or a buffer kept (#23).
- **"No payout account" is now found on pay day**, not at clearing — Accounting → Payouts flags it ahead.
- **Rolling back the backend alone pays every waiting payment, holds included, on the next run** — the
  old code ignores the columns. Pause the cron job (`cron.alter_job(..., active := false)`) FIRST.
