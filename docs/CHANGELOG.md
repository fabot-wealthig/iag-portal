# CHANGELOG

Narrative history of the IAG Portal, **newest entry first**.

Format: `## YYYY-MM-DD — headline`, followed by bullets describing what changed and why.

One change = one entry = one squashed commit on `main`. A change may span several chats; it still
gets exactly one entry. Superseded facts move here out of `docs/SESSION_REFERENCE.md` when the hub
is updated, so the hub only ever holds current state.

## 2026-12-22 — Move to another COI (a client and its payments, re-split)

Backend v156–v157 (`actions/clients/move-coi.ts`, `router/dispatch.ts`, `utils/payout-events.ts`), migration 130
(`20261222150000_move_client_coi`), frontend `MoveClientCard.jsx`, `CoiClients.jsx`, `CoiSearch.jsx`, `pages/Portal.jsx`,
`lib/payoutText.js`.

- **Why:** Brittany (IAG) asked to make COI reassignments herself instead of emailing Jake for a data fix: Amal and Mahmoud
  Arafa (Tax Hive → IAG, Implementation Fees paid), Brent Mowinski (Taggert Kelly's TMK Trillium → IAG, a LEOS paid) and Anas
  Obeid (Brent Mowinski's Tadricks Tax → Robert Dorcey, Elite Tax & Financial, an Implementation Fee paid).
- **What:** the client's **Profile ▾ → Move to another COI** (superadmin): a preview of every payment's COI share, Net Profit
  Pool and team total before and after, then the move. Cleared payments are re-split as if they had cleared under the new COI
  (team shares at today's rates, the COI manager's following the new COI); the whole move is refused while anything has gone
  out. **Merge** (Jake's choice, 2026-12-22): when the same person is already set up under the new COI, the payments move onto
  that client and the old record is deleted, its number kept registered. One transaction (`public.move_client_coi`).
  `flows/client-payment-request.md` *Moving a client to another COI*.
- **Tested:** Claude — the four re-splits with the real code (Amal $0 → $1,600 Kept by IAG, NPP $4,000 → $2,400; Mahmoud $0 →
  $2,500, NPP $6,250 → $3,750; Brent $4,291.47 → $8,582.94, NPP $17,165.87 → $12,874.40; Anas $2,200 Kept → $1,100 by Stripe,
  NPP $3,300 → $4,400), the SQL transaction on Amal's merge, rolled back; type gate and build. Backend v156, migration 130,
  smoke passed (Jake). In sandbox (Claude, in the browser, Jake signed in): a wired $1,000 Implementation Fee moved 99.2.0183-002
  → 1.2.0180-006 (manager share added, team $93 → $108), then merged into 46.3.0186-002 (Paid Outside, both PDFs copied, old
  record gone, number kept), refused while "paid outside" was checked off, F5 on the screen. **Found and fixed (v157):** a
  sandbox share whose role goes away stayed "sandbox payment" void (it counts as if paid), so the COI manager's $15 was not taken
  off; it is now voided "reassigned" (re-tested; GOTCHA #71). A merge now also fills the merged-into client's missing Advisor and IS.
  The test data is deleted (payment, both clients); left for Jake: the deleted client's two original PDFs in its vault folder and
  six move notes on the three test COIs. Smoke passed on v156, not re-run on v157 (only `move_client_coi` changed).

## 2026-12-22 — Overpayment Reconciliation (an amount withheld from a COI's next payouts)

Backend v155 (`utils/coi-withholding.ts`, `actions/members/coi-withholdings.ts`, `actions/payments/revenue-share.ts`,
`actions/payouts/record-check.ts`, `utils/payout-statements.ts` and the readers), migration 129
(`20261222120000_overpayment_reconciliation`), frontend `CoiWithholdingCard.jsx`, `PayoutCard.jsx`, `PaidByHandPanel.jsx`,
`PayoutsPanel.jsx`, `CoiSearch.jsx`, `PaymentDetail.jsx`, `lib/payoutText.js`, `lib/revShareText.js`.

- **Why:** Brittany (IAG) needs to take back what a COI was overpaid out of their next payout, with the statement showing each
  client's share, "Overpayment Reconciliation" and the net payment. She confirmed (2026-12-22): what one payout cannot cover
  carries over, and it must work for check and ACH COIs too.
- **What:** a superadmin card on the COI's profile (amount, reason, history, cancel what is left). The next Stripe transfer or
  recorded check is smaller by it. The COI's share, the Net Profit Pool and the team's shares never change.
  `flows/payout-schedule.md` *Overpayment Reconciliation*.
- **Amount column** (Jake, in testing): Paid by Hand and Payouts show what is really paid, the full share in small print under it.
- **Found and fixed:** a COI share just sent answered `existing: true`, so the payout history never logged a COI transfer as sent
  (none ever, against 65 team transfers). The money was right. Past ones are not back-filled (#70).
- **Tested:** Claude — the SQL functions with 20 payouts at once ($950.00 withheld of $950.00), 35 checks of the real payout code
  on a throwaway database with a fake Stripe, every screen on that copy. Jake — smoke on v155 (25 loaders); in sandbox $500
  withheld over two payments (all of the first, $100 of the second), $150 off a recorded check, and one statement for the three:
  $1,200.00 earned, $650.00 withheld, $550.00 net (email and PDF); a $50
  entry cancelled.

## 2026-12-21 — OG Planning Fee renamed Consulting Fee

Migration 128 (`20261221120000_consulting_fee_rename`), data only, no code or deploy.

- **Why:** Brittany (IAG) asked for the name "Consulting Fee".
- **What:** as migration 125 did: `strategies.name` and the two explainer lines (every screen, email and new document reads the
  name); the key stays `OIL_GAS`. The one uninvoiced fee line (33.1.0148-324) reads "Consulting Fee Implementation Fee"; the two
  already invoiced keep "Oil & Gas Implementation Fee", the words their invoices were sent with.
- **Checked:** the name, explainer and the three fee lines by SQL; advisor `lints: []`.

## 2026-12-21 — Paid by Hand (everything paid outside the portal, by who is owed); every list past 1,000 rows

Backend v152–v154 (`actions/payouts/manual.ts`, `utils/manual-payouts.ts`, `utils/read-all.ts` and its ten callers), no migration,
frontend `PaidByHandPanel.jsx` (+ `Portal.jsx`, `AccountingPaymentsPanel.jsx`, `CoiSearch.jsx`).

- **Why:** Brittany (IAG) asked how ERT and VFO are paid: does the portal send Tracy anything, is there a breakout, must they track it by
  hand. ERT and VFO request their money from their own VFO portal; nothing told Tracy what had cleared, and every amount paid outside
  the portal sat on its own payment. Jake: one screen grouping it all, no link between the portals and no auto pay.
- **Paid by Hand** (Accounting, superadmins): ERT, VFO Services, GFX, the law firm and each check / ACH COI, a total per group, one row
  per payment opening it; built off `buildPaymentSteps`' outstanding manual steps so it can never disagree with Progress. A CSV per
  group to send Tracy (filtered downloads say so). `flows/paid-by-hand.md`.
- **Checkboxes** (Jake): pick rows or a whole group, one confirmation naming the amount, then the payment page's own writes one by one
  (`update_payment_step`, `record_check_payment` with one number for all); refusals listed, the rest carry on; **Undo** for check-offs.
  The second exception to standing rule 4. v153 adds each amount's `step` to `load_manual_payouts`.
- **1,000 rows** (v154, #69): PostgREST's `max_rows` is 1,000 here (Management API, 2026-12-21) and a read past it just stops. Clients
  were at 942 and owed payroll shares near 800 — past 1,000 the overviews would drop clients and the payroll report would leave staff
  shares off. `utils/read-all.ts` (`readAll` pages, `readIn` chunks id lists by 100) now reads the overviews, Payments, Payouts, Paid by
  Hand, receipts, payout histories, `attachTeamPending` and the payroll screen and report. Client numbers (999 per COI) and members /
  firms (~120) were left as they are.
- **Found, no change:** the October–December payroll reports were empty because Hold all payouts (on since 2026-11-02) holds the
  payroll shares too — Brittany knows; the 162 cleared-and-released shares ride January's report.
- **Tested:** Jake — smoke on v152 / v153 / v154 (24 loaders), the list and totals against SQL, the ERT download, a sandbox MDCD
  receipt checked off (VFO, ERT, Undo) and recorded by check, the DB confirming each, then deleted; every screen unchanged on v154 and
  Team Payroll's 747 shares = SQL. Claude — the grouping against live rows, the helper at 0 / 999 / 1,000 / 1,001 / 2,500 rows.

## 2026-12-18 — VFO paid as ERT, Timothy under ERT, GFX and VFO COIs paid by hand, OG Planning Fee, checks batched and ACH

Backend v150–v151 (`utils/revenue-waterfall.ts`, `utils/payment-steps.ts`, `utils/refund.ts`, `actions/payouts/record-check.ts`,
`utils/payout-statements.ts`, `actions/payouts/load.ts`, `actions/payments/revenue-share.ts`), migrations 121–127, frontend
`revenuePreview.js`, `TaxStrategiesPanel.jsx`, `PayoutCard.jsx`, `PaymentDetail.jsx`, `PayoutsPanel.jsx`, `lib/payoutText.js`.

- **Why:** two emails from Brittany (IAG). 2026-12-16: every VFO COI is paid by VFO, not by the portal. 2026-12-18: six
  asks (VFO's fees, Timothy, his clients, Carson's Stripe, GFX, the Oil & Gas name), then paper checks and Searle Hart by ACH.
- **Nine VFO COIs Paid outside the portal** (migration 121, applied 2026-12-16 on an earlier branch, folded in here): 46.2.0192,
  0203–0207, 46.3.0208, 46.2.0219, 46.2.0226 to payout method `outside`, the same as saving each on the COI form; no share of
  theirs had been sent. Jeffery Hill 46.2.0228, added after, followed (migration 123, Brittany: like every VFO advisor).
- **VFO paid the same as ERT** (v150, migration 126): `pathAMothership` (1 or 46) in `revenue-waterfall.ts` and its mirror in
  `revenuePreview.js`. A VFO COI takes ERT's flat Path A share (60% Boxhouse / Closehaul / MDCD / NBDT, 50% LEOS / LEOS V2)
  and on LEOS the affiliated 10% processing fee, which is VFO's: `client_payments.processing_fee_payer` "VFO", the step "VFO
  processing fee paid", ERT nothing on that payment. Only ERT's COIs go `Via ERT` or take the ERT split; a VFO share follows
  its payout method (Paid outside). Film, R&D and OG Planning Fee exclude ERT only, so VFO stays on the ladder there (open
  question for Brittany). Stamped at clearing, so only payments clearing from v150 on; one unpaid VFO LEOS was waiting.
  Tax Strategies says so on the five Path A cards and LEOS's processing step.
- **Timothy Sanchez-Mustapha** (migration 122): his new profile had been made under mothership 108 (immutable), so it was
  recreated as 1.2.0229 under ERT on his own firm (which keeps its Stripe account) with the ERT split on, like Tax Smart.
  108.2.0227 and mothership 108 deleted, 0227 never reissued. Deborah Moerland (1.2.0111-002 → 1.2.0229-001) and Nate Miller
  (1.2.0111-003 → 1.2.0229-002) moved from LifePlan Tax; their held $900 / $1,200 shares now go to him. His Stripe setup
  is not finished (no terms, no bank), so they will hold until it is.
- **GFX paid by hand** (migration 124, v150 wording): both GFX payees inactive, `admin_fee_payee_id` cleared on the 26 live
  LEOS rows not yet paid (none had a transfer); the step reads "Pay administration fee outside the portal".
- **Oil & Gas renamed OG Planning Fee** (migration 125): the strategy's name and explainer and the one uninvoiced fee line;
  the two already invoiced keep their printed wording.
- **Checks batched and ACH** (v151, migration 127, `client_payments.rev_paid_by`): Record check no longer emails the COI at
  once; the morning run sends one statement per COI for everything recorded since their last, as Pay now since v146.
  The form is **Record check or ACH**: a check needs its number; an ACH (sent from IAG's bank, Searle Hart) takes an optional
  reference, "ACH" stored when none, so `rev_check_number` stays filled for the refund and exception guards. The statement
  says "sent by ACH bank transfer … Please allow 1–3 business days" (wording Jake approved).
- **Carson Grover's Stripe** (no portal change): his Express account paid out to Innovation Consulting's Chase ••7703 (he
  onboarded while signed into IAG's Stripe, GOTCHA #68); he replaced it with Chase ••2217 on 2026-12-18. $6,147.50 already
  went to ••7703, owed to him by hand.
- **Tested** (Jake, sandbox + live reads, 2026-12-18): Timothy's profile, firm and clients; Jeffery Hill; GFX's manual step on
  a paid LEOS; the rename; a VFO LEOS and Boxhouse previewed and cleared (10% VFO fee, 50% / 60%, not Via ERT) and an ERT
  client unchanged; a check and an ACH recorded with no email, then one statement carrying both sentences. Smoke passed on
  v150 and v151.

## 2026-12-14 — Fixing payouts after a client has paid: Advisor / IS, Kept by IAG at once, a client's COI, partial refunds

Backend v147–v149 (`actions/team/change-payment-team.ts`, `utils/coi-method-now.ts`, `actions/payments/partial-refund.ts`,
`utils/partial-refund.ts`), migrations 119 and 120, frontend `TeamSharesCard.jsx`, `CoiSearch.jsx`, `RefundCard.jsx`,
`PaymentDetail.jsx`.

- **Why:** IAG (2026-12-14) sent five problems with payouts where something was set wrong before the client paid. Jake
  took the recommended answer to each.
- **Change Advisor or IS** (`change_payment_team`, superadmin): a button on the Team shares card. It changes the
  payment's Advisor and IS (and, ticked by default, the client's own). Once the payment has cleared, the Advisor, Advisor
  Lead, IS and IS Team Lead shares are worked out again off the same Net Profit Pool at today's rates. A person who leaves
  the payment has their share voided "reassigned"; the COI's and the COI manager's shares never move. Refused while one of
  those shares is paid, being paid, on a payroll report or set by hand. The Stripe team-share claim now also matches the
  person it read. A client note records each change. `flows/internal-team-share.md` *Changing a payment's Advisor or IS*.
- **Kept by IAG at once:** switching a COI to Kept by IAG or Paid outside the portal (`update_coi`) now settles their
  shares that have not gone out, right away (`settleUnsentShares`, the same guard as revenue-share step e2a), and notes
  it on the COI. The team's shares are unchanged. Before, the pay-date run already kept the money, but every screen showed
  the share as owed until then. `flows/payout-schedule.md` step 2.
- **A client under the wrong COI profile:** a one-off data fix, not a tool (Jake). Migration 119 moved Craig Coombs from
  Diron Insley's ERT profile 1.2.0209 (client 1.2.0209-001) to his VFO profile 46.2.0192 (now 46.2.0192-002). Both are the
  same firm, level and manager, so the split stands. The old number stays registered; the filed invoice and receipt keep it.
- **Partial refunds** (`partial_refund_payment`, any admin, migration 120): a Full / Partial choice on the Refund form.
  The split shrinks in proportion, scaled from the one stamped at clearing (`scaledSplit`); the payouts keep their pay
  date. One per payment; a full refund later returns what is left. It goes through Stripe for a card or settled ACH and
  is recorded for a check, a wire or a provider row. Its own columns, so it never stops payouts as `refund_status` does.
  `flows/client-payment-request.md` *Partial refunds*.
- **Fixed during the test:** v148, a sandbox-void share leaving a payment was not marked "reassigned" (GOTCHA #66); the
  Team shares card did not reload after a partial refund (GOTCHA #67).
- **Tested** (Jake, 2026-12-14, sandbox): Change Advisor or IS from the "no advisor" stand-in to Jack Olson and back, the
  same-pair refusal and the set-by-hand refusal; Kept by IAG on TEST Company (Non-ERT); a $200 partial refund recorded on a
  $1,000 wired Implementation Fee, then the $800 rest refunded in full; a $100 partial refund through Stripe on a $500 card
  payment (the figures, both emails, no "Refunded in Stripe" bell). **LIVE:** Geoffrey Winfree (32.1.0147-050) swapped to
  Advisor Jack Olson / IS Carson Cunningham, totals unchanged.

## 2026-12-11 — Pay now sends the money at once, the statement on the next morning run

Backend v146 (`actions/payouts/pay-now.ts`, no migration), frontend `PayoutCard.jsx`.

- **Why:** IAG, Brittany 2026-12-11: releasing ten clients under one COI with Pay now sent the COI ten
  emails and ten statements. She asked for one.
- **What:** Pay now still sends every transfer at once (Jake chose this over holding the money to the morning
  too: no money code changes). It no longer sends the COI's or team's payout statement; sweep leg S sends
  one per person on the next run, for everything paid since their last. Record check, Retry and Send
  revenue share email still email at once. The Pay now confirmation and its "Paid now" message say so.
- **Tested:** in sandbox by Jake and Claude, 2026-12-11: two Pay now presses for TEST Company (Non-ERT) sent the
  transfers and no email; Send revenue share email (the same `sendCoiStatements` leg S calls) then made ONE
  statement listing both, $800. Tags `live-41-pay-now-statement`, `backend-good-2026-12-11-v146`.

## 2026-12-11 — Tax Smart paid directly, ERT its own cut (the ERT split); MDCD's ERT share 60% always

Backend v144 and v145 (`load_firms` returning the setting, GOTCHA #65), migration 118, frontend `FirmsPanel.jsx`, `lib/revenuePreview.js`, `ClientPaymentForm.jsx`,
`TaxStrategiesPanel.jsx`, `PaymentDetail.jsx`, `TeamSharesCard.jsx`.

- **Why:** IAG, 2026-12-09 (Brittany's write-up), answers 2026-12-10. IAG pays Tax Smart (Evan Marshall and
  David Brooks, both under ERT) its share directly instead of paying ERT to pass it on; ERT keeps its own
  portion. Brittany also moved Evan to Level 3 herself.
- **What:** a firm switch, `firms.ert_split` (Tax Smart on); ERT's cut per strategy, `strategies.ert_split_pct`
  — Boxhouse, Closehaul, MDCD, NBDT 20 (Tax Smart 40), LEOS and LEOS V2 0 (Tax Smart 50 of the pool, ERT only
  its processing fee, unchanged); the snapshot `client_payments.ert_split_pct` / `ert_split_amount`. A split
  payment pays the COI by transfer like Path B and shows ERT's cut as the checkable step "ERT's share paid"
  (the existing `ert_share` columns); the Net Profit Pool is the pool less both. Refunds, leg J, the COI share
  edit and the Team shares card all account for ERT's cut. The firm's **ERT Strategies** setting is changed by
  a superadmin only, and noted on its profile. `flows/coi-connect-setup.md` *Firms under ERT paid directly*.
- **MDCD:** ERT's COIs take 60% whether or not the implementation fee is waived (was 55%, 60% waived); the
  strategy's explainer reworded. Every ERT COI, not only Tax Smart.
- **Read against the write-up:** its "LEOS 10%" was ERT's processing fee, not a cut of the pool (Brittany's
  answer: Tax Smart splits the pool 50/50 with IAG) — to be said back to IAG when this is done.
- **Tested:** in sandbox by Claude and Jake, 2026-12-11 (Boxhouse split and control, the switch and its notes, Progress,
  Team shares, the refund block, the NBDT and LEOS previews, the over-share refusal); Pay now untested, Hold all payouts
  being on. Test receipts deleted.
- **Left as is:** Evan's 28 Implementation Fee shares stamped at Level 2 (30%) before the level change stay
  at 30% (18 not yet paid; a superadmin can raise each with Edit a share if IAG wants).

## 2026-11-30 — Edit a COI's share; DDP's statement reads 12.5% of the contribution

Backend v141 (the edit and the statement), v142 (Progress's retained share), v143 (the Net Profit Pool follows), migration 117,
frontend `TeamSharesCard.jsx`.

- **Why:** Brittany, 2026-11-25. The team share edit (2026-11-19) did not cover the COI, which IAG needs for one-off
  cases; Jake had read the original request as the team's shares only. And DDP's statement should say 12.5% of the
  contribution, not 83.333% of the pool (same dollars).
- **What:** `edit_coi_share` (superadmin) edits the COI's share, or the mothership's paid in its place, from the same
  **Edit a share** picker, until it is sent; $0 is Not Due at once, an amount back above $0 is owed again. The Net
  Profit Pool follows (Brittany's answer, 2026-11-30, backend v143): it becomes the pool less the new share and each
  team share is recalculated at its rate, except one set by hand; any team share already paid or reported refuses the
  edit. The COI transfer claim and Record check now match the amount they read. A mothership line
  whose rule is a percent of the contribution shows that percent and the contribution (`utils/payout-statements.ts`).
- **First built (v141), then changed (v143):** what came off a COI's share first stayed with IAG, the team's shares
  untouched, while IAG was asked; Brittany answered the same day that nothing stays with IAG — discharged from the hub's
  OWED-from-IAG list. Hand-set team shares kept, and a paid or reported team share refusing the edit, are Jake's calls.
- **Writes without a transaction:** whichever side goes DOWN is written first, so a failure midway can only leave the
  total under the pool (GOTCHA #64).
- **Also:** Innovative Group's and DDP's payout firms set by Jake in the portal; their setup emails sent by IAG 2026-11-30
  (discharged from OWED). Brittany also asked to paste their wire fraud-prevention notice into the wire instructions — it
  fits the free-text box, no change needed; still OWED from IAG with the December 1 date.
- **Tested (sandbox, v141–v143, in Jake's signed-in session):** DDP's share edited, refused over the ceiling, paid at
  the edited figure, its statement at 12.5% of contribution; a COI share to $0 (Not Due) and back to 20%, paid; the NPP
  and team shares following down and up, a hand-set share kept, the over-pool refusal, F5. Smoke PASSED on v143. The
  rest is a hub OWED line (*COI share edit UNTESTED*).

## 2026-11-25 — Inter-company transfers say implementation fee split

Backend v140 (wording only), no migration; VFO's side changed in the same chat.

- **Why:** IAG's feedback. These transfers are the Specialist's implementation fee split, all of it for VFO's members, and must not be
  read as the revenue share, which is paid separately.
- **What:** a notice on the list and on each request, both Accept texts, the bell's title and message, and the Stripe memo. The notice is
  the usual card (Jake dropped a blue edge).
- **Also:** `anon-probe.ps1` counts its own tables; its last line had said 33 since it listed 33. Jake's HTTP run of it on 2026-11-25
  passed on all 37, which settles the runs owed for every table added since 2026-11-02.
- **Tested:** the page and the accept, by Jake in sandbox on the dev site. The bell and the memo are only seen once this is live.

## 2026-11-25 — VFOS IAG Inter-Company Transfer: VFO Services' requests, accepted or denied here

Backend v134, v135 (wording only) and v139 (the memo), migration 116; built with VFO's side in the same chat, the one place the two portals touch.

- **Why:** Jake builds both portals. VFO Services was billing IAG by payment link; now the request arrives here, and accepting it
  moves the money from IAG's Stripe balance to VFO Services.
- **What:** a signed connection (`utils/intercompany.ts`, twin in VFO's backend), the `intercompany_requests` table, a superadmin page
  under Accounting (requests, history, one request with Accept and transfer / Deny), the emailed link carried through sign-in, a bell
  to the two people who answer, sweep leg X, and a bell when a transfer is reversed in Stripe. `flows/intercompany-transfers.md`.
- **Money:** claim, then ask VFO the request is still open for that amount, then one transfer under a per-attempt key; an attempt
  that never answered is looked up by its `transfer_group`, never re-sent blind. VFO proves the money on its own Stripe before it
  pays anyone.
- **Setup:** VFO Services was linked to IAG's Stripe by OAuth (`read_write`, the only scope a platform gets; Jake chose it knowing
  the access). In sandbox a test account stands in for it.
- **Jake's calls:** recipient, total, deals and details shown, never VFO's split; a reason to deny; no request numbers on screen.
- **Memos (same day, a second pass):** IAG's Stripe transfer reads `IAG VFOS inter-company transfer - For <names>`; VFO's
  arriving payment starts the same way.
- **Rule changed:** the starter's "never reference VFO's Stripe" now names this one exception.

## 2026-11-24 — IAG's seven asks: MDCD, payment dates, ACH off, motherships paid, LEOS with an Implementation Fee

Seven asks from IAG on 2026-11-23, built and Jake-tested in sandbox in four phases (backend v127 to v131, migrations
112 to 115).

### LEOS and an Implementation Fee on one request

- **Why:** IAG, 2026-11-23: the ability to send the LEOS fee and the Implementation Fee in the same payment request.
  They cannot be one row: ERT's LEOS share is settled outside the portal while its COIs are paid on an Implementation
  Fee, Tax Hive and DDP earn nothing on one, and Innovative Group is paid on it and not on LEOS.
- **What:** two `client_payments` rows, one charge (migration 115: `parent_payment_id`, the `mirror_payment_addon`
  trigger). One link, Stripe charge, invoice and receipt naming both fees; two splits, payouts and team shares. Raised
  and edited on the LEOS forms; void, refund, check, wire and the client emails are on the LEOS payment and cover both.
  `utils/payment-addon.ts`, `shared/AddonFeeFields.jsx`.
- **Found while testing:** client bells named LEOS alone ($10,000.00 for an $11,250.00 payment), fixed in v131
  (`CLIENT_RULES` in `utils/notify.ts`); **Run revenue share** was offered on a refunded payment, refused by the server,
  now not drawn; the refund box names both fees. Reviewed and closed before shipping: two people pressing Refund at once
  could have released each other's claim on the add-on.

### Innovative Group and DDP paid directly

- **Why:** IAG, 2026-11-23: Innovative Group "will receive 40% for all COIs. There is no split between IG and the COI…
  MDCD strategy and implementation fees"; "DDP is only doing the MDCD strategy. IAG receives 15% of client
  contributions, and DDP will receive 12.5% of that 15%… DDP will NOT receive anything for Implementation Fees". No
  mothership had ever been paid by the portal: ERT's share settles outside it, and the rest are same-name COIs.
- **What:** `mothership_shares` on the two strategies and a snapshot on the payment (migration 114), `mothershipShare`
  in the waterfall and the preview, the share transferred to a firm set on the mothership per Stripe mode
  (`utils/mothership-payee.ts`, `save_mothership_payout`, 96 table entries, the Mothership screen's **Paid Directly** and
  **Payout Firm** cards), one statement per mothership, and the mothership named on Progress, the Payout card,
  Payouts, the receipt, the alarms and the strategy cards. `flows/coi-connect-setup.md` *Motherships paid directly*.
- **v129:** the refund line, the statement heading ("Share" when no line has a level), the reversed-payout and
  funds-cleared bells and the Team Shares line no longer say "the COI's" on a mothership's payment.

### ACH off on a date: card and wire on every client strategy

- **Why:** IAG, 2026-11-23: "Starting December 1, we are thinking of turning off ACH payments and only sending a Stripe
  payment link for credit card payments, along with wiring instructions." Jake: every strategy takes a card, the fee
  always added.
- **What:** `payment_options` (migration 113, deny-all, one row) and `utils/payment-options.ts`, the one answer the pay
  page, the checkout and the emails read; Automation & Config → Payment Methods (`load_payment_options` /
  `save_payment_options`, superadmins; 95 table entries); a sandbox switch to test before the day; wire instructions
  on the pay page only, with the client number as the reference; a bell to the superadmins on every change. Nothing
  changes until a date is saved. Bank transfers already started still clear.

### DCD is MDCD, and Accounting → Payments by payment date

- **Why:** IAG, 2026-11-23: "Can we please update the DCD strategy to MDCD?" and "add a filter under Accounting →
  Payments to sort by the date a payment was made."
- **What (MDCD):** migration 112, data only: `strategies.name` and the explainer (the key stays `DCD`); the fee-line
  labels of the 24 live Implementation Fees with no invoice yet (11 unpaid, 13 clearing) moved to "MDCD Implementation
  Fee", because labels are snapshots and an edit comparing them would read a rename as a changed fee; the 26 invoices
  already issued and 3 voided requests keep "DCD". Also the Implementation Fee explainer, stale since migrations 86
  and 88 (it said ERT was excluded; the list is Tax Hive and DDP).
- **What (dates):** a sort and a date-range filter on the payment date (`AccountingPaymentsPanel.jsx`,
  `DateRangeFilterButton` in `ListFilterKit.jsx`, `paidAt` in `PaymentsGrid.jsx`), and a provider row's Date column now
  reads the day the money was received. The payments grid (`PaymentsGrid`) now FITS its panel: text columns wrap, pills
  wrap on the client's narrower Payments tab (Jake: the Payout column sat behind a scrollbar at the foot of the list).
- **Test data:** deleted at the end (Jake): the test payments by Delete sandbox test, and by SQL nine "Payment methods
  changed" bells and five notes on the test client; the sandbox payout firm taken off motherships 2 and 47.
- **Discharged from OWED:** how Innovative Group and DDP are paid (asked 2026-11-17).
- **Asked and answered, no change:** fabot@wealthig.com on Accounting → Payouts is the login that pressed Hold all; no
  client or COI sees it.

## 2026-11-19 — Edit a team share for a one-off case, and Client Liaisons

- **Why (share edit):** IAG, 2026-11-19: "We need a way to edit rev share for one-off cases. For example, if a client
  works with one of our advisors but not an implementation specialist, we'd need to zero out the IS rev share." Every
  payment REQUIRES an Advisor and an IS, and the shares were written once at clearing and never changed. Jake: every
  team member's share should be editable however they want; the COI's share stays at its level.
- **What (share edit):** `edit_team_share` (SUPERADMIN, `superadminOnly` + its own 403; `actions/team/edit-share.ts`):
  one share, a new `rate_pct` (of its base) OR `amount`, a required `reason`. Any role except `staff_coi`; only while
  `owed` / `held` / `failed` (or void by an earlier edit or as a sandbox payment's); a refunded payment 409s; the team
  (staff COI aside) may not exceed the Net Profit Pool. $0 voids the share (`void_reason` "edited", shown "Edited to
  $0"), a later edit above $0 owes it again (write-then-check against a refund). The figure as cleared is kept on the
  first edit (`original_rate_pct` / `original_amount`), the latest edit's `edited_at` / `_by` / `edit_reason` on the row.
  The update is conditional on the status AND amount read; the Stripe team-share claim (`team-transfers.ts`) now also
  matches the amount it read, so an edit landing mid-run is paid at the edited figure by the next run. The payroll
  report already reads its lines after its claim. Migration 109: the five columns, `amount >= 0`. The Team shares card
  (`TeamSharesCard.jsx`) gains **Edit a share** (pick the share, percent or dollar amount with a preview, reason) and
  an "Edited by … (was …): reason" line under each edited share.
- **Why (liaisons):** IAG, 2026-11-19: "Liaisons aren't COIs, but they work directly with a COI to coordinate between
  clients and IAG. Clients assigned to a liaison should be connected to that liaison's COI so rev share is paid out
  correctly." Jake: a liaison may work with several COIs (two COIs at one firm may share one); a profile with a
  client list, and copied on the client's emails IN ADDITION to the Advisor (option a). No liaisons existed yet.
- **What (liaisons):** migration 110 — `liaisons` and `liaison_cois` (deny-all RLS in the same migration),
  `clients.liaison_id` (FK SET NULL), `profile_notes` kind `liaison`. `load_liaisons` / `save_liaison` (any admin,
  `actions/liaisons/`; the COI list REPLACES the liaison's, and a COI dropped takes the liaison off that COI's clients);
  `add_client` / `update_client` take `liaison_id`, which must be a liaison who works with the client's COI
  (`utils/liaisons.ts` `resolveClientLiaison`; an inactive one only if already the client's). The `LIAISON` recipient
  token (`utils/email-recipients.ts`, the template editor's list) resolves the payment's client's ACTIVE liaison;
  migration 111 puts it after `IS` on the ten CLIENT_PAYMENT templates' Cc (Jake approved). Screens: COI ▾ →
  **Liaison** (Liaison Search / Add Liaison, `LiaisonsPanel.jsx`): a profile (Contact Details, COIs, Notes), a
  **Clients** tab laid out as a COI's (Jake: "why doesnt the liaison have a client sub tab like cois?") with "+ Add
  Client" under one of its COIs, Edit Profile with a **Status** dropdown (Jake: a dropdown, not a tick); a COI's Profile
  gets a **Liaisons** card; a client's Relationship card shows the Liaison SECOND, under the COI (Jake), and Edit
  Profile a Liaison picker listing only the client's COI's liaisons (`shared/LiaisonPicker.jsx`). Back links return
  to where the visit began (`liaison` / `liaison_client` return markers; three new `wigLiaison*` keys, #21).
- **Also:** the Team screen's Edit Profile → Pay & Status shows **Status** as a dropdown in place of the Active tick
  (Jake: match the others). The smoke gate gains `load_liaisons` (21 loaders); the anon probe lists 35 tables.
- **Tested (Jake, sandbox):** the share edit (a reason required, IS to 0%, IS Team Lead to $0, IS back to $100 with
  the original kept, the over-pool refusal, F5); every liaison step (add with and without a COI, add a client from the
  liaison, the links and back links both ways, an existing client given the liaison, the picker filtered by COI, the
  Cc on a request draft, a COI removed taking the liaison off its clients, deactivating, F5). Test Liaison and the
  test client 1.2.0180-005 were deleted by SQL at Jake's yes.
- **Shipped:** backend v125 (share edit) and v126 (liaisons), 2026-11-19; migrations 109–111.

## 2026-11-17 — One payout statement per COI, the firm copied

- **Why:** IAG, 2026-11-17, after firms went live: "we would like COIs to still receive statements for their clients
  when payments are made." v120 had moved to one combined statement per firm, to the billing email only.
- **What:** `sendCoiStatements` groups per COI again (per mode): only that COI's clients, To the COI's Primary Email,
  the firm's billing email in Cc (`sendOne` `copyTo`, skipped when already a recipient), or to whichever exists; "Dear"
  the COI's first name; the PDF names "person, firm". A firm of three COIs gets three statements; the transfers are
  unchanged (one per payment, Stripe batching the bank deposits). No migration, no template wording change.
- **Also:** mothership 105 "SDP, LLC" deleted at Jake's yes (created by mistake, no COIs; Scott Phillips is under ERT).
- **Shipped:** backend v124, 2026-11-17.

## 2026-11-17 — COI firms: the firm holds the payout account and the billing email

- **Why:** IAG, 2026-11-17: several COIs work for one firm (First Purpose Tax has Taylor Olsen and more to add), and
  rev share for all of them should be paid to the firm; the Stripe setup email should go to the firm (a billing
  contact or the owner), so COIs added under it are set up already and no individual enters personal bank details.
  The firm link had been typed text (`members.company`), easy to misspell. Billing contacts: rev share statements and
  the setup link go to a billing email, everything else to the COI's main address. Jake chose "option 1": every COI
  belongs to a firm (a solo COI is a firm of one), and the firm holds the Stripe account and the billing email.
- **What:** the `firms` table (migration 105, deny-all; name unique case-insensitive, `billing_email`, `sandbox`, the
  Connect account and stamps) and `members.firm_id` (NOT NULL, migration 106). Four actions (`load_firms`, `save_firm`,
  `firm_connect_request`, `firm_connect_status`); the COI Connect actions delegate to the firm; an old `coi` setup link
  opens the firm's account. Revenue share pays the firm's account; payout statements are one per firm per run to the
  billing email (a COI line when the firm has several); leg F chases firms at the billing email. COI menu: a **Firm**
  group (Firm Search, Add Firm, the firm profile with its COIs, Stripe card and notes); Add COI and Edit Profile pick
  a firm ("+ New firm" asks for name and billing email); "Work Email" is now **Primary Email**; `company` mirrors the
  firm name. The backfill made one firm per company name (90; Tax Smart the only one with two COIs), moving the five
  accounts and three sent stamps to their one-COI firms; 106 caught up six COIs added on v119 in between.
- **Tested (Jake, sandbox, v120):** smoke passed; Firm Search and Add Firm (both required fields, the duplicate name
  refused), Add COI under an existing firm and with "+ New firm" (the same address in both fields), moving a COI
  between firms (sandbox firms only), Send Setup Email to the billing email only ("Dear Test Firm A", link opens
  sandbox Stripe), both COIs reading the one firm account, the billing email not clearable, a rename re-mirrored, F5
  staying on the firm. The test COIs and firms deleted after.
- **Open:** the setup email's SSN wording is aimed at a person, not a business firm; no delete-firm action; 22
  imported firms have no billing email yet. Asked of IAG: how DDP and IG are paid, and one person as a COI under two
  motherships: IAG agreed (v121) the same primary email is allowed under DIFFERENT motherships, refused within one.
- **COI numbers never repeat (v122, migration 107):** a deleted COI's number used to go to the next COI (one past the
  highest in use; 0199 was issued twice in testing). `coi_numbers` registers every sequence ever issued and is never
  deleted from; Add COI inserts there first (a 23505 tries the next), which also stops two adds at once taking one number.
- **Client numbers never repeat (v123, migration 108):** the same for a COI's clients: `client_numbers` registers every
  client number ever issued (814 backfilled), so a deleted client's number, printed on its invoices and receipts, never returns.
- **Docs:** GOTCHA #58 (a backfill applied before its backend ships misses rows the old backend writes in between);
  hub OWED gains Firms UNTESTED and the DDP / Innovative Group question; REAL DATA re-counted.
- **Shipped:** backend v120 + migrations 105-106, then v121 (the email rule), then migration 107 + v122 (COI numbers never repeat), then migration 108 + v123 (client numbers never repeat), 2026-11-17; the frontend deployed 2026-11-17.

## 2026-11-11 — A fee discount comes off the standard fee

- **Why:** Brittany, 2026-11-05: a $5,000 fee with a $3,000 discount still charged $5,000. The discount had been
  record only since 2026-09-22 (Jake: the fee box is always what is charged), but the form gave no hint, and the email
  said "A fee discount of $3,000.00 was applied" over a $5,000 charge.
- **What:** Jake's rule kept by storing the charge: staff type the **Standard fee** and the discount, the form shows
  "Client is charged: $X", and the server (`utils/charged-fee.ts` `resolveChargedFee`, body `standard_fee`) stores
  standard less discount as `total_fee`, refusing a discount of the whole fee or more. Edit payment request opens on the
  standard fee. An Implementation Fee's lines are the standard amounts; Stripe Checkout then charges one line "after a $X
  discount" (no negative lines). The /pay page lists the standard fee or lines, then "Discount -$X". Details reads
  Standard fee / Fee discount / Total fee charged. `[DISCOUNT_NOTE]` now reads "This includes a discount of $X off the
  standard fee of $Y (reason)." The four client-paid strategies only (Implementation Fee, LEOS, LEOS V2, NBDT); provider
  receipts keep the discount as a note. No payment had a discount (0 of 32), so nothing stored changes meaning; no migration.
- **Tested (Jake, sandbox, v119):** $5,000 less $3,000 (card checkout $2,060.04), two lines $3,000 + $2,000 less $1,000
  (ACH $4,000), the edit to $1,500 off (closed the open checkout, re-drafted), a discount of the whole fee refused.
- **Shipped:** backend v119, then the frontend, 2026-11-11.

## 2026-11-11 — Void an unpaid request, and one Stripe customer per client

- **Why:** Beth, 2026-11-05/06: "We need a way to void an invoice after it was submitted"; unpaid portal requests
  cannot be found in Stripe (a request is not a Stripe invoice: Stripe holds only a customer, and a Checkout page
  once the client presses Pay); and every request made a NEW Stripe customer, so a client billed year after year
  became several records Stripe cannot merge.
- **What:** **Void request** (`void_payment_request`, any admin, reason required) on an unpaid or failed request:
  Stripe guards as on a check, then `voided_at`; the pay link says "Payment request cancelled", reminders, follow-ups
  and stuck items stop, Progress greys with a "Request voided" line, the pill reads Void; a Stripe payment on one rings
  "Client paid a cancelled request" and is never booked. An optional cancellation email (`client_payment_void`), never
  to a client invoiced outside the portal; Send void email retries it. **One Stripe customer per client** per mode
  (`clients.stripe_customer_id_live` / `_sandbox`), refreshed and reused by every request; migration 102 pointed
  the 28 live clients at their latest customer. Customer session lookups go to 100 and stay filtered by payment.
  **Open in Stripe** on each payment's Details. Migrations 102 (columns, backfill) and 103 (the template).
- **The payment page, regrouped (Jake, 2026-11-11: "each thing gets a box ... make consistent and natural"):** one
  **Actions** card (`PaymentActions.jsx`) replaces the Edit, Paid by check or wire, Void, Refund and Delete sandbox
  test cards and the email buttons under Details, in labelled rows: Request (Edit, Void, Refund; greyed with the
  reason on hover until usable), Paid by check or wire, Emails and links, Revenue share, Sandbox test. A form opens
  in the card in place of the rows; what already happened is said above them. Order: Progress,
  Actions, Payout (Team shares inside it, superadmins), Details, Notifications. One button look
  (`shared/actionStyles.js`): every button white with a border; blue filled only for a form's Save / Record /
  Confirm; red filled only for void, refund and delete. The old card files now export the forms.
- **Client Overview** (Jake: "squishes off right side"): client and COI names wrap (capped), Strategy gets a 200px floor
  instead of a 190px cap, padding 14px, the Owner chip under Next action (seven columns).
- **Incident:** the first regroup deploy dropped an import (`REV_UNSETTLED`) and every payment page crashed until the fix
  went out minutes later; `scripts/undef-check.config.mjs` + GOTCHA #57 are the check that build does not do.
- **Discharged:** PARKED "a way to CANCEL an unpaid payment request" (chat 24) — this is it. **Migration 104:** the void
  email's Cc matched to the request's (Advisor, IS, COI, issupport@) after Test 1.
- **Tested (Jake, sandbox, v118):** void with the email, void without it then Send void email, the cancelled pay page,
  three requests on one Stripe customer through checkout. Untested lines moved to the hub's OWED.
- **Shipped:** v118 (backend) and the frontend, 2026-11-11.

## 2026-11-03 — A client's wire transfer is recorded in the portal, and a client invoiced outside it is never emailed

- **Why:** Brittany, 2026-11-02/03: invoices sent outside the portal are being paid by wire, and portal clients ask to
  wire; can the portal record them "without creating a duplicate invoice in our books" (QuickBooks is connected to
  Stripe), and does it mark the invoice paid in Stripe? The portal never creates Stripe invoices, so there is nothing
  to mark; it had no wire option.
- **What:** **Wire received** on the payment's check card (now "Paid by check or wire"), `record_client_wire`, any
  admin. One stage: Stripe guards as on a check, then "succeeded" on the day with `payment_method_type` "wire"; the
  invoice, receipt and payouts follow as on any cleared payment, with no confirmation email and nothing written to
  Stripe. A later Stripe payment on the row is "Client also paid online"; a refund is record-only. Invoice and
  receipt say "Wire Transfer"; Progress "Client paid by wire". Migration 100 (`client_wire_reference`,
  `client_wire_recorded_by`).
- **Invoiced outside the portal (Jake: "eventually these will be in send mode"):** a checkbox on the request form
  raises the payment with `invoiced_outside` (migration 101): no Stripe customer, pay link or request email, so no
  reminders or overdue bells; no check confirmation, returned-check or refund email; resend refused; once paid the
  invoice and receipt are filed to the vault, never emailed.
- **Shipped:** backend v115 (the wire), v116 (invoiced outside) and v117 (a log line), migrations 100–101, advisor
  green; frontend deployed. Jake-tested in sandbox on TEST VFO Client: a $500 Implementation Fee request paid by wire
  (ref test123; invoice and receipt drafted and filed, $200 Paid Outside, held by Hold all) and a $750 one invoiced
  outside the portal (no Stripe customer, link or email; wire ref test456; documents filed, not emailed; $300 Paid
  Outside). The untested paths are on the hub's UNTESTED line.

## 2026-11-02 — VFO Services' COI share is paid to VFO, outside the portal

- **Why:** Brittany, 2026-11-02: invoices for VFO Services clients (Implementation Fees, LEOS) showed "IAG keeps the COI
  portion". On every strategy but VFO Services, IAG pays VFO the COI portion and VFO passes it on to the COI. VFO bills
  IAG for it from VFO's own portal, so the portal only RECORDS it (Jake: "like a checkbox"). A second email: the
  Implementation Fee's COI portion is still being decided with Tracy, Anton and Paul — "IAG keeps" goes either way.
- **What:** payout method `outside` = **Paid outside the portal**. At clearing the share is stamped at the COI's level
  and `rev_paid` becomes `Paid Outside` (no transfer, email or Connect chase, no `scheduled` event); Progress shows
  "COI share paid outside the portal", which ANY admin ticks (`update_payment_step` step `outside_share`, refused on
  any other row); the team step completes once ticked. Pill "To pay outside" / "Paid outside". A tick blocks a
  refund, an unticked one warns; retry refuses it; leg J bells weekly while unticked a week after clearing; the COI's
  revenue share to date counts it once ticked; receipt summaries count it. The invoice preview reads "— paid outside
  the portal". Migration 97 (`outside` in the CHECK, `outside_share_done` / `_done_at`), migration 98 (VFO Services
  46.3.0182 and the sandbox 46.3.0186 to `outside`). Wealth Innovation Group stays Kept by IAG; the VFO Services
  strategy stays 0%. The strategy card's "kept by IAG" line for client-limited strategies (stale since migration 91)
  now says the share follows the COI's payout method.
- **Wording (Jake):** the portal says "check" / "checked" off, never "tick" / "ticked", on every screen, error, bell
  and the Timing row (migration 99); code identifiers and comments keep their names. The Payout card stops asking
  for the check once it is done.
- **Shipped:** backend v113 (the method) and v114 (the wording), migrations 97–99, advisor green. Jake-tested in
  sandbox on TEST VFO Services: the preview line, an Implementation Fee paid by card (Progress check, uncheck and
  re-check, pill, Payout card, refund warning), a Cost Segregation receipt (40% to pay outside) and a VFO Services
  receipt (Not Due); the test payments then deleted. **Discharged** the hub's OWED "pay VFO or onboard every VFO COI?"
  (pay VFO). **Still owed from IAG:** who gets an Implementation Fee's COI portion, and whether 40% is VFO's cut.

## 2026-11-02 — Hold all payouts, and one COI's payouts

- **Why:** Brittany, 2026-10-30, as the first real invoices went out: "put ALL payments on hold for right now", and
  hold "any individual COI's payments" (no W9 yet) until released. Branch `claude/payout-holds` in both repos.
- **What:** `set_all_payouts_hold` (superadmin; the top card on Accounting → Payouts) and `set_coi_payout_hold` (any
  admin; a Payout hold card and a "Payouts on hold" chip on the COI's profile), 85 actions. Both put the existing
  per-payment hold on every cleared payment with money still to go out, and a payment that clears while one is on is
  born held in its waterfall stamp (`utils/payout-holds.ts`). `payout_hold_scope` (`all`|`coi`) marks those holds, so
  a release lifts only its own and hands a payment the other wide hold covers to it; an admin's, Stripe's or a failed
  refund's hold takes a wide one over. A COI hold covers the WHOLE payment (Jake). Migration 96: `payout_controls`
  (deny-all), the COI hold columns, the scope column; the anon probe lists 30 tables.

## 2026-10-30 — The portal's mailbox moves to admin@wealthig.com

- **Why:** IAG wanted the portal to send from admin@wealthig.com (Brittany, 2026-10-26; Jake chose sender + login in chat 24).
  Jake, 2026-10-30: the MAILBOX only — the login and the superadmin floor stay on fabot@wealthig.com.
- **What:** no code, no migration. Signed in to admin@ (Beth's 2FA), Jake set Gmail's Send-as name to "Innovation
  Advisory Group", minted a refresh token in the OAuth Playground with the SAME "IAG Portal Gmail" client (scope
  `gmail.compose`) and replaced `GMAIL_REFRESH_TOKEN` in Supabase — which bumped `iag-admin-api` to v109 on v108's code
  (#3). Every draft and send now comes from admin@; fabot@'s old drafts stay where they are (#55).
- **Wording (backend v110, migration 95, frontend):** the "Email not sent" bell (`utils/send-email.ts`), the
  `email_send_failed` rule's description and the Email Templates help line now send people to admin@'s Drafts; the
  `gmail-draft.ts` comment names both mailboxes. **Discharged:** the hub OWED "Beth's 2FA code to move the mailbox AND
  the floor" — the mailbox is done, and the login move is parked by Jake's choice.

## 2026-10-27 — Chat 25: Implementation Fee lines, LEOS V2, letters paid outside the portal, client checks

- **Why:** IAG's thread to Jake (Brittany, 2026-10-26/27): VFO Services keeps no COI share; Olivia bills several
  strategies' implementation fees on one invoice (both IAG fees; MDCD is the portal's DCD); a second LEOS
  without the 1.5% administration fee ("Internal Copy - Understanding Revenue Share for the LEOS V2 Strategy");
  the LEOS law firm takes payment through its own online system; a description on each fee line; and two
  clients who pay implementation fees by check. Jake added: money fields with commas. Branch
  `claude/iag-chat-25` in BOTH repos. Backend **v103–v108**, migrations **91–94**, **83 actions**, 29 tables,
  advisor green after each migration, Jake's smoke gate passed on every deploy (v103–v108).
- **VFO Services, no COI share (migration 91, data only):** the `VFO_SERVICES` ladder back to 0% at every level
  and its explainer, so the COI is `Not Due` and the team is paid off the whole amount. The VFO Services COIs
  (46.3.0182, test 46.3.0186) stay Level 3 Kept by IAG — that only drives their clients' OTHER strategies, and
  IAG's answer is still owed (below).
- **Several strategies on one Implementation Fee invoice (v103, migration 92):** `client_payments.fee_lines`
  (jsonb, CHECK 1–10). The request form and Edit payment request ask the fee as lines (`FeeLinesField`: a
  strategy and an amount each, "+ Add a line", a Total); one line on "None" is the plain fee. `utils/fee-lines.ts`
  validates (`client_fee_pool` only, each strategy once, never the Implementation Fee itself), snapshots each
  label `<strategy> Implementation Fee` and makes `total_fee` their sum in cents. The lines show on `/pay`, as one
  Stripe line item each (a card's fee its own item), on the invoice and receipt and on the payment's Details; v104
  lists them under the strategy in the grids (`feeLineNames`, current names). Brittany 2026-10-27: every line is
  shared like the Implementation Fee, DCD's included — today's behaviour, nothing to build. Tested by Jake.
- **Opinion letter paid outside the portal (v105):** LEOS's **Legal firm** select (`shared/LegalFirmField.jsx`)
  now DEFAULTS to "Paid outside the portal" (`legal_fee_outside`): no firm stored, no transfer, the letter still
  comes off the top, and Progress offers "Legal opinion letter paid" as a hand tick (the existing no-payee path;
  `update_payment_step` already refused a tick only when a payee is set). Edit payment request switches either
  way with a profile note; Details reads "Paid outside the portal"; NBDT's attorney fee always names its firm. No
  migration. Tested end to end on a sandbox LEOS.
- **Money fields with commas (frontend only):** `shared/MoneyInput.jsx` `BareMoneyInput` shows 100000 as 100,000
  while typing (display only — `onChange` hands back plain digits, so no payload or `Number()` changed), keeping
  the caret after the same digit; used by every dollar field, the compact strategy inputs and the strategy
  editor's dollar settings. Tested.
- **LEOS V2 (v106, migration 93):** `LEOS_V2` "LEOS V2", `fee_waterfall` with `admin_fee_pct` 0, everything else
  LEOS's (letter $7,500 waivable / outside, ERT 10% / 5%, Path A 50/50, Path B by level, ACH only). A request on a
  0% strategy resolves NO GFX payee and writes `admin_fee_amount` 0 up front, so Progress leaves the admin-fee
  step OFF (absent, the step machine's rule) and `update_payment_step` refuses an admin-fee tick; the preview drops
  the admin line and the strategy card says there is none. The PDF's "After the administrative fee…" is a V1
  leftover. Backend deployed BEFORE the migration (else a $0 GFX transfer). Tested: $20,000 / $100,000 offset →
  pool $11,875, COI $4,750, net $7,125, nothing to GFX.
- **Fee-line descriptions (v107):** an optional description (≤80 characters) under any line that names a strategy,
  added to the snapshotted label ("LEOS Implementation Fee - 2026 tax year") so `/pay`, Stripe, the documents and
  the notes show it; the grids show "LEOS - 2026 tax year". A changed description is a changed line (the client
  is re-sent the request). Tested.
- **Client check payments (v108, migration 94):** `record_client_check` (any admin) and the **Paid by check** card
  (`ClientCheckCard.jsx`) book a client's paper check in the two stages an ACH runs: **received** (Stripe asked
  first, open Checkout pages closed, `processing` by `check` with `client_check_number` / `client_check_recorded_by`,
  the old PaymentIntent cleared; reminders stop, the link closes, template `client_payment_confirmation_check`),
  then **cleared** (`succeeded` on that day → the usual bell, invoice and receipt "Check #…", revenue share and
  payout from the cleared date) or **returned** (`failPayment` with no PaymentIntent → `failed`, link open again,
  `client_payment_failed_check`). The writes live in `book-client-payment.ts` (still the ONLY writer of
  `payment_status`); a Stripe success, completed checkout or failure on a check row is never booked — it rings
  "Client also paid online" (#52). A cleared check refunds record-only; the pill reads "Check clearing"; the stuck
  alarm words a slow check. The money lands in IAG's bank, so its payouts draw on the Stripe balance. Tested:
  received → cleared and received → returned.
- **Discharged:** Brittany's question (2) of 2026-10-27 (every fee line shared, DCD included). **Created:** the
  chat 25 untested list and the check payments' balance top-up in the hub OWED; "reminders before a mailed check
  arrives" in PARKED.

## 2026-10-26 — Chat 24: edit an unpaid request; one payout statement per person; VFO Services test COI

- **Why:** IAG's two threads to Jake (Brittany, 2026-10-22/23/26): edit a LEOS / Implementation Fee request
  after it is sent; one email + PDF per payout instead of one per client; VFO Services could not be tested;
  several strategies' implementation fees on one invoice; and a new portal mailbox, admin@wealthig.com.
  Branch `claude/iag-portal-session-setup-21ac68` (backend) / `-6a94ef` (frontend). Backend **v98–v102**,
  migrations 89–90, **82 actions**, 29 tables, advisor green, HTTP anon probe 29/29, smoke passed on every deploy.
- **VFO Services test COI (migration 89, data only):** sandbox "TEST VFO Services" 46.3.0186 (mothership 46,
  Level 3, Kept by IAG, by SQL because add_coi offers only stripe / check) + "Test VFO Client" 46.3.0186-001
  (Advisor Brittany, IS Carson). `rules.client_motherships` [46] stays — a test COI under 46 rather than a
  loosened rule. Tested: 40% kept.
- **Edit payment request (v98):** `edit_payment_request` (any admin) corrects an UNPAID (null / `failed`),
  unrefunded client request's fee, LEOS offset and letter waiver, legal firm and discount. Order: reconcile with
  Stripe (booked = 409) → expire the customer's OPEN Checkout sessions → pool guard + ONE conditional update →
  expire again + reconcile (a booking now = a `warning`) → a signed note on the CLIENT's profile → the request
  re-drafted ONLY when the fee or discount changed (Jake: no checkbox; the offset, letter and firm never reach the
  client). "Nothing changed." is a 400. Frontend `EditRequestCard.jsx` under Progress. Tested: fee, discount,
  offset, waiver, an open Stripe page closed, a failed payment edited (state simulated by SQL), card gone once paid.
- **Payout statements (v99, migration 90):** `runRevenueShare` and `runTeamShareTransfers` no longer draft a
  per-payment email; `utils/payout-statements.ts` sends ONE email + ONE PDF per COI / Stripe team member per run,
  grouped by person and mode — sweep leg **S** (nineteen legs), and at once after Pay now, Record check and Send
  revenue share email. `payout_statements` (deny-all) is also the CLAIM (`client_payments.rev_statement_id`,
  `payment_team_shares.statement_id`): a failed render / draft releases it, a dead run's is released after 15
  min. Templates `coi_payout_statement` / `team_payout_statement` (Draft); `coi_revenue_share` / `team_share_paid`
  OFF. Legs A and P no longer re-offer a paid-not-emailed share. v100: the PDF's one-line cells, short dates,
  oldest-first order. v101: Delete sandbox test removes a sandbox statement left empty. v102 (Jake: "I don't see
  any warning"): a statement that cannot go rings **"Payout statement not sent - <person>"** on `email_send_failed`
  (`bellEmailProblem`, deduped while unread, marked read when one later goes) and the Payout card says it in
  orange. Tested: Pay now (1 client), sweep grouping (2 clients), Record check (check note), a broken address
  failing → bell → retry → bell cleared, a dead claim released by the sweep. NOT testable: the team statement.
- **Test setup:** both Stripe test COIs share the Law Firm (Sandbox) payee's Connect account (SQL; Jake). The
  sweep was fired on demand twice through the cron job's own command, each after a dry run.
- **Discharged:** VFO Services' 16 clients DO have Advisor / IS (OWED line removed); the HTTP anon probe (now 29
  tables, `payout_statements` added to the script) PASSED; Test Client 1.2.0180-001's email is `jlatham@elitert.com`.
- **Gotcha #51:** a deploy answering HTTP 502 deployed nothing (v97 stayed); check the version, re-run.
- **Not done (next chat):** admin@wealthig.com as sender + login (waits on Beth's 2FA); several strategies on one
  invoice (waits on Brittany: are both lines IAG implementation fees, and what is MDCD?); a way to CANCEL an unpaid
  request (noticed, not asked for).

## 2026-10-13 — Chat 23 (part 3): COI payout method "Kept by IAG"; VFO Services 40% kept; DDP excluded; Delete sandbox test

- **Why:** IAG (Brittany, 2026-10-12) answered: DDP and its COIs get nothing on Implementation Fees (like Tax
  Hive); VFO Services keeps "the 40% as a Level 3 COI ... we will simply keep that amount as a company" and pays
  the team its normal rates — Wealth Innovation Group being IAG's old name. And Jake: testers need to wipe their
  own sandbox tests. Branch `claude/coi-kept-by-iag` (both repos). Backend **v95–v97**, migration 88, **81
  actions**, 28 tables, advisor green, smoke passed on v97.
- **Kept by IAG (v95):** `members.payout_method` `iag`. `runRevenueShare` step (e2a), before the payout gate,
  writes `rev_paid` "Kept by IAG" (+ `rev_completed_at`) from null / Held / Failed — no transfer, email or Connect
  chase; the team shares come off the Net Profit Pool after it. Retry refuses it, it is refundable, receipts
  count it as not due, Progress shows "COI share kept by IAG" with no email step. Frontend: the Payout Method
  select and profile text (wording fixed after Jake: VFO Services is NOT IAG's company — the share is kept, the
  COI is not IAG), the "Kept by IAG" Payout pill, the Payout card line, previews "— kept by IAG".
- **v96:** the clearing run left a Kept by IAG share out of its `scheduled` payout event (a stray "Scheduled to
  pay…" history line on a payment that pays nothing out).
- **Migration 88** `20261012120000_coi_kept_by_iag`: `members_payout_method_check` widened; Wealth Innovation
  Group 45.2.0181 and VFO Services 46.3.0182 (Level 0 → 3) set to `iag`; the VFO Services strategy back on the
  normal ladder, nobody excluded (supersedes migration 87's all-zero ladder); DDP mothership 47, excluded on
  `IMPL_FEE` with Tax Hive.
- **Delete sandbox test (v97):** `delete_sandbox_test`, any admin, sandbox only (a provider row takes its whole
  receipt, refused if a line is live), vault PDFs first, then bells, payments (cascades), receipt — the ONE
  delete from the client vault (Jake). `SandboxDeleteCard.jsx` at the bottom of the payment detail; a deleted
  receipt's detail sends itself back to Tax Strategies.
- **Tested (Jake, sandbox):** TEST VFO 46.3.0185 (Level 3, Kept by IAG) — a $1,000 VFO Services receipt: $400
  kept, team $88.50 off $600, IAG $511.50 more, Payout "Kept by IAG", no history line after v96; WIG profile;
  DDP + Tax Hive chips; the delete on a Film Deduction receipt and an unpaid Implementation Fee request (0 rows,
  0 vault files after). All test data deleted.
- **Hub:** DERIVE #1 v97, #4 81 actions; OWED from IAG — DDP and the VFO split discharged; WIG's own clients'
  40% kept (to confirm) added.

## 2026-10-12 — Chat 23 (part 2): VFO Services strategy (team only); sandbox team totals show live figures

- **Why:** IAG (Brittany, 2026-10-12): money VFO Services pays IAG after its own client pays it covers several
  clients and goes to the internal team only — no COI to pay. Branch `claude/vfo-services-strategy` (both
  repos). Backend **v94**, migration 87, 80 actions (unchanged), 28 tables, advisor green, smoke passed on v94.
- **Strategy:** migration 87 `20261012100000_vfo_services_strategy` seeds `VFO_SERVICES` — `pass_through`,
  provider-funded, every level 0%, mothership 46 excluded (Jake added it in the portal during testing, and the
  file matches), `rules.payer` "VFO Services", `rules.client_motherships` `[46]`. Twelve active strategies.
- **Backend v94:** `create_provider_receipt` refuses a row whose client's COI is outside
  `rules.client_motherships` (`allowsClientMothership`); `save_strategy` carries a `pass_through` row's `payer`
  and `client_motherships` over on every edit (proved live: Jake's excluded-list save kept both).
- **Frontend:** the receipt form's ClientPicker lists only those motherships' clients; the `pass_through` card
  names `rules.payer` (ERT when absent) and, with an all-zero ladder, says no COI is paid with a "Clients of"
  chip in place of the ERT callout. **Team shares card (Jake):** a share void only because the payment is
  sandbox is no longer struck through and counts in Team total / IAG keeps, with a "nothing is paid" line —
  so a sandbox test reads as the live payment would; refund voids unchanged.
- **Tested (Jake, sandbox):** a temporary sandbox COI TEST VFO 46.3.0184 + client — $1,000 receipt, COI Not Due,
  four team shares off the full $1,000 ($147.50 team, $852.50 IAG), one bell; a Film Deduction receipt on Test
  Client for the sandbox totals ($22.50 / $977.50). All test data deleted (0 payments, receipts, shares).
- **Hub:** the Backend line now carries v94; chat 21's v89–v93 detail lives in its own entry below. OWED from
  IAG: Advisor / IS on VFO Services' 16 clients, and confirmation the split is the normal rates.

## 2026-10-09 — Chat 23: Implementation Fee pays ERT's COIs; Tax Hive excluded

- **Why:** IAG emailed Jake (2026-10-09) correcting the strategy document: on an Implementation Fee ERT itself
  is not paid, but ERT's COIs ARE — IAG pays them directly, not through ERT; Tax Hive is never paid; DDP is
  still open with IAG (pay its COIs like ERT's, or not at all). Branch `claude/impl-fee-ert-cois` (both repos).
- **Data:** migration 86 `20261009140000_impl_fee_ert_cois` sets `IMPL_FEE`'s `rules.excluded_motherships`
  from `[1]` to `[33]`. No code path changed: `client_fee_pool` has no Path A and no ERT processing fee, so an
  unlisted ERT COI is paid on the level ladder by transfer. Tax Hive (mothership 33, one COI) had never been
  added, so until now the portal would have PAID it. DDP is not a mothership yet. No Implementation Fee payment
  existed, so nothing snapshotted needed revisiting. Advisor green.
- **Frontend:** the Tax Strategies card's ERT callout was hard-wired to "NOT paid on this strategy at all" on
  `client_fee_pool`; it now follows the list (ERT listed → that, unlisted → "ARE paid by this portal… on the level
  ladder"), and the COI step mentions excluded motherships only when there are any.
- **Backend:** comments only in `utils/revenue-waterfall.ts` and `actions/strategies/save.ts`; no deploy (they ride the
  next one), live stays v93.
- **Hub:** the two "vault PDFs await Jake" lines discharged — Jake emptied `client-vault` 2026-10-09 (0 objects, checked).
  OWED added: DDP's answer, and whether COI 1.1.0106 "Elite Resource Team" is ERT itself.
- **Tested (Jake, dev server):** the Implementation Fee card (Tax Hive the one chip, "ARE paid" callout, Edit Strategy
  list), a Level 2 ERT COI's preview at 30%, Film Deduction still excluding ERT.
- **Still editable in the portal:** Tax Strategies → Implementation Fee → Edit Strategy (superadmin) → the
  excluded-motherships dropdown and chips; DDP can be added there once it exists as a mothership.

## 2026-10-09 — Chat 22: email deliverability measured (mail-tester 9.3 → 10/10), DMARC added, four client templates reworded

- **Why:** Jake finished the build and wanted deliverability tested the way VFO did it (mail-tester; VFO went
  9.5 → 10/10 once its emailed routes stopped returning 404, a fix IAG already has). Branch
  `claude/iag-portal-session-starter-2352e5` (both repos). No code change, no deploy: backend stays v93; one
  data migration (85); 80 actions, 28 tables, 20 templates.
- **DNS and mailbox (Jake, outside the repo):** wealthig.com had SPF (`include:_spf.google.com ~all`) and Google
  DKIM but NO DMARC record; Jake added `_dmarc` TXT `v=DMARC1; p=none; rua=mailto:fabot@wealthig.com` in
  Squarespace (verified on the authoritative server, Google and Cloudflare). `p=none` first because Amazon SES
  also has DKIM records on the domain. fabot@wealthig.com's Gmail Send-as name was "Financial Automation" — the
  name every portal email showed — and is now "Innovation Advisory Group".
- **Score:** a sandbox $50,000 Implementation Fee request to Test Client, sent from the Gmail UI to mail-tester,
  scored 9.3: SPF, DKIM, DMARC pass, no blocklists, no broken links; -0.7 for SpamAssassin's
  `ADVANCE_FEE_2_NEW_MONEY` — a big amount plus two scam phrases, "your payment" and "bank transfer" (#50).
  Checking all 20 templates against the published rules found the same pair in the request, reminder,
  confirmation and failed emails.
- **Fix:** migration 85 `20261009130000_spam_wording` (Jake approved the wording): "never sees or stores your
  card or bank details" (request, reminder), "received the payment of" (confirmation), "complete the payment
  of" (failed). Re-test via Resend payment email: **10/10**. Advisor green after it. The test payment was then
  deleted (one row, nothing referenced it).
- **Discharged:** the WATCH line "Stripe Connect platform review is still PENDING" — it cleared (Jake,
  2026-10-09), so the WATCH section is gone. The hub's next COI number moved to 0184 (TEST Company (Non-ERT)
  99.2.0183 and Test Client Two were created 2026-10-09 for IAG's testers).
- **Owed (hub OWED line):** DMARC to `p=quarantine` about 2026-10-23; the stray TXT `wealthig.com` in Squarespace;
  the code `FALLBACK_BODY` copies still carry the old wording until the next backend deploy; a `send_mode` email
  (API send, HTML only) has never been mail-tested; no `robots.txt` / `privacy.html`.

## 2026-10-08 — Chat 21: training videos, a working Draft / Send switch, Forgot passcode, superadmin-only strategy edits and COI deletes, bells that open their fix, Advisor / IS Cc on client emails

- **Why:** Jake handed the portal to IAG's team and recorded training videos; chat 21 wrote the scripts (a Claude
  Doc, "IAG Portal Training Video Scripts": 11 videos, DEMO / SAY tables, portal mechanics only) and fixed what
  writing and recording them exposed. Email Templates' Draft / Send switch saved `send_mode` but nothing read it;
  Jake chose to make it work (reversing chat 20's "every email stays a draft"). Add COI's Notes box wrote the
  unread `members.notes` column. The rest came from Jake while recording, below. Branch
  `claude/iag-portal-session-starter-e21477` (both repos), backend v89–v93, migrations 82–84 (80 actions, 28
  tables, 20 templates, 30 rules). Frontend deployed 2026-10-08.
- **Discharged:** the PARKED "no self-service password reset" (built, below); the stale "HeldTest" test-data
  OWED line (already cleared); "add a live legal firm" (Nowotny added by Jake; Connect onboarding still owed).
  TEST Company's curator year, left from chat 19's test, was cleared so it stops raising a monthly reminder; the
  training-video demo data is listed in the hub for Jake to clear.
- **Send mode:** new `utils/send-email.ts` `deliverEmail` wraps `draftGmail` for all 16 email paths (17 calls); each
  reads its template's `send_mode` and passes `send`. `draftGmail` drafts first, then `drafts.send` — so a refused
  send loses nothing — and never retries the send (a timed-out send may have gone; a retry would email twice).
  A refused send rings the new `email_send_failed` bell (migration 82, Paperwork, default SUPERADMINS, no payment
  on the row). Latches are unchanged: a step counts as done once the email exists, drafted or sent.
- **Screens:** the actions behind buttons return `emailed`; the payment request, resend, retry revenue share,
  Record check, Connect setup (COI / payee / team), team login, payroll report and curator reminder messages
  say "sent" or "drafted" to match. Email Templates' intro names the mailbox and the bell; Timing's note and the
  team login help line no longer promise drafts.
- **Add COI:** the Notes box and its `notes` payload are gone; notes go in the profile's Notes log.
- **Superadmin only (Jake):** `delete_coi` and `save_strategy` behind `superadminOnly()`; a regular admin no
  longer sees COI Settings' Danger Zone or the Edit Strategy button. The Rank card names both powers, and the
  demotion message no longer points at the removed Tab Access card.
- **Bells that go somewhere (Jake, 2026-10-08):** the curator review bell opened COI Overview, which left Jake
  hunting. It stays one summary per reminder, but with ONE COI behind it names that COI and opens it; with several it
  opens Payroll Report, whose Curator Review Reminder card now lists each COI behind (a row opens it). The
  superadmins' system alerts were not clickable: each stuck-item alert now carries a `link`, so "1 Stripe-paid team
  member with no email" opens that person's Team profile and the other stuck groups open Needs Attention.
- **Forgot passcode (Jake, 2026-10-08, VFO's flow — reversing 2026-09-04's "no self-service reset"):** a link on
  the sign-in page → `/forgot-password` (7th route, 6th `ROUTES` entry) → public `request_password_reset` (80
  actions): throttled 5 / 15 min on `reset:<email>`, the same answer and the same 1.2 s whether or not the address
  has a login, a 1-hour single-use `/set-password` link emailed by the new `password_reset` template (migration
  83), the first to ship on Send. Setting a passcode from any link now signs that email out everywhere. An
  invalid link offers "Request a new link".
- **An email row under every payee paid (Jake, 2026-10-08):** a fee transferred to a legal firm or GFX is now
  followed in Progress by its own "… fee email to <payee>" step (`feeEmailStep`), the way the COI's share is followed
  by "COI revenue share email" (renamed). The "Paid" chip on transferred fees is gone: the tick says it, as it already
  did on the COI's share; a chip now only means a transfer that is not simply done.
- **Advisor and Implementation Specialist on client emails (Jake, 2026-10-08):** two new recipient role tokens,
  `ADVISOR` and `IS`, offered as chips in Email Templates and resolved by `resolveTemplateRecipients` from the
  payment (`ctx.PAYMENT_ID` → `advisor_id` / `is_id` → `team_members.email`; a missing one is skipped). Passed by
  the seven client emails, the COI revenue share email and the payee fee email; migration 84 adds both to the Cc
  of the seven `CLIENT_PAYMENT` templates.
- **System alerts clear when fixed (Jake, 2026-10-08):** the stuck-item alerts are computed live on each bell poll
  instead of read from the last morning run, so "1 Stripe-paid team member with no email" goes the moment the email
  is added.
- **Doc drift fixed:** the receipt's column is **Payout** (not "Share status"), a provider record has FOUR steps
  (a ticked "Revenue received" first), and the Payouts column is **Last change** (not "Date notes").
- **State at ship:** every template is on Draft except `password_reset` (Send). Jake tested send mode, Forgot
  passcode, the Progress email rows and the live alert clear; the rest is a hub OWED line ("Chat 21 UNTESTED").
- **Environment:** Claude Code's auto mode refused the send wiring as a real-world action until Jake switched the
  session's permission mode (GOTCHA #49).

## 2026-10-07 — Chat 20: the notes log on every profile, and payment failsafes so errors never go unseen (VFO comparison, Connect chase, stuck alarms, Needs Attention, Timing, expired transfer claims, transfer outcomes in the payout history)

- **Why:** Jake asked for (1) a notes section on every profile, visible with or without notes, added through a
  button, never on Edit Profile; and (2) every VFO protection for payments that go wrong — no-pay reminders and
  escalation, payment and Connect transfer errors, who is told, what they can do, and automatic re-checks — and
  anything else so errors don't go hidden. Branch `claude/iag-notes-failsafes` (both repos), backend v82–v88,
  migrations 77–81 (79 actions, 28 tables, 19 templates, 29 rules).
- **The audit:** two research passes compared VFO's safeguards with IAG's. IAG already matched or beat VFO on the
  self-healing retry, the sweep heartbeat (VFO has none), webhook reconcile and refunds; the gaps were thin Connect
  reminders, bells that never cleared and re-fired 3×/day, silent per-row failures, a reversed team transfer ignored,
  grid pills hiding failed fees, and claims that could pay twice after 24 h. **Jake's calls:** every email stays a
  Gmail DRAFT (auto-send offered and declined); Phases 2–5 in scope; later hole 1 (expired claims) chosen, holes 2–4
  (dispute/refund re-check, Connect webhook, holding inactive COIs) NOT chosen (hub PARKED).
- **Phase 1 — the notes log (v82, migration 77 `profile_notes`, deny-all RLS):** "+ Add Note", each note dated and
  signed from the SESSION, newest first, "No notes yet." when empty; the author or a superadmin may delete (Jake),
  nobody edits; team notes superadmin-only. Actions `load_profile_notes` / `add_profile_note` / `delete_profile_note`;
  `delete_coi` / `delete_client` remove notes with the profile (a COI's clients' too, ON DELETE CASCADE). The two
  existing team notes imported as "Imported note". The old `notes` columns and `save_notes` are unread (OWED cleanup).
- **Phase 2 — bug fixes (v83):** a `TEAM_SHARE` `transfer.reversed` was silently skipped — now a
  `team_share_failed` bell ("Team share reversed in Stripe", `dedupe: "none"`). `restPayoutState` + `transferTrouble`:
  a failed fee or Stripe team share reads **Failed** and one with no account **No payout account**, never "Due now",
  even beside an owed COI share; the detail screens get `payout.trouble`.
- **Phase 3 — the Connect chase (v83, migration 78 `connect_chase`):** leg F reminds team members too (new
  `TEAM/team_connect_reminder`, approved) and repeats every 5 business days while money waits on the person's setup
  (`again` steps past the latch). The three held bells say WHY (`connectSetupHint`: no email / setup email never
  sent / unfinished) and that it pays on the next morning run. All six Connect emails gained VFO's "complete every
  field in Personal Details — SSN and date of birth… restricts the account once payouts pass $3,000" line, payees
  the Business/Representative version (Jake). A `.or()` value with spaces in the new query was unquoted — fixed in
  v84 (#45).
- **Phase 4 — stuck alarms and self-clearing bells (v84, migration 79 `stuck_alarms`):** `utils/stuck-items.ts`
  runs at the end of each sweep; `sweep_runs.stuck` and `row_errors` (silent legs) feed new superadmin system
  alerts. `clearPaymentBells` marks a payment's problem bells read when the share, fee, team share, payment or check
  resolves; `rev_share_held` / `hard_cost_held` fire once on the way into held.
- **Phase 5 — Accounting → Needs Attention (v84–v85):** `load_attention_items` (superadmin): every failed, waiting
  or stuck item, oldest first; **Who** (whoever is owed or must act) and **Payment** columns (Jake's correction, v85);
  a row opens where the fix is. The Payout card's Pay now message read only errors and said "Paid now" when a held
  share sent nothing — now it reads each transfer's state.
- **Phase 6 — Timing (v86, migration 80 `reminder_timing`, deny-all RLS):** Notification Editor → Timing, eleven
  waits (the two payment reminders, three follow-up bells, the weekly check/ERT bell, the two Connect reminders,
  three alarms), 1–60 days, read once per sweep with `TIMING_DEFAULTS` as the fallback; bells quote the setting.
- **Phase 7 — expired transfer claims (v87):** a "processing" claim older than 23 h is never re-sent under its key
  (Stripe forgets keys after 24 h → a second transfer): Stripe is asked (`findPortalTransfer`) — found is recorded
  as paid, not found waits for a person's Retry / Pay now with a fresh key, and the stuck audit raises
  `claim_unconfirmed`. Checked offline against a fake Stripe (10 cases).
- **Phase 8 — the Payout card and its history (v88, migration 81 `payout_transfer_history`):** a stuck state is
  named ONCE (the pill); the headline is the date. Every transfer attempt writes a `payout_events` `transfer` row
  (sent / not sent / failed / never confirmed, amount, Stripe id, reason) — a person's press always, the morning run
  only on a change; `paid_now` reads "Pay now pressed by …". Transfer rows stay out of the Payouts date feeds.
- **Tested (Jake, sandbox):** notes log steps 1–8; Phase 2–3 (HeldTest COI 2.2.0183: held bell wording, the pill,
  Needs Attention, the once-only held bell, the Pay now message); Timing steps 1–4; Phase 7 regression; Phase 8 —
  the sandbox setup finished and Pay now sent $20 (`tr_3UNz9A05E3ZOO2hM1smtcrJ8`), the history logging it. Smoke
  gate green after every deploy. **Untested live:** hub OWED.
- **Discharged:** chat 19's "FRONTEND NOT DEPLOYED" and "cleanup migration 76 remains" OWED lines (both done
  2026-10-07); the chat-17 LIVE-and-TESTED note moved out of the hub (it is history, recorded in its own entry).
- **Also:** `smoke.ps1` gained `load_attention_items` and `load_reminder_timing` (19 loaders); `anon-probe.ps1`
  lists 28 tables. Acodei had synced the Sept 9 sandbox $50,000 top-up into IAG's QuickBooks (#48) — not the portal.
- **Gotchas:** #45 (`.or()` quoting), #46 (parallel Bash calls share a cwd), #47 (long inline heredocs), #48 (Stripe
  test data reaches IAG's books via Acodei).

## 2026-10-06 — Chat 19: internal team share Phases C, D1, D2, D3 (Stripe payouts, staff COIs with their team pay, the payroll report, the curator reminder), notification recipients become team members, tabs by rank, test data cleared

- **Why:** Brittany's option (b) — Carson Grover (1099) is paid by Stripe transfer like a COI, on the COI pay date;
  everyone else through a payroll report to Beth and Brittany. Branch `claude/iag-team-share-payouts`, backend
  v73–v81, migrations 71–76 (73 actions, 26 tables, 18 templates, 29 rules). Frontend deployed 2026-10-07.
- **Migration 71** (`20261006160000_team_share_payouts`): `team_members.stripe_account_id` / `sandbox` /
  `connect_setup_email_sent_at`; `connect_setup_tokens` entity type `team`; `payment_team_shares` statuses
  `held` / `processing` / `paid` / `failed` and the payout columns; rules `team_share_failed` / `team_share_held`
  (SUPERADMINS, 26 → 28); templates `TEAM/team_connect_setup` and `TEAM/team_share_paid` (approved by Jake, 14 → 16).
- **Onboarding:** `team_connect_request` / `team_connect_status` (superadmin, 69 → 71 actions), `connect_setup_link`
  serves `team` tokens, the Stripe Connect card + a locked-once-onboarded Sandbox toggle on the Team profile.
- **The transfer:** `runTeamShareTransfers` (`actions/payments/team-transfers.ts`) — the payment's payout gate,
  a claim on the exact status read, a per-attempt key, then a re-read of `refund_status` before any money moves;
  `refund_payment` mirrors it (claim, then read the shares, back off with a 409). Sweep **leg P** and Pay now
  send it; one confirmation email per transfer (Jake). `refundCheck` refuses once a team share is out.
- **Everything that asks "is anything still owed?" now sees a Stripe team share** (`attachTeamPending` +
  `pendingTransfers` `team_share`): hold, Pay now, schedule re-dating, the dispute / dashboard-refund hold,
  Payouts (team lines superadmin-only, the name linking to the Team profile), the clearing `scheduled` event.
  The Payout pill gained `payout_rest`, so a payment owing only a payee fee or a team share no longer reads "Not due".
- **Jake's calls:** one Stripe account for Carson's team shares AND his own staff COI share (wired in D1);
  a sandbox payment's share to a member not switched to sandbox is written void "sandbox payment" (payroll
  members too — test money never reaches the payroll report).
- **Bug found in testing (v74):** a payment with one owed and several void shares wrote none — a bulk insert
  sends NULL for a key some rows lack (GOTCHA #43). Every row now names its status.
- **Tested in sandbox** (Jake, 11 steps): Carson's card refuses without an email; a temporary Stripe member
  onboarded; held → paid $150 by Pay now (`tr_3UNbgA…`), email drafted; refund refused after; a refund before
  payout voided the $37.50 share; Carson's lead share on test payments void.
- **D1 — staff COIs paid with their team pay** (migration 72, v75): `members.payout_method` `team` REQUIRES
  `team_member_id` (one COI per member), set on COI Edit Profile ("With team pay (staff)"). At clearing the COI's
  own share is written as a `staff_coi` team share (base = the Available Revenue Pool), and `runRevenueShare` (e2b)
  settles `rev_paid = "Via Team"` off that snapshot — no transfer, no COI email, refundable. Stripe staff are paid
  by Phase C's transfer, payroll staff on the report; `team_share_paid` reads `[SHARE_BASIS]`. Tested: Cost
  Segregation receipts on TEST Company (L2 = 30%) for a Stripe and a payroll member; a refund voids the share.
- **Progress shows what DOES happen** (Jake, v76–77): steps a payment never has are dropped (the COI email on Not
  Due / Via ERT / Via Team, the COI share on Not Due); new "Team shares paid (Stripe)" and "Team shares on payroll
  report" steps; a refund line only when one happened; "retained" greys on a refunded payment.
- **D2 — the payroll report** (migration 73, v78): `team_payroll_settings` (monthly on a day 1–28, or weekly) and
  `team_payroll_reports`, deny-all; share status `reported`. A report takes every owed payroll share cleared by the
  cutoff, not held, not refunded; one email To Brittany + Beth with one PDF per employee; an empty period sends
  nothing; a reported share blocks a refund; a dispute now holds a payroll-only payment. Sweep **leg Y** drafts the
  due live report; sandbox shares only on a hand-drafted "[SANDBOX]" report. Actions `load_team_payroll`,
  `save_team_payroll_settings`, `draft_team_payroll` (superadmin); screens Automation & Config → **Payroll Report**,
  Accounting → **Team Payroll**. Tested: both cadences, sandbox draft + PDF + re-draft, refund blocked, live Draft now
  → an empty October report.
- **Recipients are team members, no Tax Planner** (migration 74, v79): `payment_notification_recipients` re-keyed to
  `team_member_id`; `TAX_PLANNER` removed (25 rules default `PAYMENT_RECIPIENTS`, 3 `SUPERADMINS`), which now means
  the Advisor + IS + picked members, each only with a login; `set_payment_tax_planner` deleted (74 → 73);
  `tax_planner_email` unread until the cleanup migration. Tested: advisor with a login notified, no-login members
  skipped, the superadmin fallback, the receipt form, the Notification Editor.
- **Tabs by rank, no grants** (Jake 2026-10-07, v80): every admin sees COI, COI Overview, Client Overview and Tax
  Strategies; superadmins also Automation & Config and Accounting (`canSeeTab`). `superadminOnly()` in
  `router/dispatch.ts` 403s ten actions (payee writes and Connect, payouts and the schedule, email templates,
  notification rules); `admin_update_tabs` and `constants/tabs.ts` deleted (73 actions unchanged: one out, one in);
  Portal Access loses its Tab Access card; the session no longer carries `allowed_tabs`.
- **D3 — the curator review reminder** (migration 75, v80): a COI is behind when its curator's tax year has ended;
  `runCuratorReminder` drafts ONE email To Brittany + Beth (`curator_review_reminder`, a table of the COIs) and
  raises ONE summary bell (`curator_review_due`, default SUPERADMINS, opens COI Overview), latched once a month on
  `team_payroll_settings.curator_reminder_period`; sweep **leg Z**, or `draft_curator_reminder` (superadmin) from the
  Payroll Report screen's Curator Review Reminder card. Tested: TEST Company given Ashley Herbert + tax year 2025 →
  1 behind → Draft reminder now → email + bell → COI Overview → undone → "nothing to send".
- **Test data cleared** (Jake, 2026-10-07): "Check Test Co" and its client, every test payment, receipt, team
  share, payroll report and bell, Test Stripe / Test Payroll and the `jlatham+teamc@` login deleted; TEST Company
  and Test Client kept, the 24 `document_numbers` and the `stripe_events` log kept; Test Client's vault PDFs left for
  Jake to delete in the Dashboard.
- **Cleanup (v81 + migration 76):** v81 stopped reading `admins.allowed_tabs` (sign-in, the Team screen; the
  session no longer carries it); THEN migration 76 dropped `members.coi_manager`, `client_payments.tax_planner_email`
  and `admins.allowed_tabs` (GOTCHA #40's order). Advisor green; smoke re-run on v81.
- **Shipped 2026-10-07:** PRs merged (frontend #36, backend #21); frontend deployed (verified live); tags
  `live-20-team-share-payroll` and `backend-good-2026-10-07-v81`. The hub's FRONTEND DEPLOY IS DUE line discharged.

## 2026-10-05 — IAG data corrections from Brittany's answers, and internal team share Phase A (who is on each COI, client and payment)

- **Why:** Brittany answered the chat-16 data questions and refreshed "Finance COI Number System". The internal
  team share (next) assigns people to COIs and clients, so the data had to be right first — and while no payment
  exists, renumbering is free. Branch `claude/iag-data-fixes`. A one-time data load through MCP `execute_sql` in ONE
  transaction (193 statements, dry-run reviewed by Jake), not a migration: it carries client names, which stay out of git.
- **COIs:** 58 work emails loaded (Gluten Free Tax held back — it shares Diversify's address, and `update_coi`'s duplicate
  check would then refuse every save of either; Matt Croad's two COIs are open with IAG); managers for the 16 COIs that
  had none; names fixed (Valenzuela, Kanyi, Southwick, Thomas, Mayhew, Fetta, Kruse Asset Management, Searle Hart, and
  Brent Mowinski's COI renamed **Tadricks Tax**); Monolith Level 0 → 2.
- **Retyped to CPA:** Tim Gascy 1.2.0106 → **1.1.0106** and Bill Tanner 32.2.0147 → **32.1.0147** — the member number
  cascades to `clients.coi_member_number`; their 70 client numbers were rewritten to the new prefix.
- **New:** mothership 45 + COI **45.2.0181 Wealth Innovation Group** (Level 3 Advisor, no contact yet), taking Erik
  Neville and the 7 clients it referred; mothership 46 + COI **46.3.0182 VFO Services** at **Level 0** (its separate deal
  is outside the portal, so on its clients the team share comes off the whole pool) with its 16 clients — the hub's
  long-OWED "16 VFO Services clients" DISCHARGED.
- **Clients:** 7 moved to the right COI (her #13 — Bill Tanner to Searle Hart over the sheet's Wealth Innovation tag,
  Jake), Phil Delaine to David Brooks, "Santa Clause" deleted. Each move took the next number under its new COI.
- Verified: 82 COIs (80 + 2 test), 779 clients (777 + 2 test), 47 motherships, 0 client numbers off their COI's prefix.
- **Brittany's pay answers** (recorded in `flows/internal-team-share.md` → *Decided*): option (b) — Carson by
  Stripe, everyone else by a monthly ADP PDF report To Beth and Brittany on the 15th; Net Profit Pool = pool
  minus the COI's share; every strategy; curators per tax year (Jake: option A, paid until renewed or handed
  off); staff COIs through ADP; the payout schedule stays weekly.
- **Phase A, migration 68:** the COI Manager becomes a Team roster link (`members.coi_manager_id`, the first
  names mapped; the text column left unread for a later drop) with `curator_tax_year` (Ashley's 22 COIs = 2026);
  clients get a default Advisor and IS; payments get a REQUIRED Advisor and IS (Jake) on `start_client_payment`
  and every receipt row, pre-filled from the client, and a client with none takes the payment's pair. New
  `utils/team-assign.ts` (role-checked picks), `shared/TeamPicker.jsx`, `shared/CoiManagerFields.jsx` (manager +
  curator tax year + the orange "Curator review overdue" chip); `CoiManagerSelect` removed. Editing a client no
  longer requires an email (777 imported clients have none; a request still does). No new actions (65).
- **Phase B1, migration 69:** `team_share_rates` (one row, deny-all RLS, Brittany's figures) edited on Automation
  & Config → **Team Share Rates** (Jake: "editable from the portal", not code); the Team screen's level labels
  read it. **HEADLINE — superadmin rank is now granted in the portal** (Jake): Team → Portal Access → **Rank**,
  `admin_set_superadmin`, refusing the floor account and the caller's own login and revoking the target's
  sessions. 68 actions; smoke 17 loaders; `anon-probe.ps1` 23 tables.
- **Phase B2, migration 70 — the calculation:** `payment_team_shares` (deny-all RLS) + `client_payments.team_shares_at`.
  When a payment clears, `runRevenueShare` writes each person's share of its Net Profit Pool at the current rates
  (`utils/team-shares.ts`, `computeTeamShares` verified against every rule), snapshotted and never recomputed; sweep
  leg T backfills; a refund voids them. Payment detail → **Team shares** card (superadmins only,
  `load_payment_team_shares`). Tax Strategies' "retained by IAG" text updated. 69 actions; `anon-probe.ps1` 24 tables.
- **Wording (Jake):** "Implementation Specialist" spelled out everywhere (no "IS"), and the rates screen carries
  titles and boxes only — no explanatory text.
- **Shipped and tested:** backend v70 (Phase A), v71 (B1), v72 (B2); migrations 68–70; smoke 17/17 on each. Jake's
  click-throughs PASSED — Phase A 7 steps, B1 7 steps (rates, live labels, Make / Remove Superadmin with a temporary
  login), B2 6 steps (sandbox Cost Seg receipts: the five-role split, the "no advisor" and Katie-on-her-own cases,
  a refund voiding the shares, a rate change applying only forward). All test people, payments, receipts, shares and
  bells deleted; the one test-edited rate restored. New GOTCHA #42 (the app's backend worktree); SESSION_STARTER
  step 2 updated for it.

## 2026-10-02 — Chat 18: the internal team roster, logins move onto the Team screen, every profile in the VFO layout, and the "IAG Revenue Share Portal" name

- **Why** (Jake, 2026-10-02): the last big piece is the internal team revenue share — the remainder now
  shown as "retained by IAG" is to be split to the IAG team. IAG sent a written doc and the Data tab of
  "Finance COI Number System.xlsx". Branch `claude/iag-portal-session-setup-40d67d`. The rules and the
  open questions are in the new `docs/flows/internal-team-share.md`.
- **Open with IAG:** the meeting agreed to auto-send every share; IAG's doc says W2 staff go through ADP
  from a monthly report and only Carson Grover (1099) is auto-paid. Also the Net Profit Pool's definition,
  which strategies, the per-client advisor and IS, curator dates, emails. The calculation waits on these.
- **Migration 64** `20261002120000_team_members.sql`: `team_members` with deny-all RLS in the same
  migration — levels and roles a person can hold, `pay_method` `payroll|stripe`, an optional link to an
  admin login. A separate table, not `admins` columns (Jake): no emails yet, and removing a login must not
  erase pay history. Seeded with IAG's 13 people (IS levels from the doc, not the Data tab, which differs
  for Carson Grover and Jack Olson). Advisor green, anon 0.
- **Backend:** `load_team_members` (any admin), `save_team_member` (superadmin only; no delete — deactivate).
  66 actions; the smoke gate's 16th loader; `anon-probe.ps1` covers 22 tables.
- **Frontend:** `TeamPanel.jsx` — a grid, a detail that replaces the list header, edit and Add for
  superadmins, read-only for others; `wigTeamSelected` in both key lists (#21).
- **Jake's round-2 changes (same day):** first and last name (migration 65 — `name` becomes a STORED
  generated column); the person opens on a read-only Profile with **Profile ▾ → Edit Profile** beside a
  **Portal Access** tab; the login dropdown is replaced by **Send / Resend Login Email** — a Gmail draft
  from the new `team_login_setup` template (pipeline `TEAM`, its own Email Templates section) — with a
  status line (Not sent / Sent / Link expired / Active), the tab grants and **Remove Portal Access**.
- **The Admin Editor is REMOVED** (Jake: avoid two places that manage people). Every login is now a team
  member's; `team_login_email` is the ONE action that creates one. `add_admin`, `issue_setup_link` and
  `load_admins` are deleted (Jake approved), their login state moving into `load_team_members` for
  superadmins only. `delete_admin` and `admin_update_tabs` stay. `flows/admin-invite.md` rewritten.
- **Round 3 — every IAG profile in the VFO layout (Jake: "the current ones are a mess"):** the COI,
  client, payee and team member each open on a read-only Profile of category cards with the VFO card
  title and label-over-value fields (`shared/ProfileKit.jsx`), and Edit Profile uses the same cards; the
  body never repeats the hero (the team hero is the name and Active/Inactive only — no "Payroll"). The
  payee gains the Profile / Edit Profile split (`wigPayeeTab`, both key lists, #21). **Notes are edited
  in place on the Profile** through a new `save_notes` (COI, client, payee any admin; team superadmin),
  and `update_coi`, `save_payee`, `save_team_member` now leave notes alone when a payload omits them.
  **Migration 66** gives clients a `notes` column (Jake: yes). Portal Access copies the VFO member login:
  one sentence for the state, **Send account-setup email**, Tab Access, a Danger Zone. 65 actions.
- **Renamed "IAG Revenue Share Portal"** (Jake) wherever a person reads it: the page title and loading
  screen (`index.html`), the landing and login pages, the `/pay`, `/payout-setup` and `/set-password`
  eyebrows, and the team login email (**migration 67** rewrites the template; the fallback copy in
  `login-email.ts` too). Infrastructure names are unchanged: the repos, the Google Cloud project and
  OAuth client, the domain, the `--wig-*` tokens.
- **No audit fields on profiles** (Jake): the team and payee **Record** cards (added by, dates, setup email
  drafted) are gone from the Profile — the data is still stored.
- **Shipped and tested:** backend v66 (roster), v67 (logins) and v68 (`save_notes`); migrations 64–67; the
  smoke gate (16 loaders) passed on v66, v67 and v68; Jake's click-throughs all PASSED — the roster (6
  steps), the Portal Access login run end to end with a temporary person (add, send, Gmail draft, set
  password, tab grant, sign in, remove access; deleted after, no login, session or link left), and the
  profile layout and notes (7 steps). Test Person and Login Test deleted. OWED discharged: the ADMIN write
  paths `delete_admin` / `admin_update_tabs` now have a click-through. New gotchas #40 (the generated
  `name`) and #41 (Git Bash `//` arguments). Untested branches recorded in the hub's OWED.

## 2026-09-29 — Chat 17, Phases 1–3: nothing fails silently — failed, disputed and refunded payments, manual bank entry, the sweep's heartbeat, the Refund button, and the client's Invoices/Receipts vault

- **Why** (Jake, 2026-09-29): "make sure if anything fails it takes care of itself easily … nothing is
  going to silently fail and no one gets notified". The webhook heard two Stripe events, so a failed or
  returned ACH sat at `processing` forever, a dispute or dashboard refund still paid the COI on the pay
  date, a missed webhook left a paid client being reminded, and a sweep that stopped running could not
  say so. Branch `claude/iag-portal-session-setup-0d8947`. This entry is **Phase 1**, the dispute and
  dashboard-refund state added after it, **Phase 2 (the Refund button)** and **Phase 3 (the client
  vault, the "Invoices/Receipts" tab)**, below.
- **Ten webhook event types** (Jake ticked the eight new ones on BOTH endpoints, test and live, #35):
  `checkout.session.async_payment_failed`, `payment_intent.processing` / `.payment_failed` / `.canceled`
  join the booking; `charge.dispute.created` / `.closed`, `charge.refunded` and `transfer.reversed` go to a
  second handler, `stripe-exceptions.ts`, which finds the payment by `payment_intent_id` (now UNIQUE
  where set), holds its unpaid payouts (`payout_hold_by` "Stripe", actor "Stripe" in `payout_events`,
  Release the same button) and bells. It never writes `payment_status` or moves money.
- **`payment_status` gains `failed`** — still written ONLY by `book-client-payment.ts`. A failed ACH
  re-opens the SAME pay link for a NEW PaymentIntent only (the dead one, or a session with none, can
  never re-book), emails the client "your payment did not go through" with that link, and bells
  `payment_failed`. The pay page says why they are back; the detail screen shows an orange **Failed**
  pill, an alert box with the reason, and the Send/Resend payment email buttons again; a confirmation
  is refused on it.
- **Manual bank entry is back, VFO's way** (Jake: copy VFO's approach and wording exactly). No
  `verification_method` pin (never re-pin, #33, VFO #298); VFO's bold warning in the Stripe page's fine
  print (`custom_text[submit][message]`) and its sign-in tip under the button of the request, reminder
  and failed emails (`[BANK_SIGNIN_TIP]`, `utils/ach-bank-note.ts`). A `requires_action` ACH books
  `processing` with `bank_verification_pending_at`, drafts VFO's verify-bank email instead of the
  confirmation, bells `bank_verification_pending`, reads **Awaiting bank verification** everywhere;
  `payment_intent.processing` clears it; five business days unverified bells `bank_verification_stalled`.
- **`reconcilePayment` asks Stripe** when a webhook never came, booking through the webhook's own
  functions: sweep leg **R** (first) for stuck unpaid, failed and in-flight rows, and `pay_link_checkout`
  before every new session — the double-charge guard, answering 502 rather than guessing when Stripe
  cannot be asked.
- **The sweep** gains R, **E2** (a second reminder three business days after the first, then a
  `payment_overdue` bell instead of a third email), **I** (the failed email that did not draft) and
  **J** (follow-up bells: overdue, stalled verification, and a weekly `payout_followup` for an unrecorded
  check or an unticked Via ERT share); legs A/H/R rotate least-recently-offered first on the sweep's own
  stamps; a failed candidate query is recorded instead of reading as "nothing to do"; every real run
  writes a **`sweep_runs`** heartbeat (21st table, deny-all, seeded, 90-day retention in leg G).
- **The bell.** 14 rules (10 → **24**), every one work or something gone wrong: `checkout_failed`,
  `payment_overdue`, `bank_verification_pending`, `bank_verification_stalled`, `payment_failed`,
  `payment_disputed`, `dispute_closed`, `stripe_refund_detected`, `stripe_mode_mismatch` (default
  SUPERADMINS), `confirmation_failed`, `coi_email_missing`, `payee_email_missing`, `transfer_reversed`,
  `payout_followup`. `notifyPaymentEvent` gains `dedupe` (`unread` / `ever` / `none`) and a last resort:
  a bell that would reach nobody goes to the superadmins. Superadmins also see computed, undismissible
  **system alerts** pinned in the bell (check stopped >26h, Gmail down, query errors), a "!" badge.
- **Also:** a transfer that went through at Stripe but whose success write failed now bells
  "needs checking"; `allocateDocNumber` never hands back an unregistered number (the invoice run stops
  and bells instead). **Emails** (all wording approved by Jake in chat): 12 templates (+
  `client_payment_confirmation_verify`, `client_payment_failed`); all plain email text is ONE normal
  size (migration 60 dropped `font-size:14px` from six templates, the tip paragraph carries no size or
  colour); the two card layouts keep theirs.
- **Shipped:** backend **v59** (the pass) then **v60** (the font fix), smoke 15/15 on both; **migrations
  58, 59, 60** (`20260929100000_payment_failure_paths`, `…110000_payment_failure_emails`,
  `…120000_email_font_sizes`); security advisor green; anon check in SQL as `set local role anon` 0 rows
  on all 21, `sweep_runs` included; `anon-probe.ps1` lists 21. Action count unchanged by Phase 1 (61). Frontend:
  `PaymentDetail.jsx`, `PayPage.jsx`, `NotificationBell.jsx`. Tags not yet stamped.
- **Review.** A Fable review found, and these were fixed before deploy: rule keys shared under the
  unread dedupe (`dispute_closed` split out; `coi_` / `payee_email_missing` split, #34); a session with no
  PaymentIntent could re-book a failed row; a reconcile error now refuses to mint (502); the heartbeat
  records query errors only; a failed-and-not-retried row gets `payment_overdue` after five business
  days; the unique partial index on `payment_intent_id`.
- **Known limits, accepted:** a reconcile hit inside `pay_link_checkout` runs the booking chain in the
  client's click (slow, idempotent); two OPEN checkout sessions from two tabs could both complete
  (pre-existing); `payment_overdue` and `bank_verification_stalled` dedupe "ever" per payment.
- **Testing** (sandbox, Test Client 1.2.0180-001 under TEST Company 1.2.0180, its email changed to a
  `+test_email` address for Stripe's test emails, #36): **Test 1 PASSED** — manual bank entry →
  verify-bank draft → SM11AA → processing → Paid, invoice drafted, bells to the superadmins through the
  fallback. **Tests 2–4 PASSED** (failed payment + retry, dispute hold, Stripe-dashboard refund).
  The test payments are kept for now.
- **Between the phases — money back, recorded ON the payment** (v61, v62; migration **61**,
  `20260929130000_payment_dispute_refund_state`). Test 3 showed a disputed payment still reading
  "Paid", breaking the rule that everyone sees the latest state. `stripe-exceptions.ts` now also
  writes `dispute_status` / `_reason` / `_opened_at` / `_closed_at` and, for a dashboard refund,
  `stripe_refunded_amount` / `_at` (the opening write never overwrites a close that landed first —
  Stripe sends a test dispute's two events a second apart, unordered). The Payment pill reads
  **Disputed** / **Dispute lost** / **Refunded in Stripe** (a won dispute leaves it as it was;
  `statusOfPayment` and `moneyBackStage` in one order) and the detail screen gains an alert box for
  each. v61 was a hold-wording fix before it. The dispute display PASSED.
- **Phase 2 — the Refund button** (v63, migration **62**, `20260929140000_refunds`; Jake's decisions,
  all wording approved in chat). A refund is offered ONLY while nothing has gone out, and is also
  refused once anything is marked paid by hand (a ticked legal / admin / ERT processing fee, a
  recorded check, a ticked ERT share); allowed with a warning while a check is only Due or a Via ERT
  share unticked. `utils/refund.ts` `refundCheck` is the ONE rule — the screen greys the button with
  its reason, the action re-runs it, the claim repeats it in SQL. **Three money paths**: an ACH still
  in flight is CANCELLED (PaymentIntent cancel, nothing moves; a refused cancel falls through to a
  refund Stripe holds until settlement); a settled ACH or a card is REFUNDED through `/v1/refunds` for
  `total_fee` ONLY — a card keeps its card fee (VFO's rule); a provider-funded record is RECORDED only.
  New action `refund_payment` (**61 → 62**), any admin, reason required; buttons "Refund" / "Confirm
  refund" or "Record refund" / "Confirm refund recorded".
- **How it stays safe.** The claim writes `refund_status = processing` with a per-ATTEMPT key (#22)
  conditioned on every money column the check read; every transfer claim, `record_check_payment` and
  `update_payment_step` are conditioned on `refund_status` in turn, and `payoutGate` reads an active
  refund as a hold nobody can release (`pendingTransfers` `[]`) — so exactly one side wins (#37). A
  claim with no answer from Stripe is resumed after five minutes with its STORED key, from the screen.
  `refund_status` is written only by `refund.ts` and the refund webhook branch; a refund never touches
  `payment_status`, `rev_paid` or the waterfall. A failed refund holds every payout
  (`holdForFailedRefund`).
- **Stripe.** Jake ticked `refund.updated` and `refund.failed` on both endpoints (**12 event types**,
  #35): the portal's own refunds, `metadata[pipeline] = CLIENT_REFUND`, settle (`processing` or
  `pending` → `refunded`, #38) or fail (→ `failed`, hold, bell, the email latch re-armed); the
  portal's own `charge.refunded` is skipped; the refund's `payment_intent.canceled` is not a failure
  (no failed email, no re-opened link; `payment_status` stays `processing` underneath), and an ACH
  clearing after its refund books but runs no paperwork and no share (#38).
- **Everything else follows.** Two bells (24 → **26**): `payment_refunded`, `refund_failed`
  (`dedupe: "none"`). One template (12 → **13**): `client_payment_refund`, `[REFUND_DETAIL]` in four
  variants (cancelled, recorded, card with the non-refundable card fee, bank) — a refund email only, no
  credit note; a provider-funded refund emails the client too. `payout_events` records `refunded`.
  Sweep: refunded rows leave R, A, H, B and C; new leg **K** retries an undrafted refund email. Steps
  on a refunded payment grey out ("Payment refunded" / "Refund recorded" / "Refund in progress",
  owner System, the hold wording stripped). Pills: **Refunded** / **Refund pending** / **Refund
  recorded**; the Payout pill **Refunded — nothing paid** (every grid, the receipt row, the Payout
  card). Frontend: new `RefundCard.jsx` under the Payout card; `PaymentDetail.jsx`,
  `shared/PayoutPill.jsx`, `PayoutCard.jsx`, `ProviderReceiptDetail.jsx` (no ERT tick on a refunded
  row). The `update-payment-step.ts` header no longer claims nothing reads the `*_done` ticks.
- **Review.** A Fable review found, and these were fixed before deploy: a failed refund now puts the
  payouts on hold; the five-minute stale resume is reachable from the screen; the manual ticks are
  in the SQL claim and the tick action refuses refunded rows; hold wording stripped from refunded
  steps; `refund.updated` may promote from `processing`; a failure re-arms the refund email latch;
  `refund_failed` dedupes "none".
- **Shipped (Phase 2):** backend **v61**, **v62**, **v63**, smoke 15/15 on each; migrations **61, 62**;
  security advisor green after 62. **Tests PASSED:** R1 the blocked reasons (a disputed payment shows
  the dispute reason first); R2 a settled ACH refund `pending` → `refunded` by `refund.updated`,
  `charge.refunded` correctly ignored; R3 a card refund of the fee only, the $6.28 card fee kept; R4
  an in-flight ACH cancelled by PaymentIntent cancel, no failure email or bell, `payment_status`
  still `processing` underneath while the pill reads Refunded and the sweep skips it; R5 a Cost
  Segregation provider record's refund recorded, the COI share never paid. **The frontend is NOT
  deployed yet** — batched to the session's end.
- **Phase 3 — the client vault** (v64, migration **63**, `20260929150000_client_vault.sql`; Jake's
  decisions). Every invoice and receipt is filed, as a PDF, into the **CLIENT's** vault ONLY (VFO
  files membership documents under the payer; here the payer is always the client), and it is
  **view-only** — no upload, no delete (Jake chose option B). A PRIVATE `client-vault` bucket with NO
  `storage.objects` policy (VFO's pattern: only the service role reaches it), PDF only, 50 MB; a
  FIXED path `<client_id>/<document number>.pdf` written with upsert, so a resend REPLACES the file;
  `client_payments.invoice_vault_path` / `receipt_vault_path`. `fileDocumentsToVault`
  (`utils/client-vault.ts`, never throws) runs in `draftPaymentInvoiceReceipt` AFTER the Gmail draft
  is stamped (VFO's order), and new sweep leg **V** (`refileDocumentsToVault`: re-renders the ISSUED
  documents from the row, document date `invoice_email_sent_at`, sends nothing) files whatever did
  not land — LAST before the heartbeat, 10 rows, newest first. Two new actions, any admin:
  `load_client_vault` (the folder listing joined to `client_payments`) and `load_vault_file_url` (a
  300-second signed URL after uuid and path-prefix checks) — **62 → 64**. `flows/client-vault.md`
  is the new flow doc.
- **The screen.** A client's tabs are now **Profile ▾ · Payments · Invoices/Receipts** — Jake renamed
  the pill from "Vault" before shipping; the value `client_vault` lives in the EXISTING
  `wigClientFeatureTab` key, so a refresh returns to it and no sessionStorage key was added (#21 not
  triggered). New `ClientVault.jsx`: Document / Type / Strategy / Amount / Payment date / Filed /
  Size, the whole row opening the PDF in a new tab (opened before the fetch so a popup blocker cannot
  eat it; a blocked popup shows a message; `opener` nulled), a skeleton, an empty state. Also a
  refunded payment's Payout card leads with "This payment was refunded, so nothing will be paid out
  on it", and the payout history names a `refunded` event (`lib/payoutText.js`, `PayoutCard.jsx`).
- **Review.** A Fable review found, and these were fixed before deploy: leg V's cap, order and
  position (last, 10, newest first); the popup handling; uuid validation on both actions; a comment
  on the refiled document's date after a resend; the skeleton's columns.
- **Shipped (Phase 3):** backend **v64**, smoke 15/15; migration **63**; security advisor green after
  it (a policy-less private bucket is not flagged). The first real sweep run filed six of Test
  Client's historical pairs; one upload hit a transient "connection reset" and the next run filed it
  — the self-heal, demonstrated (#39). **Tests PASSED:** V1 the tab lists 12 files, a row opens its
  PDF, a refresh returns to the tab; V2 a new card-paid Implementation Fee's invoice and receipt
  appeared at once; V3 another client shows the empty state.
- **Known and by design:** a deleted client leaves its folder in the bucket (nothing deletes from the
  vault — intended retention); a payment refunded before its paperwork never gets documents (leg C
  excludes refunded rows); a refunded payment's already-issued documents stay filed.
- **Coded, NOT yet deployed (next deploy, v65):** sweep leg J's `bank_verification_stalled` and
  `payout_followup` queries now exclude refunded rows (the gap `flows/nightly-sweep.md` had recorded
  as a trap), and a refund that CANCELS an in-flight ACH (`pi_cancel`) clears
  `bank_verification_pending_at` in `refund.ts`. **The frontend is NOT deployed** (session end).
- **Wealthbox — planned, not built:** IAG answered that clients enter Wealthbox before a COI is assigned and proposed an Invoice JotForm (which already feeds Wealthbox) to add clients at invoicing time. Jake chose the PORTAL AS THE SOURCE OF TRUTH instead: everyone gets a portal login, staff fill in Start payment (a new client added from inside the form), and the portal pushes the client to Wealthbox (create, or match by email and update). Jake asked IAG whether Olivia should review before sending and what JotForm sends to Wealthbox today; the build is a future chat.

## 2026-09-24 — Chat 16: the payout schedule, IAG's real COIs and clients, and COIs paid by check

- **Money no longer goes out the moment a payment clears** (IAG's request, Jake 2026-09-24). Clearing still
  stamps the waterfall at once, and now stamps a **pay date** with it in the same update
  (`payout_cleared_on`, `payout_due_on`); the COI's revenue share and the legal and administration fees to
  payees wait for that date. **ONE schedule** the admins set: **weekly** (business cleared Monday–Sunday pays
  the following chosen weekday) or **monthly** (business cleared in a month pays on the chosen day of the
  next). It starts **weekly on Friday** so IAG gets weekly repetitions before December, switched to monthly on
  the 15th by them after Q4. **The date is exactly the day named — no weekend or holiday shifting** (Jake:
  "easier and less confusion"); date windows were built, then dropped for one schedule (migration 54). Eastern
  calendar days throughout. Not Due and Via ERT are still
  settled at clearing, because neither moves money. `utils/payout-schedule.ts` holds the arithmetic;
  `flows/payout-schedule.md` is the new flow doc.
- **The gate.** `runRevenueShare` (new step e3) and `runHardCostTransfers` refuse an UNCLAIMED transfer
  before its date or while held, writing nothing (`deferred` / state `scheduled` | `on_hold`); a claim in
  flight and an owed email are never gated. Sweep legs A and H gained a third `.or()` (due and not held,
  or in flight, or owed an email) and order by pay date, so waiting rows can never crowd the 50-row cap.
  Both retry actions refuse a held or not-yet-due transfer and name Pay now / Release instead.
- **The controls, any admin (Jake).** `pay_payout_now` (date to today, hold lifted, `payout_early_by/_at`,
  transfers run at once without force — a double click cannot pay twice); `set_payout_hold` (a reason is
  required; a release keeps a future date or moves to the next pay date strictly after today — "joins the
  next scheduled run"); `load_payout_schedule` / `save_payout_schedule` (whole-schedule save with
  **`preview: true`** listing every waiting payment it would move, then re-dating only payments whose date
  is still ahead, not held, not paid early); `load_payouts` (every owed transfer by pay date with a live
  Stripe payout-account check, the recent changes, and the last 45 days paid). 55 → **60** actions.
- **Every date and every change is recorded** (Jake: "when payments are going, and if changed or edited,
  super clear"). **Migration 51** adds `payout_events`, append-only and deny-all: `scheduled`, `held`,
  `released`, `paid_now`, `redated`, `schedule_changed` (with before/after). **Migration 50** adds
  `payout_schedule` (deny-all; one row in use — the table still allows dated windows, unused) and the
  `client_payments` payout columns. **Migration 54** leaves the one schedule weekly on Friday and logs it.
- **Screens.** A **Payout** card on every payment detail (the date in words, On hold / Due now / Paid, a
  what will be paid, Pay now and Hold/Release behind
  confirmations, the full history); **Accounting → Payouts** (next payout and current schedule up top;
  Upcoming grouped On hold / Due now / by pay date with totals and date notes; Paid; Changes);
  **Automation & Config → Payout Schedule** (plain-English rule, the Payment schedule, Review changes →
  confirm list → save, change log with before/after). Grids and receipts read "Share pays Fri Oct 2" / "On hold".
  New key `wigPayoutsView`, listed in BOTH key lists (#21); back links learn `accounting_payouts`.
- **One vocabulary for money in and money out** (Jake: "ALL DIFFERENT, CONFUSING AND MESSY"). Every grid
  now has a **Payment** pill and a **Payout** pill, the Payout words coming from ONE function
  (`shared/PayoutPill.jsx`) on Accounting → Payments, a client's Payments tab, Tax Strategies, Payouts, the
  receipt detail and the Payout card; Stripe's "Succeeded" reads "Paid". **Sandbox** moved to a small tag
  under the client's name on every grid. The grid's paperwork lines were dropped (the Progress list and Next
  action carry them). Payouts' "Date notes" became **Last change**. **Step owners** follow one rule — System,
  Admin, Client, Provider, or a name — and "IAG" is gone. **Provider records gain a ticked "Revenue received:
  $X" first step**, reversing chat 12's choice to leave it out (Jake: the list read as money from nowhere).
- **The COI revenue share email** now says "today we sent your revenue share for the following payment"
  and gains a "Payment received on `[RECEIVED_DATE]`" row (wording approved by Jake). **Migration 52**
  edits the live body with two anchored `replace()`s and is applied WITH the backend deploy, since the old
  code would print the token raw. The payee fee email already said "today we sent" and is unchanged.
- **The sweep runs three times a morning** (**migration 53**, `0 10,12,14 * * *`), so a pay date over one
  run's 50-row cap still finishes the same morning; every leg is latched, so the extra runs are no-ops.
- **Also:** the hub's stale Backend line (v49 → v51) and the test roster (chat 15's payments and receipt
  are gone) corrected; `anon-probe.ps1` covers 20 tables; `smoke.ps1` gains `load_payouts` and
  `load_payout_schedule` (15 loaders).
- **IAG's real COIs and clients are in** (Jake, from "Finance COI Number System.xlsx"). **Migration 55** adds `members.company` —
  now the PRIMARY name: every COI column shows the firm with the person smaller beneath (`shared/CoiName.jsx`), the COI profile's
  title is the firm, and Add COI / Edit Profile lead with Company — plus `members.coi_manager`. A COI needs a company OR a first
  name; work email is optional (still required before the Stripe setup email). A ONE-TIME DATA LOAD, not a migration, so client
  names stay out of git: 78 COIs at their existing M.T.NNNN numbers (motherships 3–44 created one per independent firm, 99 "IAG
  Internal & Referrals", 2 renamed Innovative Group; "(ERT)"/"(IG)" dropped from firm names; type from the number's digit, so Tim
  Gascy and Searle Heart are Advisors; Monolith Level 0), and 762 clients numbered per COI. Referrer names were matched to COIs
  (Retire Smart → Tax Smart / Evan Marshall, OAS → OASA TAX, Wealth Innovation Group and six one-off sources → Client Referral);
  **16 "VFO Services" clients are held** — not Collective VFO (Jake). The test COIs, clients, payments and receipts were deleted.
  The workbook's Data tab was reviewed: its level ladder, Boxhouse commissions and 831(b) tiers match the portal; its LEOS
  fee-by-offset table, internal staff compensation (advisor, I.S., COI Manager and Curator overrides), COI-to-COI referrals and
  per-firm contact lists are NOT in the portal — future work to scope with IAG.
- **COIs paid by check, without BILL** (IAG item 8; Jake chose the manual route). **Migration 56**:
  `members.payout_method` (`stripe` | `check`), `client_payments.rev_check_number` / `rev_check_recorded_by`,
  the `check_recorded` payout event and the `coi_check_due` bell rule. A check COI's share turns **Check Due**
  on its pay date (no transfer, a bell), and **Record check** (`record_check_payment`, action 61) marks it
  Paid with the check number and drafts the COI email. Payee fees stay on Stripe.
- **The check email says so.** **Migration 57** adds `[PAYOUT_NOTE]` under the share box of the COI email:
  "Your payment was mailed as check #1001 on … Please allow 7–10 business days for it to arrive." — empty
  for Stripe COIs (wording approved by Jake). The `coi_check_due` bell keeps the default audience (the
  payment's tax planner and recipients), Jake's choice: only the people selected are told.
- **Adding a COI** now requires company, first and last name and work email (the form and `add_coi`;
  `update_coi` stays lenient for the imported rows), the **COI Manager** is a pick-list of the managers in
  use plus "Add a new manager…", and the Sandbox checkbox is the last thing on the form.
- **Client Overview** lists only clients with a payment, banded **Action required** (an admin owes the next
  step) / **In progress, nothing to do** / **Completed**; a clicked column header lays the bands aside. The
  server still sends every client, because the Tax Strategies picker reads the same list.
- **Testing** (all on sandbox, all passed): provider receipt and LEOS ACH webhook both SCHEDULE; the sweep pays
  on the date and skips not-due and held rows; release after the date moves to the next run; schedule re-dates
  both ways; Pay now early and already-due; LEOS Pay now sends the share and both payee fees with their emails;
  check recorded early and after an automatic Check Due. The anon check ran in SQL as `set local role anon`
  over all 20 tables (every count 0). A Fable review found one major (Pay now could wipe a hold placed after
  the screen loaded) and three minors, all fixed before deploy. Every test payment was deleted afterwards.
- **Assessed, not built this chat:** a Wealthbox push of new clients (feasible — needs IAG's plan tier and
  an API token). BILL itself was not built: the manual check route above answers item 8.

## 2026-09-22 — Chat 15: IAG rebrand, the Sandbox toggle, fee discounts, and the legal and admin fees paid to payees

- **The portal is the IAG Portal of Innovation Advisory Group.** Every visible "Wealth IG Portal" / "Wealth
  Innovation Group" became "IAG Portal" / "Innovation Advisory Group": the pages, the Connect accounts'
  product description, the invoice and receipt PDFs ("From: Innovation Advisory Group"), the email
  signature (`WIG_SIGNATURE`, name kept), every fallback email body and the `/pay` and `/payout-setup`
  refusals. New artwork — `src/assets/iag-logo-{color,white}.png` (the lockup),
  `iag-mark-{color,white}.png` (the mark), a new `public/favicon.png` — with the old `wig-*` images deleted;
  the portal header shows the FULL lockup at 30px, and `ChevronMotif`, the faint mark on the navy auth panels,
  is the new mark in outline drawn ONCE (Jake: the three nested scales read as a smear). Text the database
  holds is rows, not code, so **migration 45** (`20260922140000_rebrand_iag.sql`) rewrites `email_templates`
  subjects and bodies and `strategies.explainer` in place, longest phrase first and case-sensitive, leaving
  every other word an admin wrote alone. Infrastructure names do not change: `portal.wealthig.com`, the
  wealthig.com addresses, the `--wig-*` tokens, the `wig*` storage keys, `iag-admin-api`, both repo names.
- **The Stripe mode is a per-COI Sandbox toggle; names no longer matter** (Jake). The chat-9 rule — "Test"
  anywhere in the client's or the COI's name means sandbox — is gone. **Migration 44**
  (`20260922130000_coi_sandbox_toggle.sql`) adds `members.sandbox boolean not null default false` and switches
  it ON for the two test COIs, `1.2.9999` and `2.2.9999`, so nothing of theirs changed mode. `modeForCoi(coi)`
  reads only a literal `true`; `modeForNames` is deleted, and `start_client_payment` and
  `create_provider_receipt` stamp `client_payments.sandbox` from the COI alone — a client inherits their COI's
  mode, because the Connect account the share goes to is the COI's. Stamped-on-the-row is unchanged, so
  flipping the toggle moves future payments only. `add_coi` and `update_coi` accept `sandbox` (absent on an
  update means leave it), and **`update_coi` refuses a flip once the COI has a Connect account** (400 "This
  COI already has a Stripe payout account in <mode> mode; the sandbox setting cannot change."), because an
  account lives in one Stripe mode only — which retires GOTCHA #20's rename-orphans-the-account trap for
  anything done inside the portal. Add COI and Edit Profile carry the checkbox (`shared/SandboxToggle.jsx`,
  disabled with the reason when locked); the hero chip, the receipt form's chip and both forms' mode line
  read `isSandboxCoi(member)`. The hub's "PER ENTITY, BY NAME" Stripe paragraph is superseded by this.
- **An optional fee discount on every fee, RECORD ONLY** (Jake). **Migration 46**
  (`20260922150000_fee_discount.sql`) adds `client_payments.discount_amount` / `discount_reason`, NULL both
  when none. The fee typed is still the fee charged or received: the discount says what was knocked off a
  standard price and why, and it never reaches the waterfall, the pool guard, a Stripe amount, a receipt's sum
  check or a document's total. `utils/discount-note.ts` owns both halves — `parseFeeDiscount` (blank or zero
  is no discount and drops the reason; an amount REQUIRES a reason, 500 characters at most), used by
  `start_client_payment` (read after the pool guard) and per row by `create_provider_receipt` ("Row N: …"),
  and `discountNote`, the `[DISCOUNT_NOTE]` sentence ("A fee discount of $X was applied (<reason>). ", the
  reason HTML-escaped, empty without a discount) that migration 46 slots into the five bodies that state a fee
  — request, reminder, confirmation, invoice + receipt, COI revenue share — each `replace()` anchored on the
  fee sentence and guarded against a re-run, with the five fallback constants carrying the token at the same
  spot. The invoice prints "Standard Fee" and "Fee Discount -$X" (reason in italics) above Total Client Fee
  and a muted schedule row; the receipt one "Fee discount -$X (<reason>)" row; every total still states the
  fee charged. The payment and receipt loaders (`load_client_payment`, `load_client_payments`,
  `load_all_payments`, `load_provider_receipt`) carry the pair. Frontend:
  `shared/DiscountFields.jsx` — "+ Add a fee discount" under the fee on every request block (LEOS, the
  Implementation Fee, NBDT) and under every receipt line, compact and full width so the Allocated grid is
  untouched — and the read-outs in `PaymentDetail` (a **Fee discount** field), `ProviderReceiptDetail` (a
  sub-line under Amount) and `PaymentsGrid`. **Decision:** on every strategy, `pass_through` included.
- **Payees: the firms the LEOS and NBDT hard costs are owed to.** **Migration 47**
  (`20260922160000_payees_and_hard_costs.sql`) creates `payees` with RLS and deny-all in the same migration:
  `kind` (`legal_firm | admin_fee`, fixed at creation like a COI's type), `name` (unique on `lower(name)`),
  `contact_name`, `email` (NOT NULL `''`), `sandbox` (the payee's own Stripe mode, `modeForPayee`), `active`,
  `notes`, `stripe_account_id` and the two Connect stamps. It seeds **`GFX`** (live) and **`GFX (Sandbox)`**,
  both `admin_fee`, both with no email yet. `connect_setup_tokens`' CHECK widens to `'coi' | 'payee'` — the
  second kind the 2026-08-28 migration left room for — keyed by the payee's uuid. Four authed actions:
  `load_payees`, `save_payee` (add or edit; never writes `kind` after creation, `stripe_account_id` or the
  stamps; the sandbox lock exactly as `update_coi`), `payee_connect_request` and `payee_connect_status`, the
  payee twins of the COI pair. `connect_setup_link` serves payee tokens, so `/payout-setup` is the same page;
  the Stripe half of both status actions moved into `utils/connect-status.ts` (`readConnectStatus`, same six
  statuses; `connectAccountPayable`, the sweep's test), and **sweep leg F** reminds an ACTIVE payee once, on
  `payees.connect_reminder_sent_at`, after the COIs. **Migration 48**
  (`20260922170000_payee_connect_emails.sql`) gives payees their own pair, `COI_PAYOUT` /
  `payee_connect_setup` and `payee_connect_reminder`, in wording Jake approved in chat — fee payments, the
  firm's EIN and a representative's details, where the COI pair promises revenue share and asks for an SSN —
  with fallbacks in `actions/payees/connect-request.ts` and `actions/members/connect-reminder-email.ts`.
  Frontend: **Automation & Config → Payees** (`PayeesPanel.jsx`: a list, a detail that replaces the header,
  an Add form), the Connect card lifted to `shared/StripeConnectCard.jsx` and shared with the COI profile, and
  `wigPayeeSelected` in BOTH key lists (#21) — thirteen keys. `scripts/smoke.ps1` gains `load_payees`:
  thirteen loaders. **Decision:** Payees live under Automation & Config.
- **The legal letter and the admin fee are paid by Stripe transfer, after the COI's share.**
  `start_client_payment` takes `legal_fee_payee_id` — REQUIRED on LEOS unless the letter is waived and always
  on NBDT, a `legal_firm`, active, and in THIS payment's mode — and resolves `admin_fee_payee_id` itself on
  LEOS: the one active `admin_fee` payee in the payment's mode, NULL when there is none (the step stays a
  manual tick), 400 when there are two. Both land on the row (FK `payees`, ON DELETE SET NULL) beside
  `{cost}_paid`, `_transfer_id`, `_idempotency_key` and `_paid_at` for each cost. **Decision:** NBDT's attorney
  fee shares the legal-firm dropdown rather than a kind of its own — the attorney on the trust is the law firm
  writing the letter, and the fee sits on the same `legal_fee_amount` column. The new
  `actions/payments/hard-costs.ts` `runHardCostTransfers` runs in `chainRevenueShare` straight after
  `runRevenueShare`, reading both amounts off the waterfall that run stamped: the payee's mode and a live
  `connectAccountPayable` check first (`Awaiting Payout Account` + the `hard_cost_held` bell when not payable;
  `Failed` + `hard_cost_failed` on a mode mismatch or an unreadable account), then a claim that matches the
  **EXACT** state it read, never a list (new **GOTCHA #28**), writing `processing` and a per-attempt key
  `hardcost-<cost>-<payment>-<ms>`; a forced resume from `processing` skips the pre-checks and reuses the
  stored key. The transfer carries `source_transaction` = the client's charge and `pipeline=HARD_COST`
  metadata; success writes `succeeded`, the transfer id, `_paid_at` AND `{cost}_done` / `_done_at`, so
  done-ness is one column for a tick or a transfer; a refusal is `Failed` + the bell; a Stripe
  `idempotency_error` keeps the claim and bells "needs checking". `retry_hard_cost` (`{ payment_id, cost }`,
  always `force`) is the step's Retry, and **sweep leg H** runs right after leg A, before the Gmail probe.
  `update_payment_step` now refuses `legal_fee` / `admin_fee` on a row that names a payee (400 "This fee is
  paid by Stripe transfer — retry it from the step instead of ticking it."); the ERT `processing_fee` and
  `ert_share` stay manual ticks. Steps carry `transfer_state` and `payee_name` (`buildPaymentSteps(row,
  payees?)`, the detail loader passing the names), with state-driven actions. Frontend: the **Legal firm**
  select on LEOS (with the letter) and NBDT, filtered to active firms in the COI's mode; on the fee steps a
  state pill and **Retry** (Failed or Held) instead of a checkbox; the payee names and transfer ids in
  Details. The two bells — area Payment, sort 50 and 60 — make **nine** notification rules.
- **Each paid fee sends its payee a confirmation** (Jake; wording approved in chat). **Migration 49**
  (`20260922180000_payee_fee_email.sql`) adds `legal_fee_email_sent_at` / `admin_fee_email_sent_at` and the
  template `COI_PAYOUT` / `payee_fee_paid` — the COI revenue share email's layout, reworded ("Fee payment
  confirmation", "Your fee payment $X", `[FEE_TYPE]` = Legal Opinion Letter / Attorney Fee / Administration
  Fee), deliberately WITHOUT the client's total fee or the discount, since neither changes what a payee is
  owed. `hard-costs.ts` drafts it once per fee right after that fee's transfer succeeds, latched on the stamp,
  which is written only after Gmail accepts; a fee paid with its confirmation undrafted (Gmail down) is
  offered again by sweep leg H and accepted by `retry_hard_cost`. A "Draft email" button for that case was
  built and then REMOVED at Jake's call as out of place — the sweep finishes it, and the failure paths get
  their own pass in a later chat. The fallback constant is byte-identical to the seeded body.
- **The COI revenue share double-pay race is closed** (found by the chat-15 docs pass and Fable's review;
  discharges the WATCH line the docs pass had added). `revenue-share.ts` claimed `rev_paid` from a LIST of
  states under `force`, so a Retry and sweep leg A both starting from `Failed` could each claim and transfer
  under two keys; and a non-forced run that read another run's `processing` could write Held or Failed over
  it, so the live run's success write missed and a later retry paid again. Now: a non-forced run that reads
  `processing` stops without writing; the claim matches the exact state read (plus the stored key on a
  resume); a forced resume skips the live account check so its key is never dropped; a Stripe
  `idempotency_error` keeps the claim with a "needs checking" bell instead of going to `Failed`; and every
  post-claim write matches the run's own key. GOTCHA #28 records the shape.
- **Two UI corrections from the click-test.** A LOCKED Sandbox toggle draws its own solid blue box with a
  white tick (a disabled native checkbox read as unticked); the auth-panel motif draws the new mark once.
- **Click-tested by Jake, all PASS** on v51 (smoke 13/13): the rebrand, the toggle, payee onboarding in
  sandbox, a LEOS payment with a discount paying both fees by transfer against the client's charge (and both
  confirmations), the held-then-Retry path on an unonboarded firm, NBDT's 60% attorney fee by transfer, a
  receipt-line discount, and the manual ticks that remain.
- **Counts.** Actions **54** table entries (6 public + 48 authed) + `admin_login` = **55**; migrations
  **49**; tables **18**; notification rules **9**; email templates **10**; smoke loaders **13**; sessionStorage
  keys **13**; the function **96** `.ts` files; live **v51**. No SECURITY INVARIANT changed: `payees` shipped
  RLS + deny-all in its own migration and the advisor was green after each of 44–49.
- **The anon probe could not be run from Claude's shells.** The auto-mode classifier refused DERIVE #8's
  anon-key REST reads from both the Bash and the PowerShell tool; Jake ran it by hand. The probe is now one
  script, `scripts/anon-probe.ps1` in the backend (PowerShell 5.1; the key from `$env:IAG_ANON_KEY`; all 18
  tables; `Content-Range` per table and PASS / STOP), and DERIVE #8 names it. New **GOTCHA #29**. The re-run
  over all 18 tables, `payees` included, is OWED.

## 2026-09-22 — Chat 14: Film Deduction, R&D Credits, Oil & Gas and Closehaul (hourly_rate, event_pct)

- **Four strategies off Jake's PDFs, all PROVIDER-funded, and two of them need a model of their own.** Every one
  arrives as a provider receipt on the pipeline chat 11 built — no new table, no new column, no RLS change, no new
  action (the count stays 50). **Film Deduction** (`FILM`) and **R&D Credits** (`RD_CREDITS`) are ERT paying Wealth IG
  a revenue share per engagement, the amount on the receipt row IS the pool, so they are `pass_through` beside Cost
  Segregation and brought no arithmetic. **Oil & Gas** (`OIL_GAS`) is priced on a COUNT: ERT (Tracy Miller) supplies
  the client's chargeable hours and pays them at $450, three hours being $1,350. `contribution_pct` would have meant
  typing hours into a dollar box and calling $450 a percentage, and `pass_through` would have thrown away the one fact
  ERT reports, so it is the new model **`hourly_rate`** (`rules = {"hourly_rate": 450, "excluded_motherships": [1]}`,
  the row storing `strategy_inputs.chargeable_hours`, contribution NULL, expected = hours × rate). **Closehaul**
  (`CLOSEHAUL`) is one strategy with two events, two percentages and two DIFFERENT bases — Loan, 2% of the loan
  amount; Capital gains event, 20% of the interest fee — which one `pool_pct` cannot hold, so it is the new model
  **`event_pct`** (`rules.events: [{key, label, pct, base_label}]`, an editable list like Boxhouse's box sizes; the
  typed base is the row's `contribution_amount`, expected = base × the event's pct). Migration 42
  (`20260922100000_ert_provider_and_closehaul_strategies.sql`, its header stating each decision below) widens
  `strategies_model_check` to NINE and seeds all four ACTIVE with numbered explainers, `on conflict (key) do nothing`;
  `utils/strategy-models.ts` lists nine. `strategies` now holds eleven active rows. None of the four bills an
  implementation fee, so `implementation_fee_amount` is 0 on every row they raise.
- **`rules.excluded_motherships` is now read on PROVIDER rows, FIRST, and lands on Not Due rather than a $0 Via
  ERT.** On Film Deduction, R&D Credits and Oil & Gas ERT is THE PAYER and pays an ERT-affiliated COI directly; this
  portal owes them nothing. A Path A (`affiliated_via_ert` true) would be the wrong shape: it would work out a share,
  record it as `Via ERT` and put a "Paid by ERT" tick in front of an admin for money that is not part of this split.
  So all three list ERT (mothership 1) on the same list the Implementation Fee has carried since chat 12, with
  `affiliated_via_ert` false and `affiliated_share_pct` seeded 0 because nothing reads it. `computeProviderWaterfall`
  — and `computeProviderPreview`, line for line — decides `excluded` before anything else and lets it win:
  `affiliated` can never be true for an excluded COI, their `coi_share_pct` is 0, and the row lands on the existing
  `Not Due` state exactly as on the Implementation Fee. Cost Segregation's rules are still `{}`, which matches
  nothing, so its behaviour is unchanged: every COI on the ladder, by transfer.
- **Closehaul has a Path A, because Closehaul and not ERT is the payer.** ERT is not already paying those COIs
  outside the split, so it has to be handed their share: `affiliated_via_ert` true, `affiliated_share_pct` 60, a
  `Via ERT` row and the "Paid by ERT" tick, exactly as on Boxhouse, NBDT and DCD. Everyone else is on the
  0/20/30/40/50 ladder.
- **`save_strategy` validates the list in ONE place, and requires it.** A shared `validateExcludedMotherships`
  replaces the copy `client_fee_pool` had inline (0 to 20 entries, each checked against `motherships`, deduped and
  sorted), and the array is REQUIRED — never defaulted — on `pass_through`, `client_fee_pool` and `hourly_rate`,
  because "excludes nobody" and "forgot the list" must not look the same: the second, read as the first, would start
  paying ERT-affiliated COIs where ERT already pays them. Cost Segregation's edit form therefore now sends `[]`, and a
  `pass_through` row's rules are no longer `{}` by definition. `hourly_rate` must be greater than 0 (400 "Hourly rate
  must be a number greater than 0."): a zero rate prices every row at nothing and the receipt refuses every client.
  `event_pct` takes 1 to 10 events, each key lowercase letters, numbers and underscores and unique, the label and the
  `base_label` non-empty and at most 40 characters, the pct 0 to 100.
- **The row snapshots its event off the RULES, `base_label` included.** `resolveProviderInputs` gains two branches.
  `hourly_rate` parses `chargeable_hours` as a count, not money — part hours are real, zero is refused ("A valid
  number of chargeable hours is required.") — and stores it alone; the rate stays on the strategy. `event_pct`
  matches `event_key` against the rules ("Choose the event type."), parses the base as money with a refusal that
  names it ("A valid loan amount is required."), and stores `{event_key, event_label, base_label}` copied from the
  rules, never the body, exactly as a box size's label is. `base_label` rides along because the row is all the detail
  screen and the Basis column see: they must say "Loan amount", and renaming an event on the strategy must not
  rewrite what a recorded payment says.
- **The frontend.** `StrategyInputs` asks **Chargeable hours** on Oil & Gas, and on Closehaul an **Event** select
  plus an amount box labelled by the chosen event's `base_label`; the receipt form's "Expected $X" hint works for both
  (`computeProviderPreview` gained both branches). On `TaxStrategiesPanel` the pass-through card is now GENERIC —
  `passThroughSteps` opens "ERT pays per engagement", true of Cost Segregation, Film Deduction and R&D Credits alike —
  with the excluded motherships as chips named by MOTHERSHIP (a number the roster lacks shows as `#n` rather than
  vanishing) and the sentence about them only on a card that has any; `hourlyRateSteps` works the rate through once
  off the rule; `eventPctSteps` shows each event as a chip ("2% of Loan amount") above the Path A step. The ERT
  callout gains a FOURTH mode, `ert_pays`, for a provider strategy whose exclusion list contains ERT. Three edit forms
  — `EditPassThrough`, `EditHourlyRate` and the Implementation Fee's `EditClientFeePool` — share one
  `ExcludedMothershipsPicker`; `EditEventPct` is an events table (key, label, percentage, taken of; up to ten, the
  last never removable) over the ERT-affiliated share. `PaymentDetail` shows "Chargeable hours", or "Event" plus the
  amount under its `base_label`, and hides the implementation-fee field on both; `basisText` in `PaymentsGrid` and
  `ProviderReceiptDetail` prints "2.5 hrs" or "Loan $100,000.00".
- **A fresh worktree could not build: `@sentry/react` was missing from the node_modules it borrowed.** `npm run
  build` in this chat's frontend worktree failed with `Rollup failed to resolve import "@sentry/react"`. The worktree
  had no `node_modules` of its own, so resolution walked up to `C:\iag-react\node_modules`, which predates the Sentry
  wiring and has no `@sentry` directory at all — while `package.json` and `package-lock.json` both list it. The fix
  was `npm ci --no-audit --no-fund` INSIDE the worktree (`node_modules` is gitignored; the lockfile is untouched),
  after which the build passes. The same failure awaits `npm run dev` and `npm run deploy` from any checkout whose
  `node_modules` predates Sentry, the main checkout's included until it is reinstalled. New **GOTCHA #27**.
- **The `revenue_received` bell rule's description named only Boxhouse, 831(b) and DCD.** Found in the click-through:
  the Notification Editor showed an admin a list five strategies short. Migration 43
  (`20260922110000_revenue_received_rule_description.sql`) rewrites it to name the pipeline rather than its members
  ("the clearing event for every provider-funded strategy"); key, audience and enabled flag untouched. The bell itself
  goes to the row's tax planner and payment recipients only, so a receipt line that names nobody raises none, by design.
- **Click-tested by Jake on 2026-09-22 against v49**, both test COIs, all thirteen steps: the four cards, callouts and
  explainers; rule edits on Oil & Gas (rate), Closehaul (events), Cost Segregation (an empty save with the new required
  list) and Film Deduction (removing and re-adding ERT flips the callout); one receipt per strategy — Film Deduction and
  Oil & Gas leaving the ERT-affiliated COI `Not Due` and paying the Level 3 COI 40% by transfer, Closehaul's Loan row on
  Path A at 60% (`Via ERT`, then the "Paid by ERT" tick) beside a Capital gains row on the ladder; the payment detail and
  Basis columns ("3 hrs", "Loan $100,000.00"); and the `revenue_received` bell once a row names a tax planner. Backend
  **v49** deployed for the test. Superseded and recorded here: v48 as the live version; the hub's DERIVE rows stamped
  2026-09-17; its OWED line listing the NBDT payments alone as the test data (now chat 13's two plus chat 14's seven rows
  under four receipts); and the smoke line's "12/12 PASS on v48" as the latest run, v49's being owed at wrap-up.
- **Both session prompts changed.** `SESSION_STARTER.md` step 5 runs `npm ci` in the fresh frontend worktree before
  `npm run dev`, and `SESSION_WRAPUP.md` deploys the frontend from that worktree, both for GOTCHA #27.
- **Shipped and cleaned up.** Smoke 12/12 PASS on v49 (Jake); the frontend deployed from the chat worktree. Then, at
  Jake's request, the test PIPELINE was wiped: all ten `client_payments` (chat 13's three, chat 14's seven), the four
  receipts and their three notifications. The roster stays for future testing — three clients, two COIs, the Test
  Mothership — and so do all twenty `document_numbers` rows, which the registry never gives back. Deleting a test client
  would CASCADE its number rows away and restart the invoice run, which is why the roster was kept (Jake's choice).
  Superseded: the hub's OWED test-data line and "v49's run OWED".

## 2026-09-17 — Chat 13: the Nevada Bank Dynasty Trust (fee_pct_waterfall)

- **A SEVENTH model, because the fee has exactly ONE cost under it and it is a percentage.** Jake's PDF ("Understanding
  Revenue Share for the Nevada Bank Dynasty Trust") describes a fee structure "exactly like LEOS" and then an arithmetic
  neither existing client-funded model can hold: the attorney takes 60% OF THE CLIENT'S FEE and what is left is the pool.
  `fee_waterfall` is wrong because there is no offset for an administration fee to be a percentage OF and no opinion letter
  to waive; `client_fee_pool` is wrong because a cost genuinely does come off the fee first. So `NBDT` ("Nevada Bank Dynasty
  Trust", `funded_by = 'client'`, `affiliated_via_ert`, `affiliated_share_pct` 60, `rules = {"attorney_fee_pct": 60}`, the
  0/20/30/40/50 ladder) ships as model **`fee_pct_waterfall`**, seeded ACTIVE by migration 41
  (`20260917100000_nbdt_strategy.sql`), which widens `strategies_model_check` to seven. No new table, no new column, no RLS
  change, no new action — the count stays 50.
- **The arithmetic, and the first Path A that reads BOTH flags.** `computeWaterfall`'s new branch stamps
  `legal_fee_amount = round2(fee × attorney_fee_pct / 100)` and `available_pool = round2(fee − legal)`, with
  `admin_fee_amount`, `processing_pct` and `processing_fee_amount` **0** — zero rather than absent, so the screen can total
  them. Path A fires on `mothership_number === 1` **AND** the strategy's `affiliated_via_ert`, unlike the LEOS branch, which
  reads the mothership alone and was safe doing so while LEOS was the only client-funded shape: the PDF pays an
  ERT-affiliated COI through ERT at 60% of the POOL (`coi_paid_via_ert`, `rev_paid` = `Via ERT`, the manual `ert_share` tick
  the completion), while the Implementation Fee has no Path A at all — the column is the only thing telling the two apart,
  and `StrategyRules` gained it. Everyone else is on the ladder by transfer. `save_strategy` validates `attorney_fee_pct` as
  a 0-to-100 percentage (400 "Attorney fee must be a percentage between 0 and 100."), `affiliated_share_pct` through the
  existing affiliated block.
- **The attorney fee rides the LEGAL column, and the hard-cost block becomes ONE step.** It is stamped on the existing
  `legal_fee_amount` rather than a column of its own: it is the same kind of figure, a legal cost settled outside the portal,
  and two legal lines on one payment could disagree. `buildPaymentSteps` spreads a single step where LEOS has three — key
  `legal_fee` (already whitelisted in `update_payment_step`), label "Attorney fee paid", action "Pay attorney fee", manual,
  amount off that column — and `admin_fee` and `processing_fee` are **ABSENT** by standing rule 7. `start_client_payment`
  groups the model with `client_fee_pool` behind one `feeOnly` flag (`offset_amount` NULL, `legal_fee_waived` false, only
  `total_fee` read); `ClientPaymentForm` asks ONE **Fee amount** over a `FeePctWaterfallPreview`
  (`computeFeePctWaterfallPreview`); `TaxStrategiesPanel` renders the strategy in five steps with the level chips, the
  via-ERT callout and `EditFeePctWaterfall` for the attorney percentage and the ERT share; `PaymentDetail` hides "Offset
  amount" and shows **Attorney fee**.
- **Three product decisions taken straight off the PDF.** **ACH only** — `accepts_card` stays false, `pay_link_checkout`
  consults `body.method` on `client_fee_pool` and nowhere else, and `[PAYMENT_METHODS_NOTE]` prints the bank-only sentence.
  **The attorney fee is never waivable**: the opinion-letter waiver is LEOS's, and this trust always pays its attorney, so
  no waiver reaches the model and the step is never greyed. **No ERT processing fee**: the PDF takes internal shares out of
  the Net Profit Pool and names no percentage for ERT off the top, so that line stamps zero. Everything else is LEOS's
  pipeline untouched — "Nevada Bank Dynasty Trust Client Fee" on the documents, the same checkout, booking, invoice and
  receipt, revenue share, sweep, bell and Payments list under the strategy's card.
- **The backend deploy became one PowerShell command, because the caller rule was never about PowerShell.** Running the
  documented invocation from the terminal tab inside the Claude desktop app reproduced GOTCHA #24 exactly — `dirname:
  command not found`, then `fatal: not a git repository` — from a caller #24 had cleared: a real PowerShell. The cause is
  the same either way: `bash.exe` resolves by absolute path while `dirname`, `find` and `git` sit in `usr\bin` and
  `mingw64\bin` beside it and are found only via PATH, which that tab does not carry. `scripts/deploy.ps1` in the backend
  repo prepends both directories and hands `scripts/deploy-function.sh` to the same scoop binary from the repo root, so
  `.\scripts\deploy.ps1` now works from a console OR the app's terminal tab; Jake deployed v48 with it. Nothing else moved
  — same multipart upload (#13), same gitignored `.mcp.json` token, never printed, and the `supabase` CLI still untouched.
  From a Claude session the Bash tool remains the way. New **GOTCHA #26**, cross-referencing #15 and #24; the hub's curated
  line is now #5/#13/#15/#24/#26. Superseded: the hub's old "from a real PowerShell console, the scoop binary" phrasing,
  which was right about the binary and wrong about what made it work.
- **Client Overview merged Client # and Name into ONE Client column.** "Nevada Bank Dynasty Trust" in the Strategy column
  pushed the nine-column grid past the 1180px panel and produced a horizontal scrollbar, which standing rule 4 forbids. The
  fix follows the COI column's own pattern rather than truncating a name: the client name as the link with its number under
  it, one cell, eight columns (`ClientOverviewPanel.jsx`, with `Skeleton.jsx` dropped to match). Both names stay links —
  rule 2 is untouched, each is still a shortcut PAST the row's own destination.
- **Chat 12's pending restamp PR is folded in here.** `docs/chat-12-restamp` never merged, so the hub's DERIVE rows still
  read chat 11's values. Rows 2 and 3 take that PR's still-true lines — `live-12-cost-seg-impl-fee` and
  `backend-good-2026-09-15-v46`, both (v: 2026-09-15), which ARE the current tags until chat 13's are stamped — while row 1
  goes past it to **48** (v: 2026-09-17) and the Backend bullet to v48 with 12/12 smoke PASS on v48. That PR is superseded
  and can be closed. Superseded and recorded here: v45/v46, `live-11-provider-receipts`, `backend-good-2026-09-11-v43`, and
  the smoke line's "12/12 PASS on v45; v46 differs by one loader line".
- **The test pipeline is NOT empty any more, and the hub said it was.** Chat 13's click-through left two sandbox NBDT
  `client_payments` in the DB — `1.2.9999-001` on Path A (Via ERT, the `ert_share` tick) and `2.2.9999-001` on Path B (the
  ladder, by transfer) — both cleared and stamped, with one sandbox Stripe transfer and the Gmail drafts behind them. The
  hub's OWED bullet had said the test payments were gone as of 2026-09-15; they stay until Jake deletes them before
  go-live, alongside the test roster that bullet already tracked.

## 2026-09-15 — Chat 12: Cost Segregation and the Implementation Fee (card payments, absent steps)

- **Two strategies, and the two shapes the four existing models could not describe.** Paul Latham's PDFs added
  Cost Segregation and the Implementation Fee. **Cost Segregation** is a provider receipt like Boxhouse — ERT pays
  Wealth IG a fee per study — with nothing to derive the pool FROM: the amount typed on the receipt row IS the pool,
  so the row asks no inputs at all (`StrategyInputs` renders nothing, the receipt form drops the inputs column and
  the "Expected" hint, `resolveProviderInputs` takes the row amount as a fourth argument). That is model
  `pass_through`. **The Implementation Fee is client-funded through the portal by pay link exactly like LEOS and
  then none of LEOS's arithmetic applies**: no offset, no administration fee, no legal opinion letter, no ERT
  processing fee — the fee the client pays IS the pool. That is model `client_fee_pool`, and it is the case
  `20260909130000` anticipated when it kept `funded_by` and `model` as separate columns: billed here, and nothing
  like LEOS underneath. Migration 38 (`20260915100000_cost_seg_and_implementation_fee.sql`) widens the model CHECK
  to six, seeds both rows ACTIVE with numbered explainers, and adds two nullable columns to `client_payments`:
  **`strategy_model`**, a snapshot like `funded_by` (the step machine sees only the row) backfilled from each row's
  strategy, and **`card_processing_fee`**, the client's card fee, NULL unless a card was booked.
- **Who pays an ERT-affiliated COI, decided from the PDFs.** 831(b)'s sheet carries an explicit "IAG pays ERT COIs
  directly"; the Cost Segregation sheet names no ERT percentage and no exception, and ERT is the payer, so handing
  their share back to ERT would be circular. Cost Segregation therefore joins 831(b) as the strategies where this
  portal pays an ERT-affiliated COI on the ladder by transfer (`affiliated_via_ert` false). The Implementation Fee
  pays them NOTHING: the sheet says ERT, Tax Hive and DDP are not paid on implementation fees, so
  `rules.excluded_motherships` (ERT seeded; a dropdown of every mothership plus removable chips in the edit form,
  each number validated against `motherships` by `save_strategy`) makes a COI under any of them 0% — which lands on
  the existing `Not Due` state rather than inventing one. Tax Hive and DDP get ticked the day they exist as
  motherships. The ERT callout on the strategy card grew a third variant for it.
- **A card, for the first time — copied from VFO's accountant pay page.** The Implementation Fee sheet deducts 2.9%
  for a card; Jake's call was VFO's mechanics instead: the CLIENT pays the card fee, grossed up
  `(fee + 0.30) / (1 - 0.029)` at checkout so Wealth IG nets the whole fee, and nothing comes off the pool. So
  `/pay` offers ACH and, ONLY when `load_pay_link` answers `accepts_card` (a `client_fee_pool` strategy), a
  Credit/Debit Card option with the fee on its own line; `pay_link_checkout` honours `body.method` only on that
  model — LEOS stays ACH-only, a payload field cannot grow it a card — and mints a card session without the
  `us_bank_account` verification option Stripe would refuse. `book-client-payment.ts` reads `amount_received` off
  the PaymentIntent and stamps `card_processing_fee` as the settled charge minus the fee, clamped at zero, on a card
  only. The invoice prints VFO's "Card Processing Fee (2.9% + $0.30)" row and a "Total Charged" band when one was
  taken; the receipt prints the Card Fee Breakdown box; with no card fee both documents are byte-identical to before.
  `utils/fee-label.ts` keeps "Implementation Fee Client Fee" off every document, the pay page and the Stripe line.
- **A card gets no confirmation email, and that is VFO's rule carried over whole.** The "we have received your
  payment" email is for money still in flight. A booking that lands `succeeded` on the spot — a card at checkout, or
  a `payment_intent.succeeded` that beat its checkout event — is stamped `confirmation_status` **`Not Needed`**, the
  column's third value, and the instant invoice and receipt ARE its confirmation. An ACH still books `processing`
  with "Confirmation Needed" and gets the email. `draftPaymentConfirmation` and `resend_payment_email` refuse a
  `Not Needed` row outright ("No confirmation email is sent on a payment that settled on booking: the invoice and
  receipt are the confirmation."), `force` included; sweep leg B excludes it by construction; the detail screen
  hides the Resend confirmation button. The first cut had the confirmation carry `[CARD_FEE_TEXT]` and
  `[PROCESSING_TIME]` tokens for a card; those were reverted the same day once Jake chose VFO's rule.
- **A step a payment NEVER HAD is absent, not greyed (Jake, after the first card click-through).** The first cut
  greyed the three hard-cost steps on an Implementation Fee and the confirmation step on a card with a note each.
  Jake's rule: greyed-with-a-reason is for a step the pipeline HAS and this row lost along the way — a waived letter,
  a share never due — not for a stage that was never part of the journey. `buildPaymentSteps` now spreads the three
  hard costs into the list only off `client_fee_pool`, and the confirmation step only off `Not Needed`; the money
  steps still total to the fee because an absent step carries no amount. Standing UI rule 7 in the hub.
- **Four emails reworded, in VFO's voice.** The request and reminder templates promised "bank transfer"; both now
  carry one `[PAYMENT_METHODS_NOTE]` token (`utils/payment-methods-note.ts`) that names bank AND card, with the card
  fee, on a `client_fee_pool` strategy and bank only everywhere else — one row per template, the strategy deciding
  the sentence (migration 39, `20260915110000_payment_email_methods_note.sql`). The confirmation and the
  invoice-and-receipt emails dropped the document numbers and the account digits from the sentence, the way VFO's
  own seeds read: thank you, what arrived, what follows (migration 40, `20260915120000_client_email_wording.sql`).
  The senders' fallback copy mirrors every row.
- **Every client-funded strategy's card lists its Payments (Jake, mid-test).** The twin of the provider cards'
  Receipts: `StrategyPayments` puts the shared `PaymentsGrid` under LEOS and the Implementation Fee, over
  `load_all_payments` filtered by `strategy_key`, the row opening the payment inside its COI with a one-click trip
  back to the tab. `PaymentsGrid.basisText` prints a dash where nothing was measured (no offset on a fee-pool row,
  no contribution on a pass-through row) rather than "$—".
- **Click-tested by Jake on 2026-09-15 against v44 then v45**, both test COIs: a Cost Segregation receipt paying
  the ERT-affiliated COI by transfer; two Implementation Fees by card (gross-up $30.18 on $1,000, no confirmation,
  documents carrying the fee row, steps absent); one by ACH on the ERT-affiliated COI (confirmation drafted in the
  new wording, COI `Not Due` at 0%, $500 net); a LEOS request whose pay page still offered ACH only and whose draft
  carried the bank-only sentence; the grids' dashes. Every test payment, receipt and notification was then deleted;
  the roster and the fourteen detached `document_numbers` rows stay (hub OWED).
- **Discharged from OWED:** the obsolete `docs/chat-7-restamp` PR note (closed). **Added:** a live card gross-up
  has never run, beside the name rule's live branch. The smoke gate passed 12/12 on v45.

## 2026-09-11 — Chat 11: lump-sum provider receipts

- **A provider pays ONE transfer for several clients, and now the portal records that transfer.**
  Boxhouse, SRA and the DCD strategy each settle a batch — one bank line, one reference, a handful of
  clients — and what an admin is holding when they sit down is exactly that. Chat 10 gave those
  strategies a revenue record per client and an action to clear each one, which meant the same money
  took two gestures per client and **the one figure that actually arrived was never written down
  anywhere as itself**: reconciling a bank line against the portal was adding rows up by hand, and a
  half-paid batch looked identical to a fully paid one. So the shape was inverted. The lump sum is a
  **receipt** — new table `provider_receipts` (`id`, `strategy_key` FK, `amount_received` with a
  `> 0` check, `reference`, `notes`, `received_at`, `recorded_by`, `created_at`) — and the client
  records are its SPLIT, linked by a nullable `client_payments.receipt_id`. That link is what makes
  the money auditable in both directions, from a receipt to the clients it covered and from a client's
  record back to the transfer that paid it, which is the whole point of the table. Deny-all RLS ships
  in the same migration (`20260910120000_provider_receipts.sql`, the 37th), and the anon probe covers
  seventeen tables now.
- **A row is BORN RECEIVED, which is why `mark_revenue_received` no longer exists.** Every
  `client_payments` row `create_provider_receipt` inserts carries its `revenue_received` stamp from
  the first instant, because the money is already here — the receipt IS the clearing event. That
  retires the action outright: `mark_revenue_received` existed to add a stamp to a row raised BEFORE
  the money came, and a row raised by a receipt has never been in that state. Nothing below the pool
  had to change to make this work, and that is the best evidence the shape was right —
  `revenue-share.ts` already reads `revenue_received_at != null` as "cleared" on a provider row, so
  these rows are cleared the moment they exist, and the waterfall, Path A, the transfer, the hold, the
  failure, the retry and the COI's email are all untouched. The provider branch of
  `start_client_payment` went with it: that action now answers 400 "Boxhouse, 831(b) and DCD are
  recorded as provider receipts from the Tax Strategies tab.", because a per-client record raised on
  its own would be half of a split nobody could reconcile against the transfer that paid it. Its LEOS
  branch is unchanged. The per-model input validation was not deleted but LIFTED — verbatim, every
  error string included — into the pure helper `utils/provider-record-inputs.ts`, because a receipt
  runs it once per row inside a loop that has not written anything yet: it may not touch the database
  and it must be able to fail without leaving anything behind.
- **The sum rule is the one new business rule, and it lives in the action because it is a fact about
  a SET of rows.** The client amounts must add up to the money that arrived, to within half a cent —
  `|Σ rows − amount_received| < 0.005`, else 400 "The client amounts must add up to the payment
  received." Each row's COI share is computed off ITS amount and the total is what the bank says, so a
  split that does not add up is a typo whose cost lands on the COIs it would pay. Half a cent rather
  than an exact comparison because both sides are money rounded to cents and `===` would refuse a
  split that is right. It cannot be a CHECK constraint: the rows do not exist as a set at insert time,
  so the table's own constraint is only that a receipt is money at all.
- **Two statements, and a compensating delete is what makes them safe.** The receipt goes in first
  because the rows need its id, so there is a window where a receipt exists with nothing under it; if
  the rows insert fails the receipt is deleted and the admin gets a 500. That delete is safe
  **precisely because nothing has been paid at that point** — no notification, no transfer, no email —
  and every side effect was deliberately placed after both statements land. The new ids are then
  matched back to their prepared rows **by `client_id`, once**, because `.select()` on an insert does
  not promise the order rows were sent in and a share paid against the wrong row is a COI paid the
  wrong amount; the same client may legitimately appear TWICE on one receipt (two boxes, two records),
  so the rows are not deduped and each prepared row claims one id in order.
- **Then, per row and strictly sequentially: the bell, then the share, in process.** `revenue_received`
  now fires from `receipts/create.ts` **once per client row** rather than once per press — a bell is
  about one client's record, not about a transfer — and `runRevenueShare` is chained immediately
  after it, never throwing, exactly as the Stripe webhook chains it on a client payment clearing.
  Sequential and never parallel: each one is a Stripe transfer and a Gmail draft, and firing fifty at
  once is how a rate limit turns into fifty held shares. **A refused transfer is still a 200** with
  `error` on that row — the money arrived, the records are right, and the refusal is a fact about ONE
  COI's payout for the retry button to finish; failing the whole press would leave the admin believing
  nothing was recorded. And **a timeout mid-run self-heals**: what it leaves behind is rows that are
  cleared with their share unfinished, which is precisely the shape sweep leg A exists to pick up, so
  a half-finished press costs a night rather than a reconciliation. The form allows for the same wall
  clock on its side with `callApi(…, { timeoutMs: 90000 })` — a clock, not a retry, since writes are
  never retried.
- **The planner and the recipients are asked PER CLIENT ROW (Jake, 2026-09-10).** The first cut asked
  once for the whole receipt, which was the wrong shape: the receipt is one transfer, but the records
  under it are separate pieces of work owned by different people, and one list applied to the press
  put admins on records they had not chosen and gave a client's record a planner who does not work it.
  So every line carries its own tax planner and its own recipient chips, exactly as a payment raised
  on that client alone would. The roster is read ONCE for the whole press and only if some row named
  somebody — fifty rows must not be fifty directory reads — and every address is resolved against it
  in code before anything is written, lowercased and trimmed, never `.ilike()` (GOTCHA #8), with an
  unknown one answering 400 "Row N: Unknown admin: …" so the admin can fix it on the form in front of
  them. A row with no `recipient_emails` array names NOBODY, the same rule chat 9 settled. Every
  refusal in the action is prefixed `Row N: `, and the form outlines that line in red.
- **Every payment in the portal now starts on the Tax Strategies tab.** "Start payment" sits beside
  every ACTIVE strategy, because an admin arrives holding the STRATEGY rather than the client — that
  is true of a provider's batch by definition, and it turned out to be true of a LEOS request too. A
  provider strategy opens `ProviderReceiptForm`; LEOS opens the same `ClientPaymentForm` as ever with
  a `ClientPicker` as question 1 and the strategy fixed by the hero above it. The client's Payments
  tab lost **Start New Payment** entirely and is tracking only, which removes the one place two
  different kinds of record could have been raised from two different screens.
- **The receipt form is VFO's Specialist Payment Input mechanics on Jake's spec.** From VFO
  (standing rule 3): one `grid` string driving every row and the totals so the columns cannot drift,
  stable line ids from a module counter rather than array indexes, a submit button that says the
  figure it is about to record, and a disabled submit with the first missing answer named above it.
  Jake's spec is the rest: **the TOTAL is typed first**, because it is the fact being held, and the
  lines are what must add up to it; a green/red **Allocated / Remaining** line under the lines, on the
  same half-cent tolerance as the server. Each line is a searchable `ClientPicker` (hundreds of
  clients, and an admin knows the name, not the number) with **"+ Add a new client"** opening
  `AddClientForm` INLINE under the line — the provider has paid for somebody the portal has never
  billed, and sending the admin three screens away would lose the receipt they are halfway through
  typing — the strategy's own inputs, an Amount with a muted **"Expected $X"** from
  `computeProviderPreview` under it to be checked against rather than enforced, that line's own
  notification pickers, and a Sandbox chip when either name says "Test".
- **The receipt screen is the split as it SETTLED, and it carries the one action control this portal
  allows in a list row.** Each provider strategy's card lists its Receipts (Received, Reference,
  Amount, Clients, a one-line Shares summary, Recorded by; rows navigate), and a receipt opens on a
  hero, a Details card and a Clients table — Client → that payment, COI → the COI profile, Basis,
  Expected, Amount, COI share, Share status. Everything on it is stamped, so there is nothing to edit:
  a share that needs finishing is finished on that payment's own screen, one click away through the
  client's name. **The exception, granted deliberately (Jake, 2026-09-10): a `Via ERT` row shows ONLY
  a "Paid by ERT" checkbox until it is ticked**, then a green chip. ERT paying the COI happens outside
  the portal, so nothing but an admin can move that row on, and making them open the payment to do it
  is what leaves a receipt reading finished when it is not. The tick is `update_payment_step` with
  step `ert_share` — the same step, handler and column as the payment detail's own checkbox, not a
  second way to say the same thing — which is also why `load_provider_receipts`' share summary splits
  `via_ert` from `via_ert_done`: an unticked Path A row is money still owed and must not be counted
  with the paid ones.
- **The provider progress list is THREE steps now, not five.** "Revenue record created" and "Revenue
  received from provider" are gone, and their absence is the point: both were true the instant the row
  existed, and a step that is done before the list is first drawn tells a reader nothing. What the
  record was created from and what arrived on it are FACTS on the row, shown as such; the pipeline is
  for work that can still be outstanding — the COI's share, the revenue-share email, the internal team
  share. `PaymentDetail` lost the mark-received checkbox and its inline amount-and-reference confirm
  with them, and gained a **"View receipt"** link to the lump sum the record was one line of, shown
  only to an admin who may see the Tax Strategies tab (for anybody else it would be a trip to a screen
  the portal will not render).
- **Five shared extractions, all of them because a second screen now asks the same question.**
  `shared/MoneyInput.jsx` (the dollar field and its keystroke filter, previously two copies),
  `StrategyInputs.jsx` (the per-model questions plus ONE readiness rule, ONE missing-answer prompt and
  ONE payload mapping, so a strategy cannot be priced differently by the two screens that quote it),
  `shared/NotificationPickers.jsx` (with optional `admins` and `inline` props, so a caller holding the
  roster does not refetch it per row), `shared/ClientPicker.jsx`, `lib/revenuePreview.js` and
  `lib/revShareText.js` (`describeRevShare`, so the receipt summary and the payment detail's retry
  cannot describe one state two ways). Extraction rather than duplication was the rule throughout:
  every one of these had a copy about to be made.
- **One new sessionStorage key, listed twice.** `wigStrategyScreen` holds which of the tab's three
  screens is open — absent, `form:<key>` or `receipt:<id>` — so a refresh lands exactly where the
  admin was (standing rule 5). It went into `SUB_STATE_KEYS` in `Portal.jsx` (now eleven) AND
  AdminLogin's hand-written removal list (now twelve, `SUB_STATE_KEYS` + `wigActiveTab`), which is
  GOTCHA #21 and the reason that entry's counts are updated in this change. `openCoiProfile` and
  `returnToOrigin('tax_strategies')` read it before `goToTab` clears the sub-state and write it back
  after, so a trip out to a COI or a payment comes back to the RECEIPT the visit began on rather than
  to the strategy list. `tax_strategies` joined `WIDE_TABS` for the new grids.
- **Every step now carries TWO phrases, because two screens were asking it different questions.** A
  `PaymentStep` had one `label`, written for the progress list where a tick sits beside it — and the
  overview rows were surfacing that same string under **"Next action"**, on a step that is by
  definition NOT done. So an admin read "Payment request emailed" as the next thing to do, when the
  point of the column was that the email had not gone. `label` is now the STATE and `action` the WORK
  OUTSTANDING, side by side on every step: "Awaiting client payment", "Email payment request to
  client", "Send payment confirmation email", "Awaiting funds to clear", "Pay administration fee",
  "Pay legal opinion letter fee", "Pay ERT processing fee", "Confirm ERT has paid the COI", "Send
  revenue share email", "Retain internal team share". The COI-share step is the one whose not-done has
  kinds, so its action follows its state (`revShareAction`): Failed → "Retry COI revenue share",
  Awaiting Payout Account → "Awaiting COI payout account", processing → "COI revenue share transfer in
  progress", else "Pay COI revenue share". `summarizePayment` surfaces `action` as `next_action` (with
  `label` as belt-and-braces fallback); the progress list still renders `label`. Neither phrase is
  derived from the other, which is the trap: they are written side by side and have to be edited that
  way.
- **Client Overview rows became the work queue they were already almost describing.** The whole row now
  opens that row's payment — hover tint plus a card shadow, which needed the table moved to
  `borderCollapse: separate` so a `<tr>` can carry a shadow at all — and the two NAMES stay links
  precisely because the row itself navigates: each is a shortcut PAST the row's destination, the
  client's name to their profile and the COI's to the COI's, which is the reading of standing UI rule 2
  when the row has a destination of its own (`NameLink` stops the click propagating, so a name never
  also fires the row). An **Admin**-owned next action reads in orange beside an orange Admin chip, a
  settled row says **"Nothing outstanding"** in words rather than wearing an em dash that would read as
  missing data, and a **"Needs admin action"** toggle beside the Status filter (`ListFilterToggle`,
  reading "Admin action only" once on) narrows the list to Admin-owned rows. The toggle is a latching
  pill rather than a dropdown because it has no "which of these" to ask.
- **A visit that deep-links past the COI now returns to its origin in one click.** An overview row
  names a payment and a receipt row names the payment it paid for, so those clicks land the admin two
  or three screens down, inside a COI and a client they never chose to open — and walking back out one
  screen at a time was a trip through somebody else's navigation. `coi_overview`, `client_overview`,
  `accounting` and `tax_strategies` are now `DEEP_RETURN_TOS` (`CoiSearch.jsx`): from one of them,
  `CoiSearch` builds a single `originBack` (`{ label, onClick }`) and hands it down whole, so the client
  screen and the payment screen do not each have to know how a return marker becomes a destination —
  `CoiClients` uses it for its own back link and passes it to `PaymentDetail` as `backLabel` + `onBack`.
  The FIRST back link the admin sees therefore names the origin. `mothership_search` is excluded on
  purpose: it opens the COI profile itself, so its back link is already the first one, and an ordinary
  walk in from COI Search is untouched.
- **GOTCHA #24, found the hard way on 2026-09-10.** Invoking the deploy script from Claude's
  PowerShell tool exactly as #15 documents it failed with `dirname: command not found` and then
  `fatal: not a git repository` — that `bash.exe` had no coreutils on its PATH. The same deploy from
  Claude's Bash tool, which IS Git Bash, worked first try. The rule is by CALLER, not by shell name,
  and the hub's curated gotcha line and the session starter's safety rule now say so.
- **Superseded by this entry, and trimmed out of the hub:** `iag-admin-api` was v39 with 84 `.ts`
  files, ~650 KB, 48 actions and 36 migrations, its smoke gate ELEVEN checks; there were 16 public
  tables and no `provider_receipts`; **`mark_revenue_received` was the 48th action and the CLEARING
  EVENT on a provider-funded record** — one conditional claim stamping the amount, the reference and
  who recorded it, raising the bell and running the revenue share in process, refusing a
  `funded_by = 'client'` row and a second clear, and not undoable — and the `revenue_received` bell
  fired from it, once per record; `start_client_payment` had a PROVIDER branch that raised a
  per-client revenue record with no Stripe customer, no token and no email, and the request form had
  the matching provider half with its "Create revenue record" button; a provider record's progress
  list was FIVE steps, its `revenue_received` row wearing a checkbox that opened an inline
  amount-and-reference confirm with an orange irreversibility warning, sent `manual: false` so
  `update_payment_step` could not reach it; the client's Payments tab carried **Start New Payment**
  and was where every payment began; the signed-in screen was ELEVEN `wig*` keys, ten in
  `SUB_STATE_KEYS`; and `update_payment_step` was described as ticking four steps "never
  `revenue_received`", a step that no longer exists.
- **Shipped as v43** (v40, then v41 for the per-row planner and recipients, v42 for the `via_ert` /
  `via_ert_done` split, v43 for the step `action` phrases), **86 `.ts` files, ~677 KB, 50 actions**
  (49 dispatch-table entries + `admin_login`), **37 migrations**, **17 public tables**, smoke gate
  **12/12 on v43** with `load_provider_receipts` added as the twelfth check. One migration in this
  entry, applied via MCP with the advisor green (`"lints": []`) and the anon probe `*/0` re-run across
  all 17 tables; `deno check` 0 errors and `npm run build` exit 0. Tested end to end on 2026-09-10/11
  against real data — three receipts, six client rows and every share outcome the summary can report —
  and **the test data was then WIPED** (Jake, 2026-09-11): every `client_payments` row, every
  `provider_receipts` row and every payment notification deleted from the live DB. What survives is
  three clients, the two test COIs, motherships 1 and 2, and **eight `document_numbers` rows with a
  NULL `payment_id`** — the registry is never deleted, so those eight numbers stay issued and the next
  invoice continues past them, which is the whole point of it. The sandbox Stripe transfers and the
  Gmail drafts that testing produced live outside the database and are untouched.

## 2026-09-10 — Chat 10: three provider-funded strategies (Boxhouse, 831(b), DCD), revenue received as the clearing event

- **The portal sells four strategies now, and `strategies` had to stop being a LEOS row.** Until this
  chat every rule column on that table was a LEOS column — an administration fee, a legal opinion
  letter, an ERT processing percentage — and every one of them NOT NULL because every one of them
  applied. Boxhouse, 831(b) and DCD have none of the three. What actually differs between the four is
  not the numbers but **how the Available Revenue Pool is arrived at**, so that is what the table now
  records: `model` (`fee_waterfall` | `fixed_commission` | `retention_share` | `contribution_pct`, a
  CHECK constraint rather than an enum type so a fifth model is one ALTER), `rules` jsonb for the
  figures each model needs, and `affiliated_via_ert`. The four LEOS-only columns became NULLABLE — on
  a Boxhouse row there is no administration fee, not a zero one, none, and 0 is a claim the waterfall
  would happily act on. `utils/strategy-models.ts` holds the four model names and the two funding
  sources as tuples, so the CHECK constraint, the save handler's per-model validation and the Tax
  Strategies panel all mean the same list. Migration `20260909120000_strategy_models.sql`, which also
  seeds the three rows with Jake's figures and their full explainer text — INACTIVE, because an active
  strategy appears in the request form and the path that spends their rules did not exist yet.
- **The three rule sets, from Jake's three PDFs (2026-09-09).** **Boxhouse** — a fixed commission by
  box size, MiniBox $9,750 / Bungalow $15,000 / Duplex $19,500, plus a $2,500 implementation fee.
  **831(b)** — the client's premium goes to SRA, SRA keeps a retention fee tiered by the size of the
  premium (10 / 8 / 7 / 6 / 5 / 4 / 3% from $0 / $400k / $650k / $900k / $1.15M / $1.5M / $2M, a floor
  list where a premium landing exactly on a threshold takes that threshold's tier), and Wealth IG
  takes 30% of that retention fee for a first-year client or 20% for a returning one; $1,800
  implementation fee. **DCD** — the pool is 15% of the client's investment; the implementation fee is
  5% capped at $10,000 and is waivable per record. Every figure lives in `rules` and is editable in
  the Tax Strategies panel, because the Boxhouse commissions are already expected to move for 2026.
- **`affiliated_via_ert` splits what used to be one rule, and 831(b) is the exception.** Path A — an
  ERT-affiliated COI's share handed to ERT outside the portal, ERT paying the COI — used to be true of
  every strategy because LEOS was every strategy. It holds for Boxhouse (ERT takes 60% of the pool)
  and DCD (55% charged, **60% when the implementation fee is waived** — waiving the fee moves ERT's
  cut, which is why that second figure sits in `rules` beside the first). It does NOT hold for
  831(b): there the portal pays an ERT-affiliated COI on the level ladder exactly like anyone else,
  which makes it **the only strategy where this portal pays an ERT-affiliated COI**. So Path A now
  needs BOTH flags — `mothership_number === 1` AND the strategy's `affiliated_via_ert` — and the
  mothership alone would send an 831(b) COI down the wrong path. `affiliated_share_pct` stays NOT NULL
  and carries each strategy's Path A split (LEOS 50, Boxhouse 60, DCD 55); 831(b) is seeded 0 and
  never reads it.
- **The implementation fees are INFORMATIONAL, and that was a decision.** All three strategies bill
  one, all three bill it through their own automation, and nobody shares in it. It is computed and
  stored on the record (`implementation_fee_amount`) so a human can see what was charged, and it is
  never part of the split. Its one consequence is DCD's Path A: the waiver moves ERT's cut, so the
  answer is snapshotted onto the record as an input rather than recomputed later.
- **A "payment" on those three strategies is a REVENUE RECORD, because the client never pays through
  this portal.** They pay the provider — Boxhouse, SRA, the DCD strategy — and the provider later pays
  Wealth IG its revenue, often as one lump sum covering several clients. No money for those three ever
  passes through Stripe here, so there is no customer, no pay link, no request email, no confirmation,
  no invoice and no receipt on them. `strategies.funded_by` says who pays and
  `client_payments.funded_by` snapshots it onto the row — deliberately a column of its own rather than
  read off `model`: the two agree today, but they are different facts, and a fifth strategy could
  compute its pool like Boxhouse and still be billed here. It is a snapshot for the same reason
  `coi_paid_via_ert` is: the step machine sees the payment ROW and nothing else, so which pipeline a
  record walks has to be written on it. Migration `20260909130000_provider_funded_records.sql` adds
  that column plus `strategy_inputs` (jsonb, the shape fixed per model and written from the RULES
  rather than from the request body, so a body free to name its own label could not call a MiniBox a
  Duplex), `contribution_amount`, `revenue_expected`, `implementation_fee_amount`, `revenue_received`
  / `_at` / `_by` and `revenue_reference` — and drops NOT NULL from `offset_amount` and `total_fee`,
  because a provider-funded record has no client fee, not a zero one, none. Same table, because it is
  the same question — what is owed to whom on this client's strategy, and has it been settled — and
  one table is what keeps the accounting screens, the step machine and the revenue share from growing
  a second copy of themselves.
- **`start_client_payment` grew a second branch, and the two share everything that is not money.**
  `strategies.funded_by` is the whole switch. The provider branch validates the model's own inputs (a
  box size that exists in the rules; a literal boolean for first-year, because there is no safe
  direction to default it in; a positive premium or investment), computes `revenueExpected` through
  the same pure function the clearing stamp will use, refuses a zero pool with "These inputs leave no
  revenue to share.", stores the informational implementation fee, snapshots `coi_paid_via_ert` off
  the expected pool so the progress list shows the ERT path from the day the record is raised — and
  then does NOTHING external: no Stripe customer, no checkout token, no email, and the client's
  address is not even required, because nobody is being written to. The tax planner, the recipients,
  the notes, the Stripe mode and the insert itself are the same code as LEOS. The mode is still
  decided from both names, because the COI's share will be transferred on it.
- **`mark_revenue_received` is the clearing event, and it is the 48th action.** There is no Stripe
  webhook to say a provider's money is here, so an admin says it. One conditional claim
  (`.is("revenue_received_at", null)`) writes the amount, the timestamp, who recorded it and the
  provider's optional reference; then it raises the bell and calls `runRevenueShare` IN PROCESS,
  exactly as the webhook chains it on a client payment clearing — because this IS that moment for
  these records. It answers the same body as `load_client_payment` plus a `rev_share` block carrying
  the run's outcome, so the screen can say what happened to the COI's money in the same breath, and a
  transfer Stripe refused comes back as a 200 whose reason is the only thing worth reading. **It
  cannot be undone**, and that is the point rather than an omission: the stamp is what the COI's share
  is computed from and transferred against, so an editable received amount would be a payout sized by
  a figure that no longer exists. A wrong amount is a conversation with whoever moved the money, not a
  button. Any admin session may run it; the claim is conditional because two admins can press it at
  the same moment and exactly one may clear the record.
- **Below the pool, nothing is new — and that is the design.** `revenue-share.ts` reads "cleared" as
  `revenue_received_at != null` on a provider row and `payment_status === "succeeded"` on a client
  one, then stamps the waterfall through `computeProviderWaterfall` instead of `computeWaterfall`.
  Same `Waterfall` shape, same ten columns, same one conditional `.is("available_pool", null)` update,
  never recomputed. The three hard-cost figures and the processing percentage come back ZERO rather
  than absent, so the screen can still total them; **the pool IS the money** — whatever the provider
  actually paid, not what the record expected, because a lump sum rarely matches a per-client
  expectation to the cent. Not Due, Via ERT, the transfer, the hold, the failure, the retry and the
  COI's email are all the LEOS code on the LEOS columns. `retry_revenue_share` accepts a provider row
  on the same clearing rule, with its own wording for a record whose revenue has not arrived. In the
  nightly sweep, legs B to E filter `funded_by = 'client'` explicitly — nobody was emailed and nothing
  was charged on these records, and several of those legs would exclude them today only by ACCIDENT of
  a null column — while **leg A takes both pipelines**: once a record has cleared, however it cleared,
  the COI is owed the same share by the same helper.
- **A latent Stripe bug, found by Jake's testing and fixed: the transfer's idempotency key is now per
  ATTEMPT.** The key was `revshare-client-<payment_id>`, fixed per payment. Stripe replays the first
  response it saw for a key for 24 hours and **a refusal is a response**, so a transfer Stripe declined
  — an "insufficient available funds" on 2026-09-09 — left the row Failed and could never be retried
  into a success: every press of the retry button and every sweep was handed the cached refusal back,
  even after the balance had been funded. The share became payable again the next day only by accident
  of the cache expiring. The key is now minted per attempt and written by the SAME conditional update
  that claims the transfer, into `client_payments.rev_idempotency_key`
  (`20260909150000_rev_idempotency_key.sql`), so the key and the in-flight state land together or not
  at all. It is reused in exactly one case — a mid-flight resume from `"processing"`, reachable only
  under `force`, where a transfer may already exist at Stripe. Both guards are intact: the claim stops
  two concurrent deliveries, the key stops a committed transfer whose response was lost. LEOS was
  always exposed to this; it had simply never been refused. GOTCHA #22.
- **One neutral COI revenue-share email, not one per strategy.** The email now covers two kinds of
  record — a client fee the client paid us, and a provider-funded record the PROVIDER paid us — so
  every line has to be true of both. `20260909160000_coi_revenue_share_email_neutral.sql` rewrites the
  seeded body and the fallback constants that mirror it: "Payment received" rather than "Client fee
  received", a **Reference** row rather than "Receipt number", and the "Paid in full" line dropped.
  `[RECEIPT_NUMBER]` resolves to the client's receipt on LEOS and to the provider's revenue reference
  on the other three (an em dash when neither exists), and `[TOTAL_FEE]` to whichever amount actually
  arrived, because `total_fee` is NULL on a provider-funded record. `email_templates` still holds
  SEVEN rows — this was a rewrite, not an eighth.
- **A seventh notification rule, `revenue_received`.** Payment area, sort 15, between "Client
  submitted payment" (10) and "Funds cleared" (20), because that is where it happens in the life of a
  record: it is both of those events at once for a pipeline that has neither.
  `20260909140000_revenue_received_rule.sql`, shipped with the same
  `["TAX_PLANNER","PAYMENT_RECIPIENTS"]` default every other rule carries and `recipients` NULL. It is
  deliberately NOT folded into `funds_cleared` — one is Stripe telling us a client's money settled, the
  other is a colleague telling us a provider paid up, and an admin has to be able to switch off one
  without silencing the other. `utils/notify.ts` composes the headline amount from
  `revenue_received ?? revenue_expected` on a provider row, since there is no client fee to name.
- **The Tax Strategies tab renders each model with its own rules form and its own explainer.**
  `TaxStrategiesPanel.jsx` branches on `model`: the box-size table for Boxhouse, the retention tiers
  plus the two Wealth IG percentages for 831(b), the pool percentage plus the capped implementation
  fee and BOTH Path A splits for DCD, the six LEOS fields as before. Every strategy carries an **ERT
  callout** that says out loud who pays an ERT-affiliated COI on it — Jake's ask, and the only place
  the 831(b) exception is legible without reading a rule set.
- **The request form asks the strategy's own questions, and the preview mirrors the server.**
  `ClientPaymentForm.jsx` reads `funded_by` off the chosen strategy: a provider strategy hides the
  offset, the fee and the legal-letter tick and asks for a box size, or a premium plus first-year /
  returning, or an investment plus an "Implementation fee charged" box (held as CHARGED, like the
  legal letter, so the box reads as the thing being turned off). `computeProviderPreview` mirrors
  `expectedRevenue`, `implementationFee` and `computeProviderWaterfall` step for step, exactly as
  `computePreview` mirrors `computeWaterfall` — the admin is shown what the provider will owe before
  the record is raised, so the server has to arrive at the same figure — and it is DISPLAY ONLY: the
  inputs go to the server, not the arithmetic. The implementation fee shows as a note under the pool,
  never as a line in the split. The button reads **Create revenue record**.
- **The grids and the overviews stopped speaking LEOS.** `PaymentsGrid`'s two money columns are now
  **Basis** and **Amount**: Basis is the offset on LEOS, the box label on Boxhouse and the
  contribution on the other two; Amount is the client fee, or the received revenue, or the expected
  revenue with a muted "expected" beside it. A provider record's two stages are its own — "Awaiting
  provider payment" and "Revenue received" — because it has no Stripe state to report and never had a
  request emailed. Client Overview carries the same fields, and its cells may wrap so the table still
  fits 1180px without horizontal scroll.
- **The payment detail screen tells the truth about which record it is showing.** A provider record
  shows the inputs it was raised on, the expected and received revenue, the received date and the
  reference, and hides the client fee, the payment method, the documents and every email action —
  each of which would otherwise be an em dash claiming something is missing. Its progress list is five
  steps: the record created, **Revenue received from provider**, the COI's share, the revenue-share
  email and the internal team share. The clearing step wears the same checkbox as the LEOS manual
  ticks, but ticking it OPENS an inline confirm — amount pre-filled with the expected figure, an
  optional reference, and an orange line saying the share is paid out the moment Confirm lands and
  cannot be undone — because it carries an amount and pays the COI. The server keeps sending
  `manual: false` on it, which is what keeps `update_payment_step` unable to reach it: a tick with no
  amount would clear a record and pay nobody.
- **New standing UI rule (Jake): a step whose amount is not calculated yet is greyed AND unclickable.**
  Nothing can have been paid that has not been calculated, so a money step carrying a null amount now
  reads at the same 0.45 opacity as an inapplicable one, its manual checkbox is locked, and "Pending
  calculation" beside the label says why. The entry step that supplies the figure is the one exemption
  — it is the step the admin is meant to click, and it reads "Pending" rather than "Pending
  calculation", because nothing is being calculated there.
- **The creator is no longer auto-seeded as a notification recipient** (Jake, 2026-09-09). The form's
  chip row starts EMPTY, nobody pre-selected, and `start_client_payment` inserts exactly whoever the
  body named — a body with no list at all now names NOBODY, where it used to seed the raising admin.
  Whoever should hear about a payment is a decision the form asks for, and seeding the admin who
  happened to raise it put people on records they had not chosen. The insert is still non-fatal.
- **Superseded by this entry, and trimmed out of the hub:** `iag-admin-api` was v33 with 82 `.ts`
  files, ~600 KB, 47 actions and 30 migrations; `strategies` held LEOS alone, its rule columns all NOT
  NULL and its `affiliated_share_pct` the one Path A split; `notification_rules` held six rows;
  `client_payments.offset_amount` and `total_fee` were NOT NULL and every payment was a client fee;
  the COI revenue-share email named a client fee, a receipt number and "Paid in full"; the
  revenue-share transfer's idempotency key was fixed per payment (`revshare-client-<payment_id>`); the
  hub carried the **DB-driven sandbox toggle** as parked, which the by-name mode rule has superseded
  outright; and
  both `start_client_payment` and `20260904120000_payment_notification_assignments.sql` seeded the
  creator as a notification recipient.
- **Shipped as v39** (deployed 2026-09-09), 84 `.ts` files, ~650 KB, 48 actions, 36 migrations, still
  16 public tables, smoke gate 11/11 against v39, and all NINE of this chat's Phase 3 checks run
  against real data. Six migrations in this entry, all applied via MCP with the advisor green
  (`"lints": []`) and the anon probe `*/0` re-run on the two tables they alter, `client_payments` and
  `strategies`;
  `20260910100000_activate_provider_strategies.sql` is the last of them and switches the three
  strategies ACTIVE — a migration rather than a dashboard toggle, because the moment these became
  sellable belongs in the history the repo carries.

## 2026-09-04 — Chat 9: per-payment assignments, the LEOS waiver, the notification bell, Stripe mode by name

- **The Stripe mode is now decided PER ENTITY, BY NAME — which means real clients go LIVE the moment
  this deploys.** `utils/stripe.ts` no longer holds a `STRIPE_MODE` constant and `getStripeMode()` is
  gone. In its place a new `utils/stripe-mode.ts` carries Jake's rule (2026-09-04): anyone with "Test"
  anywhere in their name runs in Stripe sandbox, everyone else runs live. `isTestName`, `modeForNames`,
  `modeForCoi` and `modeForPaymentRow` are the whole of it, and `getStripeKey(mode)` and
  `stripeFetch(path, params, { mode })` now REQUIRE the mode — not for tidiness but so the type gate
  refuses a caller that forgot to say which money it is moving. The model is VFO's: a payment's mode is
  decided ONCE, from the client's AND the COI's names, stamped on `client_payments.sandbox` at request
  time, and read back OFF THE ROW by `pay_link_checkout`, the webhook booking and the revenue share —
  exactly what `coi_level_at_payment` does with a level, and for the same reason: a client renamed after
  they paid must not be able to flip a live payment onto a test key. The COI's name counts for a client's
  payment because the client's test-ness is inherited from whoever referred them, and because the Connect
  account the share is transferred to is the COI's. A COI's own objects follow their own name
  (`coi_stripe_connect_request`, `connect_setup_link`, `coi_connect_status`, sweep leg F). Consequently
  the webhook's GLOBAL `livemode` guard could not stay — there is nothing global left to compare against
  — so it moved into `bookClientPayment`, where it runs after the payment row is read and before any
  write: `event.livemode === !!row.sandbox` IS the mismatch, and it answers Stripe the same 200
  `skipped: "mode_mismatch"` with nothing written, because a 4xx would make Stripe retry forever. The
  `stripe_events` upsert still happens BEFORE booking — record first, act second. The traps this rule
  brings are GOTCHA #20; no migration was needed for any of it, and the secret NAMES are unchanged.
  Three surfaces now SAY the mode out loud: an orange "Sandbox" chip on the payment hero and in the
  payments list (from `payment.sandbox`, the stamped row), the same chip on a COI's hero (from their
  name), and a line under the request form's fee box — "Sandbox payment — test names never move real
  money." or, in orange, "Live payment — real money." — read from a one-function
  `src/lib/stripeMode.js` that names the backend file as the authority.
- **The two chat-1 test actions are gone.** `create_test_checkout` and `admin_test_draft` proved the
  Stripe and Gmail wiring on day one and have been dead weight since the real pipelines landed; both
  also said "IAG Portal" in outbound content, which was an open OWED item. `actions/stripe/` and
  `actions/admin/` are deleted along with their dispatch lines, taking the table from 48 to **46**
  entries (**47** actions with `admin_login`). Nothing in the frontend ever called either.
- **A scripted smoke gate, ported from VFO's `smoke-pipelines.ps1`.** `scripts/smoke.ps1` in the backend
  repo logs in (or takes `$env:IAG_SMOKE_TOKEN`) and fires eleven read-only loaders — one per area of
  the portal — asserting 200 and no top-level `error`. It is a WIRING check: it catches what a shared
  edit to `router/`, `index.ts`, `middleware/auth.ts` or `utils/` breaks, and replaces nothing.
  PowerShell 5.1-safe throughout (no `&&`, a BOM-free temp file, `curl.exe -w "HTTPSTATUS:%{http_code}"`
  because 5.1 has no `-SkipHttpErrorCheck`), credentials from the environment and never from the file.
  Exit 0/1/2. It is named in the backend README and has replaced the `<SMOKE_GATE>` placeholder in
  `SESSION_WRAPUP.md` Part 2.
- **Sentry on the frontend, wired but silent.** `@sentry/react`, `Sentry.init` in `src/main.jsx`, and a
  new `src/components/ErrorBoundary.jsx` wrapping the app so a React render crash — which React
  swallows before the global handler ever sees it — is reported explicitly from `componentDidCatch`
  instead of leaving a blank white screen. Error monitoring ONLY: no Session Replay (it would record the
  DOM and inputs, which here means client PII) and no tracing. `enabled` is
  `import.meta.env.PROD && SENTRY_DSN !== ''`, so dev sessions report nothing and the empty DSN keeps
  the whole thing switched off until Jake pastes the project's in. A DSN is a public ingest-only
  address, safe in source the way the anon key is, which is why it is a literal rather than an env var.
  `docs/integrations/sentry.md` is the new doc, and a DOC MAP row points at it.

- **One payment now names the people around it, and the two kinds of naming are stored differently
  on purpose.** The **tax planner** — the single admin who earns on a payment — is a COLUMN,
  `client_payments.tax_planner_email`, a hard FK to `admins.email` with `ON DELETE SET NULL`:
  exactly one is a property a column enforces for free, it is money-bearing, and a later revenue
  rule has to be able to trust that reading the payment row IS reading the answer, with no aggregate
  in between. An admin who leaves must not take the payment with them, hence SET NULL rather than
  cascade. The **notification recipients** are a SET, so they get a table —
  `payment_notification_recipients`, `(payment_id, admin_email)` UNIQUE, CASCADE from both sides,
  carrying `added_by`. No ordering, no cardinality limit, no money: nothing downstream asks who the
  third recipient is, only whether somebody is on the list. A `text[]` would have answered that too,
  but it could not carry the FK, the `added_by`, or the unique constraint that makes a double-add a
  no-op. Migration `20260904120000_payment_notification_assignments.sql`, taking the count to **24**
  and the schema to **14 tables**; deny-all RLS ships in the same migration, the anon probe answers
  `*/0` and the advisor stayed green.
- **Two new actions, and one loader that got a roster.** `set_payment_tax_planner` (empty email
  unassigns) and `update_payment_recipient` (`subscribed: true|false`, idempotent in BOTH
  directions — a re-add swallows the 23505 and a remove of somebody absent is a no-op, because a
  double-click is not an error) take the dispatch table from 40 to **42** entries (43 actions with
  `admin_login`). Both are open to every admin: an assignment is a workload decision the team makes
  among themselves, not a rank. Both re-read through `loadPaymentDetail` and answer the SAME body as
  `load_client_payment`, which is now composed by one shared `paymentDetailBody` helper rather than
  spelled out per handler — a field added to the detail and forgotten in one write is exactly how a
  click starts blanking half a screen. The loader also ships the admin ROSTER (email and name ONLY,
  never the passcode, rank or tab grants) with every payment, because any admin may open a payment
  while `load_admins` is superadmin-only. Recipients are joined to that roster in code, not through
  a PostgREST embed, matching the rest of the codebase.
- **A Notifications card sits between Progress and Details, and the list starts populated.**
  `PaymentDetail.jsx` gained a single-select tax planner (`Unassigned` plus every admin) and an
  "Other notification recipients" chip row with an `Add admin…` picker that empties out to a disabled `All admins added`.
  Both write optimistically with rollback and an inline red error, the way the Admin Editor's tab
  checkboxes do, behind one `busyAssign` flag mirroring `busyStep` — two writes to the same payment
  would race, and each answers with the whole detail. Every response that carries a detail is
  applied through one `applyDetail` helper, so the load and all three writes re-render the screen
  from server truth instead of patching state. `start_client_payment` seeds the raising admin as the
  first recipient, NON-FATALLY — the payment request and the Stripe wiring are what that action is
  for, and a convenience row anybody can re-add must never cost a client their payment link — and
  the migration backfills the same for existing payments, joining `admins` so a `created_by` that no
  longer matches anyone is skipped rather than breaking the FK. **Nothing is sent.** There is no
  notifications table, no bell backend and no fan-out yet; Phase 3 is what turns these rows into
  bell notifications.
- **A greyed-out step now says why it is greyed out, and the people are named on the request form.**
  Two edits from Jake's testing. `PaymentStep` gained an optional `note`, set ONLY on the steps this
  payment does not have and rendered by `StepRow` as muted 12px text after the label — "Waived on
  the request form" on a waived legal letter, "No share was due" on an `ert_share` or revenue-share
  email the waterfall left nothing for, and "ERT pays the COI, so no email from the portal" on a
  Path A payment. Greyed out was already a fact; on its own it was not an answer, and the reason is
  a property of the row rather than something the admin should have to infer from a strategy rule.
  Second, `ClientPaymentForm` now asks for the **tax planner** and the **notification recipients**
  at request time, with the same two controls the detail screen's Notifications card carries, so a
  payment is never raised with nobody named on it. That needed a roster an ordinary admin may read:
  `load_admin_directory` (a 43rd dispatch entry, **44** actions), email and name only, deliberately
  NOT superadmin-gated the way `load_admins` is, because any admin assigns planners and recipients.
  `loadAdminDirectory` in `actions/admins/directory.ts` is now the ONE place that read happens —
  `load-client-payment.ts` calls it too rather than selecting its own columns off `admins`.
  `start_client_payment` validates every address against that roster BEFORE the insert (400 `Unknown
  admin: <email>`, compared as lowercased trimmed strings in code, never `.ilike()`), stamps
  `tax_planner_email` in the roster's own spelling, and seeds the recipients as the UNION of what
  the form named and the raising admin, in one insert, still non-fatal. The form loads the roster on
  mount with both controls inert until it lands — it is far too small for a skeleton and "Loading
  admins…" is not allowed — and a roster that never arrives leaves the form fully submittable behind
  one red line, since the server seeds the creator on its own.
- **The Progress list now accounts for every dollar of the fee, in the order things happen.** A
  final step, `net_profit` ("Internal team share retained", owner Wealth IG, no checkbox — nothing
  moves, WIG simply keeps it), closes the list with `net_profit_pool` as its amount, done once the
  COI's share is settled. The confirmation step moved ahead of clearing (it is drafted when the
  client submits, while an ACH is still in flight) and the separate "Funds cleared" tick was folded
  into "Invoice and receipt — funds cleared", since the documents are drafted at the very moment the
  money clears and the two ticks could only ever agree — ten steps, Jake's call during Phase 4.
  With it the five money steps — admin fee, legal letter, ERT processing, COI share, internal team
  share — sum to `total_fee` by construction, and the card shows that sum as a **Total** line under
  the steps once every amount is stamped: it is the sum of what is on screen, not the fee column,
  so the two disagreeing would be visible rather than hidden.
- **A browser refresh now lands on exactly the screen it was fired from, at every depth.** It did not:
  refreshing on a payment detail fell back one or two screens, because the open payment was React
  state that died with the page, and the two drill-in keys — `wigSelectedClient` and
  `wigClientFeatureTab` — were read ONCE by the profile screens and deleted on the spot, so the client
  underneath the payment went with it. Read-once was a real concern badly answered: a later remount
  had to land on the LIST, not on whoever was open last. The answer is the discipline VFO's
  `MembersPanel` already uses — the key stays put and EXPLICIT navigation clears it. `goToTab` still
  wipes the sub-state on any nav click, the back links now clear the level they leave, and opening a
  different COI, client or payment overwrites the level below it, so nothing stale survives a move
  while everything survives a reload. The open payment joins them as an eleventh key,
  `wigSelectedPayment`, written by BOTH places `PaymentDetail` is mounted — a client's Payments tab
  and Accounting → Payments — and cleared on sign-in with the rest. A key pointing at something
  deleted cannot wedge a screen: the detail still renders its not-found card, and its back link is
  what clears the key.
- **Two LEOS revenue-share rules the waterfall could not previously express, and a sixth `rev_paid`
  state to carry the second.** From Jake's "Understanding Revenue Share for the LEOS Strategy".
  **(1) The legal opinion letter can be WAIVED, per payment.** A repeat client running the exact
  same strategy as last year may not need a new one — the tax advisor's call — so the flag belongs
  on the payment, not on the strategy: `client_payments.legal_fee_waived`, decided ONCE on the
  request form (a "Legal opinion letter required" checkbox, ticked by default) because the client is
  invoiced a fee that already assumes the answer. Waived zeroes that line for that payment alone; the
  strategy's flat fee is untouched and the next payment asks again. The step stays in the pipeline
  as a greyed, untickable "Legal opinion letter waived" at **$0.00** rather than dropping out, so
  the money steps still sum to the client fee and the screen's Total stays honest.
  **(2) ERT-affiliated COIs are on Path A.** A COI whose mothership is ERT (`mothership_number = 1`)
  does not earn by level at all: after ERT's processing fee the Available Revenue Pool is split with
  Wealth IG at the new, editable `strategies.affiliated_share_pct` (50 today, a form field rather
  than a constant so a renegotiation is not a deploy). Their share is paid to ERT OUTSIDE the portal
  and ERT pays the COI, so the portal computes it, records it, moves no money, sends the COI no
  revenue-share email, and an admin ticks it off exactly like the three hard costs. `rev_paid` gains
  **`Via ERT`** — terminal for the transfer pipeline, and the one state whose completion lives
  somewhere else: `rev_completed_at` stays NULL because the manual `ert_share_done_at` IS the
  completion. `retry_revenue_share` refuses it outright ("paid to ERT outside the portal — tick it
  off on the payment"), and **the nightly sweep can never re-attempt one for free**: leg A spells its
  candidate states out rather than using `.neq`, so a value that is not on the list is not a
  candidate — a property of the list, which is why widening that predicate would silently undo it.
- **The five new columns, and why two of them are snapshots.** Migration
  `20260904150000_leos_waiver_and_ert_path.sql` takes the count to **25**: `strategies.affiliated_share_pct`
  plus `client_payments.legal_fee_waived`, `coi_paid_via_ert`, `ert_share_done` and
  `ert_share_done_at`. No new table, so no new RLS — both tables already carry deny-all from the
  migrations that created them, and a new column inherits it; the advisor stayed green. Every column
  is NOT NULL with a default, so **existing payments are untouched**: a booked row reads false for
  both flags, which is exactly what it was. `coi_paid_via_ert` is a SNAPSHOT for the same reason
  `coi_level_at_payment` is one — a COI can move mothership, and more to the point the step machine
  sees only the payment ROW, with no COI and no strategy in front of it, while a stamped waterfall is
  never recomputed. `computeWaterfall` therefore returns a tenth key alongside the nine figures and
  the whole object is spread into the one conditional stamp, and it now takes `legalFeeWaived` as a
  REQUIRED input so no caller can forget it and quietly charge for a letter nobody ordered.
  `update_payment_step` gains `ert_share` by adding one string to its whitelist — the columns follow
  the existing `${step}_done` / `${step}_done_at` shape — and the COI Overview counts a Path A share
  as earned only once that tick is on, never at `Via ERT` alone, which would credit a COI for money
  still sitting with us.
- **Adjacent bug, fixed: saving a strategy's fee boxes was blanking its explainer.**
  `save_strategy` treated a missing `explainer` as `""` and wrote it, while the Edit Rules form has
  never sent the field — so every percentage change wiped the strategy's write-up, which only a
  migration puts there and nothing would have put back. An OMITTED explainer now leaves the column
  alone; one that arrives as a string is still validated and may still be deliberately empty. The
  two strategy selects were also collapsed from `"a, b, " + "c"` into single string literals
  (GOTCHA #16) while the new column was added to them.
- **Every email to or about a client names the client in the subject.** Jake's rule, and VFO's
  standing shape — brand prefix, what the email is about, then the client's full name after a dash.
  The four client emails (request, reminder, confirmation, invoice and receipt) now end in
  `[Client Name]`, by migration `20260904152000_client_email_subjects_client_name.sql` plus the four
  `FALLBACK_SUBJECT` constants edited with the seeds; no handler code changed, since every one of
  those helpers already ran `applyTokens` over the subject. The COI revenue-share subject already
  carried `[COI Name]: [Client Name] ([CLIENT_NUMBER])`, and the two COI payout-setup emails have no
  client in scope, so those three stand. Migrations: 27.
- **Client Overview is ONE ROW PER PAYMENT, reversing chat 8's one row per client — Jake's call on
  2026-09-04.** A client with three payments was showing one and hiding two behind whichever was
  newest, which is the opposite of what the panel is for: spotting the payment that has been sitting
  on an unsent confirmation for a fortnight. `load_client_overview` now answers a row per payment —
  the client and COI fields repeated on each, plus `payment_id`, `strategy`, `total_fee`,
  `payment_created_at`, `stage`, `next_action` and `next_owner` — ordered client number ascending
  and, within a client, newest payment first; a client with NO payment still gets exactly one row,
  every payment field null. The stage and next-action derivation came out of
  `summarizeClientPayments` into `summarizePayment(row)` in `actions/overview/shared.ts`, which the
  per-client summary calls on its newest payment, so the COI panel's expanded client list and this
  panel read one rule or none. Payments are still read with `select("*")` (the step machine needs
  columns the response never returns) and `checkout_token` is still named by no field, so it cannot
  escape. On the panel the **Payments count column is gone and Fee takes its slot** — Client # ·
  Name · Status · COI · Strategy · Fee · Stage · Next action · Owner, still nine, still all
  left-aligned, with `moneyText` copied verbatim from `PaymentsGrid` so this fee and the fee on the
  payment it links to read identically, and a no-payment row showing em dashes in Strategy, Fee and
  Stage. The client's name now opens THAT payment: `openClientProfile` takes a `paymentId` and seeds
  `wigSelectedPayment` beside the client and its tab, which `CoiClients` reads on mount, and the
  existing `wigCoiReturnTo` marker still walks the back links out to Client Overview.
- **The bell is real: six payment events now raise in-portal notifications.** Migration
  `20260904160000_notifications.sql` (**28**, **16 tables**, deny-all RLS in the same migration, anon probe `*/0`, advisor
  green) adds `notifications` — one row per admin per event, so `read` is a per-person fact and two admins watching the same
  payment each clear their own copy — and `notification_rules`, seeded with twelve rows carrying an on/off switch and an
  audience, **trimmed to six the same day** (see below). Each row is stamped with `member_number`, `client_id` and `payment_id` at insert time, because the portal is one
  route whose navigation is three sessionStorage keys and a click must write them without a lookup of its own.
  `utils/notify.ts` is the single fan-out: it composes the headline itself (`Funds cleared - Test Client ($15,000.00 LEOS)`)
  so no call site can raise a bell that fails to name the client, resolves the rule's audience for that payment, skips
  anyone already holding an UNREAD row for that `(payment_id, rule_key)` — the resend button, the sweep and a redelivered
  webhook all pass through it — and NEVER throws: every failure is a `console.warn` and a return, because a notification is
  an annotation on money that has already moved. The calls sit in the payment helpers, each AFTER the latch write
  that made the outcome true. Five actions (`load_notifications` with its pre-limit `unread_count`,
  `mark_notification_read`, `mark_all_notifications_read`, `load_notification_rules`, `save_notification_rule`) take the
  dispatch table to **48** entries, **49** actions; all three notification handlers scope on `auth.email` and never on a
  payload field, and the single-row mark puts the ownership check in the same statement as the id. The header bell polls
  every 30s, badges the unread count in WIG orange, marks read BEFORE navigating (the destination's own poll would otherwise
  resurrect the row) and deep-links straight to the payment; `NotificationEditorPanel` replaces the last placeholder.
  `docs/flows/notifications.md` carries the whole flow.
  **The editor asks for a TITLE, not a list of people — the first cut asked the wrong question and was replaced.** Jake's
  words on it: "I don't like how this notification editor is formatted. See how it's done for VFO portal. It should just
  have general titles for who is notified — I don't want to add each admin individually." The first version offered an "Also
  notify" chip row of individual admins layered ON TOP of an audience the code worked out for itself, which is stale the day
  somebody joins and needs twelve rules walked to fix. So `20260904161000_notification_rules_audiences.sql` (**29**, no RLS
  change — the deny-all policy ships with the table) adds `area`, a NULLABLE `recipients` and `default_recipients`
  (`["TAX_PLANNER","PAYMENT_RECIPIENTS"]`) and **drops `extra_recipients`**, which shipped in the same session still holding
  its seeded empty list, so there was nothing to preserve and a column kept "just in case" is a second answer to who hears
  an event. `recipients` now holds four general titles — `TAX_PLANNER`, `PAYMENT_RECIPIENTS`, `ALL_ADMINS`, `SUPERADMINS`
  (`is_superadmin` plus the floor superadmin) — plus a literal address as the one-off escape hatch, resolved at fan-out time
  against today's roster and today's payment, so a new admin is inside `ALL_ADMINS` the moment their row exists. The tokens
  live in ONE backend constant, `constants/notification-tokens.ts`, imported by both `notify.ts` and the save action: a
  token can never be storable but unresolvable. `recipients` is **NULL until edited** and an override **REPLACES** the
  default rather than adding to it — "only the superadmins hear about a failed transfer" has to be expressible, and an
  additive list can never take anybody away — while Reset to default writes the NULL back, and an empty array stores NULL
  for the same reason. An override that resolves to NOBODY falls back to the default, VFO's rule: an editing mistake must
  not silently lose news about money, and only a disabled rule is silence. `save_notification_rule`'s body is now
  `{ key, enabled?, recipients? }`, 400 `Invalid recipient:` for anything that is neither token nor email and 400 `Unknown
  admin:` for an address off the roster, still compared as lowercased trimmed strings in code, never `.ilike()`. The panel
  is a port of VFO's `NotificationEditorPanel` on WIG tokens: the rules in four collapsible areas (Payment request,
  Payment, Paperwork, Revenue share) with a count badge and an orange "N edited"; each card collapsed to one line — label,
  `OFF` flag, the effective audience as labels, an orange **· edited** — and expanded to the description, the audience chips
  (tokens filled, addresses outlined, each with a ×), an `Add recipient…` select with **Audiences** and **Admins**
  optgroups, an "or any email…" box, a `Default: …` footnote, the Enabled tick, and Save / Reset to default with an inline
  confirmation for 2.5s. Advisor stayed green.
  **Then twelve came down to six — the count was the bug.** Jake, on the finished editor: "we don't need THAT many
  notifications — see how VFO portal does it, only the important stuff; the rest they can see in the email they are CC'd
  in. Just: they have paid, the money has arrived, and if anything went wrong." A bell is an INTERRUPTION, and an
  interruption spends attention whether or not it earns it, so twelve per payment is a bell nobody reads — the same as no
  bell at all. The six that went (`payment_request_sent`, `confirmation_drafted`, `invoice_receipt_drafted`,
  `rev_share_paid`, `rev_share_via_ert`, `payment_reminder_sent`) were all announcements of ROUTINE SUCCESS, and every one
  of them already put an email in front of the same admins, who are CC'd on it: the bell was repeating their inbox. The six
  that stay are the two facts they want without asking — `client_paid`, `funds_cleared` — and the four somebody has to act
  on: `payment_request_failed`, `invoice_receipt_failed`, `rev_share_held`, `rev_share_failed`.
  `20260904162000_notification_rules_trim.sql` (**30**, no RLS change — the deny-all policy ships with the tables and
  deleting rows does not touch it) drops those six rules AND the `notifications` log rows carrying their keys: `rule_key` is
  loose text on purpose, so an orphaned row would sit on a bell forever with no switch anywhere that could turn it off, the
  one case where deleting history is kinder than keeping it. The five call sites lose their calls and each gains a comment
  saying the silence is deliberate; `confirmation-email.ts` and `reminder-email.ts` drop the `notifyPaymentEvent` import
  entirely, and the reminder is now the one step with no bell in either direction — an undrafted reminder leaves its latch
  unset and tomorrow night's sweep retries the same row, so nobody has to act on it. `sort` is left gappy on purpose: it is
  an ordering, not a position. All four editor areas still hold a rule (Paperwork keeps `invoice_receipt_failed`), and the
  panel filters `AREA_ORDER` against the rules it actually received, so an emptied area would vanish rather than render a
  heading with nothing under it. Advisor green, `deno check` clean.
- **Every untested path from chat 8 has now run against real data.** A second test COI, `2.2.9999`, under a new
  mothership 2 (an ERT-affiliated COI can no longer reach these states), took one payment through the whole Path B
  ladder: cleared with no payout account → `Awaiting Payout Account` (held line, Retry button, "Revenue share held"
  bell); a bogus account id → `Failed` (Stripe's reason now in RED on the detail — a refused transfer answers 200 with
  `error`, and the message had been going through the green success line); the first COI's sandbox account copied over
  → `succeeded`, transfer, Level 3 · 40% email. Then the sweep, fired through the cron job's own command: a dry run
  named exactly the expected candidates, run one drafted the confirmation (B), the invoice and receipt with the SAME
  numbers (C), the request email (D) and the Connect reminder (F, with the payable COI marked complete and unmailed),
  run two drafted the payment reminder (E) and offered nothing else because every latch held. The zero-pool guard
  answered 400 to a DevTools call the form itself would have blocked. Mid-test Jake reordered the Progress list —
  confirmation before clearing, clearing folded into the invoice step, ten steps — and cut the bell rules from twelve to
  six.
- **Where the branch lands.** The backend was deployed through the chat and is live at **v33**; migrations went 24 → 30,
  all applied via MCP and committed under `supabase/migrations/`; the dispatch table went 40 → 48 → **46** entries (**47**
  actions with `admin_login`) as five phases added handlers and the last one deleted the two chat-1 test actions. Gates at
  wrap-up: `deno check` 0 errors, `npm run build` exit 0, security advisor `"lints": []`, the anon probe `*/0` on all
  **16** tables, and the new `scripts/smoke.ps1` **11/11 PASS against v33**, run by Jake. With the testing finished Jake
  then deleted all four test `client_payments` and their `notifications` by SQL, so both tables are empty; the two test
  COIs, mothership 2 and the two test clients stay for the next chat, and `document_numbers` deliberately keeps its eight
  issued numbers, because a registry that reissues a number is not a registry. The frontend has NOT been deployed yet —
  it ships on Jake's word after the merge.
- **The wrap-up audit turned up one trap, now GOTCHA #21.** The refresh rule made the drill-in sessionStorage keys
  outlive a reload, which is what makes clearing them at SIGN-IN load-bearing — and `AdminLogin.jsx` clears them by
  re-listing every key as a string literal, because importing `SUB_STATE_KEYS` would pull `Portal.jsx` into the login
  bundle. The two lists agree today (eleven keys: `wigActiveTab` plus the ten in `SUB_STATE_KEYS`) and nothing enforces
  that they keep agreeing; a key added to one and forgotten in the other would leak one admin's open payment to the next
  person signing in on the same browser. Adding a `wig*` key is TWO edits, the same shape as the routes trap. The hub's
  Portal UI line now says so out loud; the audit also corrected that line's claim that all eleven keys live in
  `SUB_STATE_KEYS`, when ten do.

## 2026-09-03 — Chat 8: payment success landing, overview panels, untested paths

- **`/pay?done=1` is a branded landing now, not a bare card.** The Stripe success return carries no
  token, so there is nothing client-specific to show — it gets a standalone WIG page instead of the
  split-panel auth shell: `src/components/shared/TokenShell.jsx`, the WIG port of VFO's `TokenShell`
  (58px navy-gradient header bar with the logo, centered white card with the 4px accent strip), holding
  a green check, "Payment successful", and a "What happens next" panel that promises the three things a
  client actually waits on — the transfer clearing in 2 to 4 business days, a confirmation email, then
  the invoice and receipt. `AuthShell` also grew optional `headline` / `tagline` props so the
  public token pages stop telling clients they are looking at the "team portal": `/pay` and
  `/payout-setup` each pass their own line, `/login` and `/set-password` keep the defaults.
- **Three read-only overview actions, and one place that decides where a client has got to.**
  `load_all_payments`, `load_client_overview` and `load_coi_overview` take the dispatch table from 37 to
  **40** entries (41 actions with `admin_login`). All three live under `actions/overview/`, and all three
  join clients, members, motherships and strategies in code rather than through nested PostgREST embeds —
  several flat reads beat teaching the query language two hops. The per-client summary is a single shared
  helper, `overview/shared.ts`'s `summarizeClientPayments`: the COI panel and the client panel answer "where
  is this client up to?" about the SAME clients, and two independent derivations is exactly how one panel
  starts calling a payment finished while the other still shows it waiting. `next_action` comes from
  `buildPaymentSteps` — the very step machine the detail screen draws — rather than a second reading of the
  same columns, because "what is next" is only meaningful if it agrees with the pipeline the admin then
  opens; a step marked inapplicable is skipped rather than reported as work waiting. Payments are read with
  `select "*"` for the same reason: the step machine reads the hard-cost ticks and their timestamps, and a
  narrowed select would make every payment look stalled at the first fee. **The `checkout_token` never
  leaves** — the summary shape has no field for it and no overview panel offers a pay link, exactly as in
  `load_client_payments`; `all_payments` spends it composing `pay_url` and drops it. `coi.ts` reduces
  `stripe_account_id` to a boolean and returns the id to nobody. All three went live **mid-session as
  `iag-admin-api` v24** (`scripts/deploy-function.sh`, HTTP 201) rather than at the wrap-up: the panels below
  read from them and Jake tests against the real project, so an undeployed backend would have made every new
  screen look broken. Post-deploy smoke held — the public pay handler answers 200 `state: "invalid"` on junk,
  authed actions 401 without a session.
- **The three placeholder panels are real screens now, and the overview names are doors.** `CoiOverviewPanel`
  (every COI with firm, level, joined, status, client count, paid-of-total and revenue share to date, each
  row expanding into its own client list) and `ClientOverviewPanel` (ONE ROW PER CLIENT — Jake's call — with
  the COI, the latest strategy, the payment stage, the next action and its owner) are the WIG ports of VFO's
  Member and Client Overview: navy/blue grid cards, a 10px uppercase header band on `var(--wig-input)`, an
  `overflowX` wrapper over a min-width, pills for status. Neither says anything about a payout ACCOUNT — an
  account id is not proof of onboarding, only the live Connect status call is. `AccountingPaymentsPanel`
  lists every payment newest-first and opens the same `PaymentDetail`, taking over the whole area the way
  the client's own Payments tab does. To get there without a second copy of the list, `PaymentRow` and its
  grid moved out of `CoiClients.jsx` into `src/components/PaymentsGrid.jsx`, which the client tab renders
  unchanged and the accounting list renders with `showClient` for a leading Client / COI column; and VFO's
  `useHeaderSort` / `sortByColumn` / `SortHeader` were ported into `ListFilterKit.jsx` (`--wig-*` tokens,
  `#1D64A8` for VFO's blue) so a clicked column header overrides the dropdown sort and a dropdown change
  resets it. Every name on an overview row is a `NameLink` shortcut — the rows do not navigate on click —
  and each one seeds a **return marker**: `openCoiProfile(n, { returnTo })` and
  `openClientProfile(n, id, { clientTab, returnTo })` in `Portal.jsx` write `wigSelectedCoi` /
  `wigSelectedClient` / `wigClientFeatureTab` / `wigCoiReturnTo` after `goToTab` has cleared the sub-state,
  and `returnToOrigin(returnTo)` sends the back link to whichever of the four origins it names. The two new
  client keys are read ONCE in a `useState` initialiser that removes them in the same breath, so a later
  remount lands on the list like any other way in — the same discipline the mothership round trip already
  used.
- **The lists are real tables now, and every "Loading..." is a skeleton.** `CoiOverviewPanel`,
  `ClientOverviewPanel` and `PaymentsGrid` each render a `<table>` on `tableLayout: 'auto'` inside their one
  card, in place of the CSS grid and its min-width wrapper: the browser measures every column against its own
  content and shares the leftover width across all of them, so no single stretchy column can hoard the slack
  and open a gap beside a short value, and the header always sits over the cells it names. Every column is
  left-aligned, money included. The Client Overview row order follows the COI panel's — Client # · Name ·
  Status · COI · Strategy · Payments · Stage · Next action · Owner — and the payments list **drops its "Copy
  pay link" column**: the link is still on the payment's detail screen, one click away through the row, and a
  list is for scanning rather than for firing actions from. Alongside that, VFO's skeleton primitives are
  ported into `src/components/shared/Skeleton.jsx` (`Skeleton`, `SkeletonText`, `SkeletonRow`, `CardShell`,
  `SkeletonCard`, `HeroSkeleton`, `ListHeaderSkeleton`, `SearchFilterSkeleton`, `TableSkeleton`,
  `ProfileTabSkeleton`, `TokenFormSkeleton` on `--wig-*` tokens and the `.wig-skeleton` shimmer that had been
  sitting unused in `styles.css`), with the page-shaped compositions in the same file — `CoiOverviewSkeleton`,
  `ClientOverviewSkeleton`, `PaymentsListSkeleton`, `PaymentDetailSkeleton`, `DirectoryListSkeleton`. Every
  "Loading..." string is gone from the portal. The rule they follow is VFO's: whatever the page already knows
  — the hero, the tab pills, the section eyebrow, the Start New Payment card — renders instantly, and only the
  part still waiting on data is drawn as a skeleton shaped like what is about to arrive.
- **Phase 3 was not started and carries over.** It is the run against real data that the OWED list has been
  asking for: sweep legs B-F, and `rev_paid`'s `Awaiting Payout Account` and `Failed` branches, which no
  live payment has ever taken. The plan is agreed — a second test COI inserted by SQL at `1.1.9999`, the
  slot the allocator reserves, with no payout account for the held path and a bogus account id for the
  failed one; legs B-F exercised by resetting each latch on a test row; the zero-pool guard by a DevTools
  fetch. Nothing about it is blocked; the chat simply ran out before it began.

## 2026-09-03 — Chat 7 (continued): nightly sweep (Phase G)

Phase F finished the money; Phase G finishes the FLOW. Everything the pipeline does happens inside a
webhook or a button press, and both can be interrupted — a Gmail outage swallows a draft, a COI has no
payout account yet, a client simply does not pay. One new PUBLIC action, `run_payment_sweep`, fired
nightly by pg_cron at 10:00 UTC, walks seven legs and re-offers every stalled row to the SAME latched
helper the live path uses. One new action (37 → 38), three migrations (20 → 23), four new `.ts` files,
no new function secret but one new Vault secret, and the backend went **v22 → v23**, deployed live
this session. Full walk-through in `docs/flows/nightly-sweep.md`.

- **The sweep calls nothing of its own.** Every leg hands rows to `runRevenueShare`,
  `draftPaymentConfirmation`, `draftPaymentInvoiceReceipt`, `draftPaymentRequestEmail` or one of the two
  new reminder helpers, each of which owns its column and refuses to act twice. The sweep decides only
  WHICH rows to offer; the helper decides whether anything happens. That is the entire safety argument,
  and it is why the doc's first trap is "never add a leg that writes a state a helper owns" — a second
  writer on `rev_paid` or `invoice_email_sent` would undo it in one commit.
- **Two new reminders, both two BUSINESS days late.** A pay link emailed on a Friday afternoon has not
  been ignored by Sunday morning, so `utils/business-days.ts` ports VFO's `businessDelayCutoffIso`
  verbatim — walk back N weekdays in UTC first, subtract any fractional part as hours after, which is
  what keeps a larger delay from landing later than a smaller one. Latches
  `client_payments.payment_reminder_sent_at` and `members.connect_reminder_sent_at`; neither helper has a
  force flag, because nothing automated should ever raise a second reminder.
- **A reminder carries the SAME link, over the SAME markup.** `paymentLinkButton` moved out of
  `request-email.ts` and `connectSetupButton` into `utils/connect-setup-token.ts`, and the original
  senders now use them too, so the follow-up cannot drift into looking like a second, competing request.
  The COI reminder reuses `ensureConnectSetupToken` — the durable token, unchanged since the first email.
- **The COI leg asks Stripe, not the roster.** `stripe_account_id` proves an account was created and
  nothing more, so each candidate gets a live `GET /v1/accounts/{id}` and is chased only when
  `capabilities.transfers` and `payouts_enabled` say it still cannot be paid. A COI who is already payable
  gets the stamp WITHOUT an email — otherwise a finished row is re-queried at Stripe every night forever —
  and a failed Stripe read gets no stamp at all, because we do not know the answer.
- **`admin_sessions` finally has a cleanup.** Leg G deletes expired sessions, plus `login_attempts` and
  spent `login_setup_tokens` older than 30 days (the throttle window is fifteen MINUTES; the rest is audit
  headroom). It never touches `connect_setup_tokens`, `stripe_events` or `document_numbers` — durable by
  design, the replay guard, and the promise that an issued number is never reissued. That WATCH item is
  gone from the hub.
- **The cron job reads its bearer from Vault at run time.** VFO's `accountant-sweep.sql` pastes the
  service-role key into the schedule, which puts the secret in the repo AND in `cron.job` forever; this
  one selects `iag_service_role_key` out of `vault.decrypted_secrets` inside the job body, so the
  committed file names only the secret and Jake sets the value himself in the Dashboard. A missing secret
  sends an empty bearer, gets the sweep's 401 and does nothing — a no-op, not a half-run. That 401 is the
  only one outside the two credential checks, `admin_login` and `middleware/auth.ts`, and like both of them
  it fires only for a bad credential — so GOTCHA #12 does not apply: no browser can hold a valid bearer,
  and a bad credential is exactly what #12 says SHOULD be a 401.
- **What VFO does that we deliberately did NOT copy.** VFO runs six sweeps; most of what they chase has no
  IAG counterpart. Quarterly charges, membership dues, check reminders, growth plans and personal
  reminders are all VFO product surface we do not have. The 96-hour "bell tier" — a second escalation that
  inserts a notification row — was assessed and dropped because the IAG bell is still visual-only, with no
  table behind it. And the 14-day auto-decline was dropped on principle: VFO closes a stalled onboarding
  by writing `Auto-Declined`, but an unpaid client fee is a debt, not a decision, and nothing automated
  should ever write it off. What survived is the payment-link reminder tier and the sweep skeleton itself.
- **Proved live through the cron command path — which discharges one OWED and opens a narrower one.**
  After GOTCHA #17's key-format fix the job body was run by hand three times: a dry run (candidates
  listed, nothing written), a real run, and a replay. The real run drafted the test payment's
  revenue-share email (leg A) and purged 20 expired `admin_sessions` (leg G); the replay found nothing
  to do, which is the latches doing exactly what the whole design rests on. The hub's "no sweep leg has
  yet run against real data" is therefore DISCHARGED. What replaces it is narrower and still owed: legs
  **B-F** — confirmation, invoice/receipt, request-email and the two reminders — have never had a real
  row to work on, and neither have `rev_paid` `Awaiting Payout Account` or `Failed`, since only
  `succeeded` and `Not Due` have run. The zero-pool guard in `start_client_payment` is code review only.

## 2026-09-03 — Chat 7: automatic COI revenue share (Phase F)

Phase F is the end of the money. The Stripe webhook already booked the payment and issued the
paperwork; now the same clearing moment stamps the whole revenue waterfall onto the `client_payments`
row and TRANSFERS the COI's share to their Stripe Connect account, with a fourth Gmail draft telling
them so. The row is written end to end — Phase C the front half, D the checkout block and
confirmation, E the numbered invoice and receipt, F the nine waterfall columns plus `rev_paid`,
`rev_transfer_id`, `rev_completed_at` and `rev_email_sent_at`. One new action (36 → 37), two
migrations (18 → 20), three new `.ts` files, no new secret, and the backend went **v20 → v21**, then
**v22** for the email layout below — both deployed live this session. Full walk-through in
`docs/flows/client-payment-request.md`.

- **Stamp before money.** `runRevenueShare` writes all nine waterfall columns FIRST, in one update
  conditioned `.is("available_pool", null)`, and every later run reuses what it finds — it never
  recomputes. That ordering is the design, not a convenience: a COI's level moves and a strategy's
  rules are editable in the portal, so a retry that re-snapshotted would pay a share the payment was
  never assessed for, and a transfer sized by numbers nobody kept is a payout with no record of why.
  Losing the stamp claim means another delivery got there first, so the row is re-read, not
  overwritten. `coi_level_at_payment` and `coi_share_pct` finally earn the comment the Phase-C
  migration gave them.
- **The arithmetic moved into `utils/revenue-waterfall.ts`** — pure, IO-free, and a step-for-step
  mirror of `computePreview` in `ClientPaymentForm.jsx`: `round2` at every stage, the admin fee off
  the OFFSET, the flat legal letter, then ERT's percentage off WHAT REMAINS. The admin is shown a
  figure before the client is ever asked for money, so the server has to arrive at the same one, and
  keeping both in one shape means they can be compared by reading them side by side. Numbers from
  PostgREST arrive as strings and a NaN reads as 0, so one unset rule cannot poison the column below
  it.
- **`rev_paid` has four values and one owner.** `succeeded` and `Not Due` are terminal; `Awaiting
  Payout Account` and `Failed` are NOT, deliberately, and leave `rev_completed_at` null — the client
  paid in full and the share is still owed, so it must not read as finished. (VFO's tax pipeline
  learned this the hard way: a due share with no payout account used to fall through to the terminal
  "N/A — No Share Due" and was never paid, never alerted, never retried.) `processing` is the
  in-flight claim. `actions/payments/revenue-share.ts` is the only writer of any of them.
- **Two guards on the transfer, because one is not enough.** The CLAIM moves `rev_paid` to
  `processing` conditioned on the states it expects and asks with `select` what it changed, which
  stops two concurrent webhook deliveries. The `Idempotency-Key` — `revshare-client-<payment_id>`,
  deterministic, never a uuid — stops a transfer that COMMITTED but whose response was lost from
  being created twice on the retry, which the claim cannot help with because from our side that call
  never finished. `stripeFetch` grew one optional header for it and nothing else. The transfer also
  carries `source_transaction` (the PaymentIntent's `latest_charge`), so the payout is traceable to
  the charge the client paid on — but a PaymentIntent that cannot be read is logged and the transfer
  goes ahead without it, because holding a COI's money over a diagnostic lookup is worse.
- **The destination is checked live, not inferred.** `GET /v1/accounts/{id}` and pay only on
  `capabilities.transfers === "active"` AND `payouts_enabled === true` — an id on `members` proves an
  account was created, never that the COI finished onboarding, which is the same reason
  `coi_connect_status` exists. Anything else holds. Note that a held or failed share still answers
  ok: it is an outcome, not a request failure, and a Stripe retry of the clearing event would change
  nothing.
- **A fourth Gmail draft, latched on `rev_email_sent_at`,** from new template row
  `COI_PAYOUT` / `coi_revenue_share` (`send_mode` false, `["RECIPIENT"]`); `email_templates` now holds
  FIVE rows. It is the one payment email addressed to the COI rather than the client, so `RECIPIENT`
  and `COI` resolve to the same address and `CLIENT` is offered for a Cc. `[COI_LEVEL]` and
  `[SHARE_PCT]` read the SNAPSHOT columns, so the email explains the figure that was actually
  transferred. It is drafted only after a transfer succeeds — never for a share that was never due.
- **The COI email was then rebuilt as a WIG-styled layout** (migration 20,
  `20260903130000_coi_revenue_share_email_layout.sql` — an UPDATE in full against the applied seed,
  with `revenue-share.ts`'s fallback constants moved in step). It carries the same information in the
  same order as VFO's member revenue-share email, so a COI who sees both does not have to learn two
  shapes, but none of its styling: a white card on a light ground with a slim navy top rule and an
  orange eyebrow, hairline detail rows, a green received pill and a green-accented share card — a
  sibling of the invoice and receipt PDFs rather than a recolour of somebody else's template. It also
  now quotes the RECEIPT NUMBER (new `[RECEIPT_NUMBER]` token, `receipt_number` added to the literal
  select), which is what lets the COI tie the share to the paperwork the client already has.
- **`retry_revenue_share`** (the one new action) finishes a share the webhook could not, and covers
  all three ways it can be unfinished — held, failed, or transferred with the email undrafted —
  because they are one sequence and the helper decides how far to get. 400 unless the payment
  cleared, 400 on `Not Due`, 400 once it is both transferred and emailed; past those, `force: true`
  always, which the idempotency key makes safe. The payment screen grows **Retry revenue share** and
  **Send revenue share email**, the payments list grows orange "Revenue share held" / "failed" lines
  beside "Invoice not sent", and the detail card now shows the pool, the level, the share, the net
  profit pool, the status and the transfer id.
- **`start_client_payment` refuses a fee that leaves nothing to share.** Before the row is inserted
  it loads the client's COI and the strategy's five rule columns, runs the same `computeWaterfall`,
  and answers 400 "The client fee must cover the hard costs and the processing fee." on a pool of
  zero or less. The form already blocks it, which is exactly why the server does too: the preview is
  DISPLAY ONLY and never trusted, and a fee the hard costs swallow is a typed amount that is wrong —
  a missing digit, or the offset and the fee the wrong way round. Catching it now costs a 400;
  catching it at clearing means a client has already paid.

## 2026-09-02 — Chat 6: payment booking, confirmation, invoice and receipt (Phases D and E)

Phase D closes the loop money opened in Phase C; Phase E puts the paperwork on the end of it. The
Stripe webhook stops being a recorder and becomes a BOOKER: it writes the payment onto its
`client_payments` row, drafts the client's confirmation, and — the moment the money actually CLEARS —
issues a numbered invoice and receipt as PDFs attached to a third draft. All of it survives Stripe
delivering the same event twice. Beside it, the portal grows a real payment screen: the client's
Payments tab is an aligned list whose rows open a detail view with a server-built progress checklist.
Three new actions in Phase D and none in Phase E (33 → 36), four additive migrations (14 → 18),
eleven new `.ts` files (51 → 62), one new secret, and the backend went **v17 → v18** (Phase D code)
→ **v19** (setting `HTML2PDF_API_KEY`, which bumps the version by itself — GOTCHA #3) → **v20**
(Phase E code). Full walk-through in `docs/flows/client-payment-request.md`.

- **The webhook books the payment.** `router/webhooks.ts` still owns only the envelope — signature,
  replay window, mode guard, `stripe_events` upsert — and calls `bookClientPayment` once the raw
  event is durably on file, so a booking bug can never lose the payload it choked on. The call is
  **in process, not over HTTP**: the auth gate would reject a service-role bearer, so a self-call
  would be a 401 dressed up as a chain. Routing is by the metadata Phase C deliberately wrote twice —
  `pipeline=CLIENT_PAYMENT` plus `payment_id`, on both the session and the PaymentIntent — and
  anything else is logged and dropped, so the booker is safe to leave wired up while other Stripe
  work lands beside it.
- **Two branches, one row.** `checkout.session.completed` cross-checks the session's `checkout_token`
  against the row (they can only differ if the link was reissued, in which case that session is
  billing a superseded request), reads the PaymentIntent with `expand[]=payment_method`, and writes
  the checkout block: `payment_status` — **"processing" for ACH**, because an ACH session completes
  with the money still in flight, "succeeded" for a card, which settles inside the session —
  `payment_intent_id`, `payment_method_type`, `acct_last4`, `payment_date`, `confirmation_status`
  "Confirmation Needed". An unknown method is treated as ACH: claiming money has cleared when it has
  not is the more expensive mistake. `payment_intent.succeeded` is the clearing days later —
  "processing" → "succeeded", `payment_date` re-stamped, only the still-null columns backfilled so a
  thinner later read cannot erase the digits the confirmation quotes — and, because Stripe orders
  nothing, it books the row in full itself if it arrives first.
- **Idempotence is a claim, not a hope.** Every write names the status it expects to replace
  (`.is("payment_status", null)`, `.eq("payment_status","processing")`) and asks with `select` which
  rows it actually changed; the loser of that race stops rather than chaining a second confirmation
  email. Which is why the ONLY 500 is a failed `client_payments` read or write — a read that failed
  cannot even tell us whether the payment is booked, so Stripe should retry. A foreign pipeline, an
  unknown row, a token mismatch, an already-booked row, a lost claim, a failed Stripe read and a
  Gmail outage all answer 200, because retrying those forever would change nothing and the raw event
  is already on file for a human to replay.
- **A confirmation email that cannot be sent twice.** New template row `CLIENT_PAYMENT` /
  `client_payment_confirmation` (draft, `["RECIPIENT"]`, `send_mode` false — nobody should be able to
  tell a client their money arrived without a human having seen that it did); `email_templates` now
  holds THREE rows. Tokens `[First Name]`, `[Client Name]`, `[STRATEGY]`, `[TOTAL_FEE]` and
  `[ACCT_LAST4]`, which falls back to `"----"` — obviously unknown, rather than a plausible account
  number. The exactly-once guarantee is a LATCH inside the helper (`confirmation_status === "Sent"`),
  not a property of its caller, and the helper never throws: a Gmail failure leaves the row on
  "Confirmation Needed", the Payments tab shows an orange "Confirmation not sent", and an admin
  resends. A stamp failure after a successful draft is logged only — surfacing it would draft twice.
- **The request email moved into `actions/payments/request-email.ts`.** `start_client_payment` and
  the new resend both call it, so an original and a resend are byte-identical, and the
  `payment_email_sent_at` stamp — the thing the resend guard reads — is written inside the helper
  rather than by whichever caller remembered.
- **Three new actions (33 → 36).** `load_client_payment` returns one payment plus a server-built
  ordered `steps` list. `update_payment_step` ticks `admin_fee` / `legal_fee` / `processing_fee`
  against a whitelist that names the two columns it interpolates — and is **COSMETIC**: those costs
  are settled outside the portal, the tick is an acknowledgement, and nothing downstream reads
  `*_done`. `resend_payment_email` re-drafts either email (`kind` `request|confirmation`) behind the
  same `already_sent_at` + `force` guard as `coi_stripe_connect_request`; a `request` is refused once
  `payment_status` exists, because the link is spent and mailing a dead button is worse than mailing
  nothing. `PUBLIC_HANDLERS` stays 5, `AUTH_HANDLERS` is 30, the dispatch table reads 35 and the
  action count is 36 with `admin_login`.
- **The step machine is server-side, and there is exactly one.** `utils/payment-steps.ts` turns a
  `client_payments` row into the ten-step pipeline in the real order of events — request emailed,
  client submitted, funds cleared, confirmation, invoice and receipt, the three hard costs, COI
  revenue share, revenue-share email — each carrying `done`, `at`, `owner`, `manual`, `applicable`
  and, on the money steps, an `amount` that is null until Phase F. Cloned from VFO's tax step
  builder for the same reason: what "done" means is a property of the row, and two readers deriving
  it independently is how a screen starts lying about whether a client has been paid.
  `update_payment_step` answers the same `{ payment, steps }` shape from the same loader, so the
  screen re-renders from server truth instead of patching its own copy.
- **The Payments tab is a real list, and rows open a real screen.** An aligned CSS grid under a
  column header (Date | Strategy | Offset | Fee | Method | Status | Copy pay link), whose whole row
  is clickable. `PaymentDetail` REPLACES the client hero and pills exactly as an open client replaces
  the COI's — the same nested takeover, one level down — with its own hero, a "← Back to payments"
  `BackLink` under it, a Progress card rendering the server's steps (a done mark, or a real checkbox
  on the three manual ones) and a Details card carrying the email actions: Send payment email, Resend
  payment email, Resend confirmation. The status pill (Awaiting payment / Email not sent / Processing
  / Succeeded in green) and `methodText` are exported from `PaymentDetail` so the row and the detail
  can never disagree, and the shared `Field` moved into `TrackKit` beside `BackLink` and `TrackHero`,
  where CoiSearch, CoiClients and PaymentDetail all read it from.
- **Two migrations (14 → 16), both applied via MCP and committed.** `client_payment_confirmation`
  seeds the template row; `leos_explainer_ert_base` rewrites step 3 of the seeded LEOS explainer to
  say the percentage is taken **from what remains after the hard costs, not from the whole client
  fee** — written as an UPDATE against the live row, and set in full rather than patched with
  `replace()`, so the text in the file is the text in the database. `TaxStrategiesPanel`'s step-3
  card says the same thing now. That clears the OWED item raised in chat 5; Phase F still has to
  implement the rule server-side. Advisor re-run: `"lints": []`, unchanged. Still 12 tables, no new
  tables and no RLS change, so the anon probe is unchanged.
- **A payment that clears now issues an invoice and a receipt.** Every route to
  `payment_status === "succeeded"` — the normal `payment_intent.succeeded` clearing, the out-of-order
  branch, and a card that settled inside checkout — chains `draftPaymentInvoiceReceipt` in process,
  the same way the booking chains the confirmation. For an ACH the two emails are days apart on
  purpose: the confirmation says the transfer started, the invoice and receipt say the money arrived.
  The exactly-once guarantee is a second LATCH, `invoice_email_sent` (+ `invoice_email_sent_at`),
  read inside the helper; the helper refuses outright while the payment is still "processing",
  because an invoice states what was charged and a receipt states that it was paid, and money in
  flight supports neither. Like the confirmation helper it never throws — its caller only has to
  answer Stripe 200.
- **Numbers live in a table, not a sequence — and the insert IS the allocation.** New
  `document_numbers` (uuid id, `type` CHECK `invoice|receipt`, UNIQUE `number`, `client_id` →
  `clients` ON DELETE CASCADE, `payment_id` → `client_payments` ON DELETE SET NULL, an index on
  (`type`, `client_id`), deny-all RLS in the same migration). `allocateDocNumber` counts the rows of
  that type, adds one, zero-pads to four and INSERTS; a `23505` means the number was taken, so it
  bumps and retries. A count alone would collide in two ways a sequence would never notice — a
  `client_number` reused by a renumbered test client, and two payments clearing in the same instant.
  Invoices are numbered on a GLOBAL count (`INV-<client_number>-NNNN`, one continuous business-wide
  run), receipts PER CLIENT (`REC-<client_number>-NNNN`), matching the VFO scheme. Each number is
  written back to the payment row the INSTANT it is allocated, before either PDF is rendered, so a
  retry or a forced resend reuses it rather than burning a second one — a resend never re-allocates.
  And a number is never reissued: deleting a payment leaves its `document_numbers` rows behind with a
  null `payment_id`, so the count still knows the number is spent.
- **Two PDFs, rendered by a service.** `utils/payment-documents-html.ts` builds both documents as
  standalone inline-styled HTML — the same pair VFO issues for a tax engagement (header band,
  From / Bill To row, details panel, schedule table, total band, footer), rebranded and simplified to
  what a client fee is: navy `#0F355A` invoice with `#1D64A8` eyebrows, green `#1b9254` receipt, From
  "Wealth Innovation Group / portal.wealthig.com", the client by name with `Ref: <client_number>` and
  their email, exactly one schedule row and it always reads `✓ Paid`, and on the receipt "Via ACH
  Bank Transfer · Account ending ****<last4>" with a Date Received of `payment_date` while the
  document's own date is today. Every client string is HTML-escaped. `utils/html2pdf.ts` POSTs each
  one to `api.html2pdf.app` and hands back base64. There is no PDF library because there is no room
  for one in the Deno edge runtime, and there is exactly one file that knows the endpoint and the
  key. **New secret `HTML2PDF_API_KEY`** (value set by Jake): read at call time so a rotation needs
  no deploy, never logged — and the service's error BODY is never logged either, because it can echo
  the request and the request carries the key. That secret is what v19 was, and its NAME is now in
  `supabase/.env.local.template` beside the other seven — names only, never a value.
- **Gmail drafts can carry attachments now, and Gmail attachments leave PARKED.** `draftGmail` gained
  an `attachments` option: with any, the message becomes `multipart/mixed` — the HTML body first,
  then one `application/pdf` / base64 part per document, filenames `<INV>.pdf` and `<REC>.pdf` so the
  client can match the sentence to the files. With none, the MIME is byte-identical to what it was,
  which is what made this safe to add underneath two working emails. Still drafts only; still no send
  path anywhere in this system.
- **One new template row and one new `kind`.** `CLIENT_PAYMENT` / `client_payment_invoice_receipt`
  (draft, `["RECIPIENT"]`, `send_mode` false — it carries the client's numbered financial records, so
  nobody should be able to mail it without seeing what is attached); `email_templates` now holds
  FOUR rows. Tokens `[First Name]`, `[Client Name]`, `[STRATEGY]`, `[TOTAL_FEE]`, `[INVOICE_NUMBER]`,
  `[RECEIPT_NUMBER]`, with fallback constants mirroring the seed. Phase E added NO action:
  `resend_payment_email` simply grew a third `kind`, `invoice_receipt`, refused with 400 unless the
  payment has cleared, 503 when Gmail is unreachable and 502 otherwise, behind the same
  `already_sent_at` / `force` prompt as the other two. The action count stays 36.
- **A PDF or Gmail failure is not a lost payment.** The row stays "succeeded" with
  `invoice_email_sent` false and its numbers already stamped; the payments list shows an orange
  "Invoice not sent" under the green pill (stacked with "Confirmation not sent" when a payment owes
  both), and the detail screen's **Send invoice and receipt** button re-runs the helper on the
  numbers it already has. Once they have gone the button reads **Resend invoice and receipt**.
  `PaymentDetail`'s Details card grew Invoice number and Receipt number, the success message names
  them, and `load_client_payments` now returns `invoice_email_sent` / `invoice_email_sent_at` (with
  both numbers) so the list can draw that line without a second read.
- **Two more migrations (16 → 18), both applied via MCP and committed.** `document_numbers` and the
  invoice/receipt template row. The database is now **13 public tables**, so the anon probe covers 13
  — re-run today, `Content-Range: */0` on every one — and the advisor is still `"lints": []`.
- **Proven end to end today on Test Client 1.2.9999-001.** A manual send on an already-cleared row
  produced the 0001 pair; a forced resend re-drafted the same email with the SAME two numbers; then a
  fresh payment run start to finish produced the confirmation and, on clearing, the invoice and
  receipt (the 0002 pair) automatically, with no manual step. The three test rows were deleted
  afterwards — and the 0001 numbers are still on file, unlinked, which is the never-reissued rule
  doing its job.
- **GOTCHA #16: a supabase-js `.select()` must be ONE string literal.** Wrapping a long select with
  `"a, b, " + "c"` widens its type to `string`, collapses the row type to `GenericStringError` and
  turns every property read into a TS2339 — 32 at once, none of them pointing at the select.
  `load-client-payments.ts` gets away with a concatenated select only because its rows are consumed
  as `any`.
- **Superseded hub facts, recorded here.** The OWED item "no resend payment email action" is gone —
  `resend_payment_email` is that action. The OWED item "Phase C frontend is NOT deployed" was stale:
  Phase C shipped as `live-5-client-payments`, `/pay` and the Payments tab are live, and what is now
  worktree-only is the Phase D frontend (the list, the detail screen, the reworded step 3), which
  goes live at the next `npm run deploy` — as does Phase E's (the two number fields, the invoice
  buttons and the "Invoice not sent" line). The OWED item about the unstated ERT base is resolved by
  the migration above. `client_payments` now has Phase D's columns written — `payment_status`,
  `payment_intent_id`, `payment_method_type`, `acct_last4`, `payment_date`, `confirmation_status`,
  `confirmation_sent_at` and the three `*_done`/`*_done_at` pairs — and Phase E's `invoice_number`,
  `receipt_number`, `invoice_email_sent` and `invoice_email_sent_at`, leaving only the waterfall
  amounts and `rev_*` to Phase F. PARKED lost Gmail attachments; the hub's Secrets list gained
  `HTML2PDF_API_KEY`. And the hub's GitHub bullet dropped
  the history behind squash-only: both repos disabled merge commits and rebase after two Phase-1 PRs
  went in as merge commits. Ripple: the backend README's "at 51 files" — the reason MCP
  `deploy_edge_function` no longer fits — now reads 62; the hub's Portal UI bullet was reflowed back
  to the file's wrap width, no fact changed; the SECURITY INVARIANTS box is re-confirmed UNCHANGED at
  this wrap-up, all four invariants identical, wording tightened only.

## 2026-09-02 — Chat 5: client payment requests (Phase C)

Phase C is the first time money is actually asked for. An admin can raise a payment request against
a client from the portal, the client gets an emailed link to a public page, and that page hands them
to Stripe Checkout for an ACH transfer. It is also the first time anything WRITES `client_payments`
— the table has existed unwritten since Phase A. The pipeline still stops at Stripe: every column
from `payment_status` onward stays empty until Phase D books it from the webhook. One additive
migration (14 total), and the backend went **v16 → v17** in one deploy. Full walk-through in
`docs/flows/client-payment-request.md`.

- **Four new actions (29 → 33).** `start_client_payment` (authed) raises the request: it inserts the
  `client_payments` row, creates a Stripe customer for it, mints the `checkout_token` and drafts the
  email carrying the link. `load_client_payments` (authed) is the client profile's payment history.
  `load_pay_link` and `pay_link_checkout` are the fourth and fifth PUBLIC pre-auth handlers, backing
  the new `/pay` page — one quotes the amount, the other charges it. `PUBLIC_HANDLERS` is now 5 and
  `AUTH_HANDLERS` 27, so the dispatch table reads 32 and the action count is 33 with `admin_login`.
- **The row is the pipeline, and it goes in first.** Nothing external can succeed against a payment
  that was never recorded. A Stripe customer failure DELETES the row — a payment with no customer
  can never be paid and would only sit on the screen looking live. A Gmail failure deliberately does
  NOT: the row stays with `payment_email_sent_at` null and the Payments tab shows a red "Email not
  sent", because the request is real and the link works. The stamp itself is written only after
  Gmail accepts the draft, and a stamp failure is logged rather than surfaced, exactly as in Phase B.
- **Cloned from VFO's tax chain, with the deviations recorded** so nobody "fixes" them back. VFO
  runs `automation_TAX_stripecustomer` → `paymentemail` → `/tax-pay` →
  `automation_TAX_stripecheckout`; IAG collapses the first two into ONE authed handler, because
  there is no BoldSign boundary to split the chain on. ACH only — no card option, and any `method`
  field in the body is ignored. No `setup_future_usage`: a client fee is a single payment, so
  storing bank details past the charge would keep data nothing will ever use. The public handlers
  answer failures 200 + `state` (`invalid` / `paid`) per IAG's token rule instead of VFO's 404/400.
  Stripe's return URLs sit on the validated request Origin so localhost testing works, while the
  EMAILED link always uses `PORTAL_BASE`. And a fresh Stripe customer is created per PAYMENT rather
  than per plan, so each payment's Stripe history reads on its own.
- **Metadata is written twice on purpose.** `payment_id`, `client_id`, `checkout_token`,
  `pipeline=CLIENT_PAYMENT` and `payment_kind=client_fee` ride on BOTH the PaymentIntent and the
  Checkout session, because `checkout.session.completed` carries only the session's own metadata —
  without the duplicate the first webhook to arrive could not tell which row completed. Phase D can
  then route on either event. Bank verification is `instant` (Financial Connections), not
  micro-deposits, which would stall a payment for days before it started clearing.
- **`/pay` is a sixth route**, public and session-less, and is registered in `ROUTES` in
  `scripts/emit-route-pages.mjs` (now 5 entries). It quotes the fee on one ACH card, redirects to
  Stripe, and renders a "Payment submitted" card on the `?done=1` return — a plain `AuthShell` card
  standing in until the WIG-branded success landing page lands. Like `/payout-setup` before it, the
  route only exists on the web at the NEXT `npm run deploy`; until then an emailed link 404s.
- **A revenue-share preview that is display only.** The request form recomputes the whole waterfall
  live from the strategy rules, the COI's level and whether its mothership is ERT — admin fee off
  the offset, the flat legal letter, then ERT's percentage, then the pool, the COI's cut and Wealth
  IG's net — and blocks submit if the pool goes negative. None of it is sent: only `strategy_key`,
  `offset_amount`, `total_fee` and `notes` cross the wire, and Phase F will compute the real
  waterfall server-side. **The ERT base was resolved this session** against Jake's "Understanding
  Revenue Share for the LEOS Strategy": step 2 reads "After the administrative fee and legal opinion
  letter have been deducted, ERT receives either 10% (affiliated) or 5% (not affiliated)" — so the
  10%/5% comes off what is left after the two hard costs, not off the whole client fee, and the
  preview was corrected to match. The seeded LEOS `explainer` and the Tax Strategies panel's step-3
  card still state the percentages without naming that base; rewording them is OWED, and Phase F
  must implement the resolved rule server-side. The same document defines the offset amount only as
  what the client fee is "based on" and what the 1.5% admin fee is charged on.
- **`checkout_token` never reaches the browser.** `load_client_payments` spends it composing a
  `pay_url` and strips the field, so the admin screen gets the link and not the credential inside
  it. And any non-null `payment_status` retires a link permanently — both public handlers answer
  `paid` — so a hand-written status kills the pay link with no way to re-open it.
- **Migration 14 seeds ONE `email_templates` row**, `CLIENT_PAYMENT` / `client_payment_request`,
  `to_list` `["RECIPIENT"]` and send_mode false: an email that asks a client to move money should
  not be sendable without a human reading the amount on it first. `email_templates` now holds two
  rows, and the panel's sections changed to match — the old `WIG` heading, which never had a row,
  is replaced by **Client Payments** and **COI Payouts**, so the Phase B row that had been rendering
  under "Other" now has a home. The COI role token is offered on this email so an admin can Cc the
  introducing COI from the panel. Advisor re-run after the migration: `"lints": []`, unchanged. Still
  12 tables, no RLS change.
- **Deployed and tested by click-through, all thirteen steps.** `iag-admin-api` is v17, ACTIVE, 51
  files; post-deploy smoke: both public pay handlers answer 200 `state: "invalid"` on a junk token,
  `start_client_payment` answers 401 with no session. Then, against the local frontend: a first
  client added under test COI `1.2.9999` (which had none), the form gated on the strategy select, the
  preview at offset 500,000 / fee 25,000 reading 7,500 / 7,500 / 1,000 / 9,000 / 1,800 / 7,200, a
  14,000 fee blocked in red, the draft in Gmail with the right subject, amount, button and
  signature, `/pay` on localhost showing one ACH card, Stripe Checkout in sandbox offering only a US
  bank account under the right product name, the Test (OAuth) bank paying through to the "Payment
  submitted" card, and `checkout.session.completed` landing in `stripe_events` carrying
  `pipeline=CLIENT_PAYMENT` / `payment_kind=client_fee` / the row's `payment_id` (session `unpaid`,
  as an ACH in flight should be). Re-opening the paid link still quotes the fee — correct for this
  phase, since nothing writes `payment_status` until D. One test expectation was wrong, not the
  form: a 15,000 fee lands at a pool of exactly zero, so it sent; that row was deleted by hand, and
  the preview gained a clamp so ERT takes nothing once the hard costs exceed the fee. `/pay` is not
  on the web until the next frontend deploy, and there is no "resend payment email" action yet.
- **New GOTCHA #15: in PowerShell, a bare `bash` is the WSL relay stub**, not Git Bash. It resolves
  to `C:\Windows\system32\bash.exe` and, with no Linux distro installed, dies with a
  `WSL (9 - Relay) ERROR: … execvpe(/bin/bash) failed` that reads like a broken deploy script. Git
  Bash here is a scoop install at `~\scoop\apps\git\current\usr\bin\bash.exe` and is not on PATH as
  `bash`, so from PowerShell the deploy is `& "$HOME\scoop\apps\git\current\usr\bin\bash.exe"
  scripts/deploy-function.sh`. Claude's own Bash tool IS Git Bash, which is why the plain command
  works for the agent and fails for Jake in the same repo. Both session prompts now print the
  PowerShell form — **re-copy `SESSION_STARTER.md` and `SESSION_WRAPUP.md`.**

## 2026-09-02 — Chat 4: Stripe Connect onboarding for COIs (Phase B)

Phase B wires the first half of the payout pipeline: a COI can now be given a Stripe Connect Express
account and walked through Stripe's own onboarding, and the portal can say what Stripe actually
thinks of that account. Money still does not move — no transfers, no `client_payments` writes — but
the accounts the sweep will pay into now exist and can be created from the UI. Backend went
v15 → v16 in one deploy, with one additive migration. Proven end to end in Stripe **sandbox**;
live mode stays blocked on Stripe's platform review.

- **Three new actions (26 → 29).** `coi_stripe_connect_request` (authed) creates the Express account
  — `country=US`, transfers capability requested, product description "Wealth Innovation Group
  revenue share payouts", `member_number` in metadata — stamps `members.stripe_account_id`, and
  drafts the email carrying the setup link. `coi_connect_status` (authed) reads the account back
  from Stripe live. `connect_setup_link` is the third PUBLIC pre-auth handler, backing the new
  `/payout-setup` page. Full walk-through in `docs/flows/coi-connect-setup.md`.
- **The emailed link is DURABLE, the Stripe link is not.** One permanent, reusable
  `connect_setup_tokens` row per COI — no expiry, never consumed — and a FRESH Stripe account link
  minted on every click of it, with `refresh_url` looping back to the same page for another. That is
  what makes an email opened weeks later still work, and what makes a resend re-use the same token
  so every message ever sent keeps working. Account links are requested with
  `collection_options[fields]=eventually_due`, so Stripe collects everything up front rather than
  letting a half-set-up account through and freezing its payouts later. Cloned from VFO deliberately.
- **The resend guard sits above every side effect.** `members.connect_setup_email_sent_at` is checked
  before the account is created and before the token is minted, so an unconfirmed second click does
  nothing at all; only `force: true`, sent after the UI's confirm dialog, gets past it. The stamp is
  written only after Gmail accepts the draft, and a stamp failure is logged rather than surfaced —
  telling the admin it failed would just produce a second draft.
- **Status is read, never stored.** No `account.updated` webhook and no polling: the pill refetches
  on profile open, COI switch, the manual Refresh link, and once after a send, matching VFO. Six
  states — `none`, `pending`, `eligible_capped`, `complete`, `mode_mismatch`, `unavailable`.
  `eligible_capped` is the one worth having: payouts and transfers are live but fields are still
  eventually due, which is indistinguishable from `complete` if you look at the database. Having a
  `stripe_account_id` is explicitly NOT a "set up" signal. A missing account triggers one retry with
  the other mode's key, because a sandbox-created account is invisible to the live key and reporting
  that as a plain failure would paint a false red on a healthy account.
- **The first production Gmail flow.** Migration 13 seeds ONE `email_templates` row, `COI_PAYOUT` /
  `coi_connect_setup`, send_mode false and `to_list` `["RECIPIENT"]` — drafts only, which matters
  when the email asks a COI for their SSN and date of birth. `[First Name]` and `[SETUP_LINK]` are
  global regex replacements, not a general renderer; role tokens RECIPIENT / COI / CLIENT resolve
  through a new `utils/email-recipients.ts` that validates and dedupes addresses (one malformed Cc
  makes Gmail reject the whole message). Fallback subject/body constants in the handler mirror the
  seed so a deactivated row still drafts a sane email.
- **IAG-specific deviations from the VFO original**, recorded so nobody "fixes" them back: every
  Stripe call goes through the shared `stripeFetch` with its pinned API version, which gained an
  optional `{ mode }` purely for the cross-mode retry; sandbox comes from `getStripeMode()`; there is
  no sandbox recipient redirect, because IAG only ever drafts; the public handler answers failures as
  200 + `state: "invalid"` following IAG's `/set-password` rule rather than VFO's 404/410; Stripe's
  refresh/return URLs use the validated request Origin so localhost testing works, while the EMAILED
  link always uses `PORTAL_BASE`; and there is no borrowed-account logic.
- **Frontend: a fifth route.** `/payout-setup` is public and session-less, redirects straight to
  Stripe, and renders a "Payment details submitted" card on the `?done=1` return. It is registered in
  `ROUTES` in `scripts/emit-route-pages.mjs` (now 4 entries) — a path people reach from an email has
  to serve a real 200. The Connect card on the COI Profile and Settings panes is now live: account
  id, status pill, Refresh, and Send/Resend.
- **Deploys changed path.** The MCP `deploy_edge_function` tool takes every file of the function
  inline in one call, and at **47 files / ~155 KB** `iag-admin-api` is past what one response can
  carry — an attempt stalled 16 minutes with no version bump. Deploys now run
  `bash scripts/deploy-function.sh`, which streams the same files as a multipart upload to the same
  Supabase Management API endpoint the MCP server calls, reading the access token from the gitignored
  `.mcp.json` and never printing it. Under 10 seconds, HTTP 201. The `supabase` CLI remains forbidden
  for the original reason. New GOTCHAS #13 (the deploy path) and #14 (Windows Python cannot open a
  Git-Bash `/c/` path, which is why the script asks git for the `C:/` form).
- **Tested by click-through**, all ten steps: send from Profile, draft in Gmail with the right
  subject, greeting, button and signature, link → Stripe hosted onboarding → done card, pill reading
  "Account Set up" after Refresh, the resend confirm dialog cancelling cleanly and then producing a
  second draft carrying the SAME token, and the template row visible in the Email Templates panel.
  Test COI `1.2.9999` now carries a sandbox Connect account and stays as the reserved test row.

## 2026-08-28 — Chat 3: the LEOS revenue-share foundation (Phase A)

Phase A of the revenue-share build: the database, the numbering, and the whole UI scaffold that the
payment phases (B–F) will fill in. Nothing takes money yet — no checkout, no webhooks, no email
sending — but every table, identifier and screen those phases need now exists. Backend went
v13 → v15 across two deploys, with six additive migrations.

- **Motherships and a new COI numbering scheme.** A `motherships` table (number PK, `ERT` = 1) names
  the firm a COI sits under, and `member_number` became **`M.T.NNNN` with dots** — mothership, type
  digit, then a GLOBAL zero-padded 4-digit sequence, with `9999` reserved for test rows. Dots
  because the DASH now separates a client's own sequence (`1.1.0007-001`); `utils/coi-number.ts`
  accepts either separator on input and normalises to dots. `coi_type` gained a third value,
  `Other` (digit 3), so the CHECK was dropped and rebuilt. Mothership and type are immutable after
  creation — they are baked into the number, so `update_coi` refuses a change to either with a
  message saying why, rather than ignoring it. `coi_level` (0–4) is editable and drives the payout.
- **Clients, and the payment pipeline's shape.** `clients` hangs off a COI by `member_number` with
  `ON UPDATE CASCADE` (so a renumber follows) and `ON DELETE CASCADE`. `client_payments` was created
  in full — checkout state, the hard costs, the ERT processing fee, the available pool, the COI's
  share and the net profit pool, each stage with its own done/at pair — but nothing writes it yet.
  Two columns are deliberate snapshots: `coi_level_at_payment` and `coi_share_pct`, because a
  payment must keep paying at the level that applied when it was taken.
- **Strategies as editable rule sets.** `strategies` holds the waterfall numbers as data, so tuning
  them never needs a deploy. LEOS is seeded: admin fee 1.5% of the client's offset, a flat $7,500
  legal opinion letter, ERT processing 10% if the COI's mothership is ERT and 5% otherwise, then the
  COI's level share of what remains (0/20/30/40/50%), balance retained by WIG. The Tax Strategies
  panel renders that waterfall as a numbered walk-through with the CURRENT numbers substituted in,
  behind an accordion, with an "Edit Strategy" card that validates every percentage server-side —
  a blank fee box is refused, never coerced to zero.
- **Per-admin tab grants.** `admins.allowed_tabs text[]` plus `admin_update_tabs` (superadmin-only,
  validated against a shared `constants/tabs.ts`, refusing the superadmin floor). The portal grew
  five muted secondary tabs behind a divider — COI Overview, Client Overview, Tax Strategies,
  Automation & Config, Accounting — each gated by the grant list, collapsing to a **More ▾** menu
  under 1180px. A grant takes effect at the grantee's next login, since `allowed_tabs` is baked into
  the session at `admin_login`. This discharges the PARKED "per-admin permission tiers" item.
- **Eleven new actions** (15 → 26): mothership load/add, client CRUD, strategy load/save, email
  template load/save, and `admin_update_tabs`. `save_email_template` serves three payload shapes —
  full edit, single Draft/Send flip, bulk flip — kept disjoint so a bulk flip can never blank a
  subject.
- **UI scaffold.** COI ▾ became two hover flyout sections (COI ▸ and Mothership ▸, each Search /
  KPIs / Add), Mothership Search drills into a firm's COI list and back out again, and every COI now
  has a Clients tab whose open client REPLACES the COI header. Email Templates is functional (the
  table is deliberately empty pending approved copy); COI Overview, Client Overview, Notification
  Editor and Accounting → Payments are honest "coming soon" placeholders.
- **Three standing UI rules**, now recorded in the hub: back links sit UNDER the hero, not above it;
  a name is a link only where it is a genuine shortcut, so rows that already navigate keep plain
  names; and interaction mechanics copy the VFO portal exactly where one exists there — which is how
  a 180ms hover grace timer that VFO does not have got removed again.
- **Auth hardened against transient DB errors.** `middleware/auth.ts` ignored the `error` on both of
  its Supabase reads, so a database blip returned null data, read as "no such session", and answered
  401 — and because the frontend treats any 401 as a dead session, that signed a working admin out.
  Jake hit it twice. Both queries now check their error and return 500 instead, and every 401 path
  logs its reason and action. The VFO portal still carries the same bug across six queries, recorded
  as OWED. New GOTCHAS #10 (the Supabase MCP PAT expires), #11 (MCP writes need a machine-local
  allowlist entry) and #12 (never 401 a server-side failure).

## 2026-08-27 — Chat 2: Wealth IG rebrand + the COI portal

The portal stopped being a bootstrap and became the product: rebranded to Wealth Innovation Group,
restyled as a clone of the VFO admin portal, and given a real COI (Centre of Influence) management
surface plus superadmin-managed admin accounts. Backend went v11 → v13 across two deploys, with two
additive migrations.

- **Rebrand to Wealth IG Portal.** Nothing user-facing says "IAG Portal" any more. Palette sampled
  from the supplied logo file rather than guessed: navy `#0F355A`, orange `#EE6A33`, with
  `#1D64A8` / `#2E86C7` / `#3D9BE0` filling out the blues. The logo JPG was processed into
  transparent PNGs — full lockup and mark-only, each in white and colour — plus a favicon; the
  header uses the mark alone so it can be sized up in a 58px bar. "IAG" survives only as
  infrastructure names (repo slugs, the `iag-admin-api` function, the `iag_session` storage key)
  and in two chat-1 test actions, now recorded as OWED.
- **VFO look, cloned.** Ported VFO's whole visual system to `--wig-*` CSS variables: light and dark
  palettes, Inter, the radial page halo, skeleton shimmer, scrollbars, and the inline-style-object
  convention its components use. Dark mode is signed-in only, remembered per device in
  `localStorage`. New landing page (navy gradient, single Admin card), split-screen sign-in, and a
  portal shell with a sticky navy header — bell, name, Settings, Sign Out — over a tab bar whose
  **COI ▾** dropdown carries COI Search / COI KPIs / Add COI. The decorative rosette VFO uses was
  replaced with a chevron motif echoing the WIG mark.
- **COI management.** `members` gained `coi_type` (Advisor|Accountant), `status` (Active|Lost),
  `personal_email`, `join_date`, `notes` and later `stripe_account_id`, all CHECK-constrained or
  nullable so no backfill was needed. COI Search clones VFO's advisor directory — live search,
  multi-select filter, sort, card rows with a status dot; COI KPIs clones the gradient hero with
  clickable status lenses, a type breakdown and a donut; Add COI clones the add form. Opening a COI
  gives a hero plus a **Profile ▾** pill dropdown: Profile (details + Stripe Connect card), Edit
  Profile, and Settings (Stripe Connect + a red Danger Zone with a two-step delete). Backed by
  `add_coi`, `update_coi` and `delete_coi`, which share validation wording so the add and edit forms
  cannot disagree about what a valid COI is.
- **Admin Editor.** A superadmin-only header pill opens a roster with Superadmin and Setup-pending
  chips, an Add Admin form, per-row "New setup link", and a guarded delete. Four new actions —
  `load_admins`, `add_admin`, `issue_setup_link`, `delete_admin` — each 403-gated on
  `auth.isSuperadmin` inside the handler, because the auth gate proves a session, not a rank. New
  admins are created with a NULL passcode and activate themselves through a 14-day single-use
  `/set-password` link, copied by hand from the UI. Documented end-to-end in
  `docs/flows/admin-invite.md`.
- **Settings.** VFO's exact two-card layout: Account Settings (readonly email, new + confirm
  passcode) and Appearance (light/dark). `update_passcode` takes its target from the SESSION and
  never from the payload, hashes with the same salted PBKDF2 helper as the setup flow, and revokes
  the admin's OTHER sessions on success — VFO documents client-only logout as an accepted gap, so
  this is deliberately stricter.
- **Security parity audit.** Extracted all 73 documented security requirements from the VFO docs and
  diffed them against this portal. Already matching: the four invariants, PBKDF2-210k with
  constant-time compare, 32-byte session tokens with 8h expiry and delete-on-discovery,
  sessionStorage-only sessions, the 5-per-identifier / 20-per-IP throttle checked before the
  credential lookup, CORS origin allowlist, the 2MB body cap, and Stripe HMAC with a 5-minute replay
  window. Stricter here on three counts: passcode minimum 8 vs 6, constant-time webhook signature
  compare vs `===`, and session revocation on passcode change. Two real gaps found and closed — the
  password-manager autofill trap on the login form (GOTCHA #9) and clearing portal UI state on a
  fresh sign-in. Self-service password reset stays absent, which is itself VFO parity: they exclude
  admins from that flow by design.
- **Fixed: the anon RLS probe was a check that could never fail.** The chat-1 hub documented it as a
  `curl -I` HEAD request expecting `Content-Range: */0`; HEAD actually answers `*/*` on a locked and
  an open table alike. Replaced with a GET carrying `Prefer: count=exact`, which returns a genuine
  `*/0` (GOTCHA #7). All six tables re-verified clean under the corrected command after both
  migrations.
- **Also recorded:** `.ilike()` is unsafe for email matching because `_` and `%` are LIKE wildcards
  (GOTCHA #8) — caught in review before it shipped.

## 2026-08-21 — Chat 1: bootstrap complete

The IAG Portal went from nothing to live in one chat: two repos, a Supabase project, a deployed
edge function, a public frontend on its own domain, and proven Stripe and Gmail integrations.

**A note on the one-entry rule.** This entry covers the whole bootstrap, but it did NOT ship as one
commit. Chat 1's Phase 1 produced two PRs that were merged before the repo was locked to squash-only
— and both went in as merge commits, which is what prompted that setting. The remaining work is the
`claude/chat1-build` branch in each repo, which squash-merges normally. So: three merges to `main`
per repo for this one entry, honestly recorded rather than pretended away.

- **Repos and auth.** `fabot-wealthig/iag-portal` (public, frontend) and
  `fabot-wealthig/iag-edge-functions` (private, backend). HTTPS remotes through Git Credential
  Manager, with per-repo `credential.useHttpPath true` and a global scoped
  `credential.https://github.com/fabot-wealthig.useHttpPath true`. The global one is not optional:
  `gh-pages` pushes from its own cache clone, which ignores repo-local config (GOTCHA #2). After the
  two Phase-1 merge commits, both repos were set to **squash-only** — merge commits and rebase
  merging are now disabled in GitHub repo settings.
- **Docs.** Seeded `docs/`: this changelog, `GOTCHAS.md`, the `SESSION_REFERENCE.md` hub, and the
  two hand-pasted prompts in `docs/prompts/`. The hub shipped as a skeleton and was rewritten into
  the real hub at wrap-up. Established the worktree workflow every later chat uses: work happens in
  `<repo>\.claude\worktrees\<branch>` and `main` is written only by a squashed merge — the bootstrap
  base commits being the one deliberate exception.
- **Supabase and MCP.** Project `gqznnyccridnpipjipeq`. Wired a project-scoped MCP server
  `supabase-iag` via a gitignored `.mcp.json`. All SQL and all function deploys go through MCP; the
  `supabase` CLI is deliberately never used here, because its single machine-wide login belongs to
  the VFO account (GOTCHA #5). First MCP load needed two app restarts (GOTCHA #6).
- **Schema, RLS, advisor.** Four migrations, each applied via MCP and committed as a file:
  `admin_auth`, `lock_down_rls_auto_enable`, `members`, `stripe_events`. Six public tables —
  `admins`, `admin_sessions`, `login_attempts`, `login_setup_tokens`, `members`, `stripe_events` —
  every one RLS-enabled with a deny-all policy in the same migration that creates it. An anon-key
  probe returns `Content-Range: */0` on all six, and the security advisor is green with zero
  findings. `lock_down_rls_auto_enable` exists because a Supabase-provisioned SECURITY DEFINER
  function arrived without a pinned `search_path`; it now pins it and revokes EXECUTE from `public`.
- **Edge function.** `iag-admin-api`, Deno 2, `verify_jwt: false` because authentication is custom
  and handled inside the function. Seven actions: `admin_login` (dispatched directly in `index.ts`,
  since it needs the client IP for throttling), the pre-auth pair `load_login_setup` and
  `submit_login_setup`, and the authed `ping`, `load_members`, `create_test_checkout`, and
  `admin_test_draft`. Auth is custom sessions (8h, `login_type` `"admin"`) over PBKDF2 210k salted
  passcodes, with a 5-per-identifier / 20-per-IP-per-15-min login throttle and a superadmin floor of
  `fabot@wealthig.com`. Jake's admin row was bootstrapped through the `/set-password` one-time-token
  flow. Live at version 11 — which is not a deploy count: Supabase bumps the version on secret
  writes too, and only three of those eleven bumps were code (GOTCHA #3).
- **Frontend live.** Vite + React portal (admin login, set-password, members) deployed to
  https://portal.wealthig.com via GitHub Pages from the `gh-pages` branch, custom domain through a
  Squarespace CNAME `portal` → `fabot-wealthig.github.io`, HTTPS cert provisioned and Enforce HTTPS
  on. `npm run deploy` IS the production deploy.
- **Stripe proven.** A brand-new account, wholly separate from VFO's. Test-mode and live-mode
  webhook endpoints both registered against the function URL. Signature verification is done by hand
  (HMAC with a constant-time compare) rather than via the SDK. End-to-end proof: a $5.00 test
  checkout paid with the 4242 card produced `checkout.session.completed` and
  `payment_intent.succeeded`, both verified and upserted into `stripe_events`. `STRIPE_MODE` in
  `utils/stripe.ts` is hardcoded `"sandbox"`, so live-mode events are skipped with a logged mode
  mismatch. Stripe Connect is enabled but its platform verification is still pending review.
- **Gmail proven.** Google Cloud project "IAG Portal" in the wealthig.com org with an INTERNAL
  consent screen, which is what makes the refresh token non-expiring. OAuth client minted a refresh
  token scoped to `gmail.compose`, and `admin_test_draft` created a real draft in
  `fabot@wealthig.com`'s Drafts. Drafts only — nothing is ever sent.
- **Fixed: the `apikey` CORS bug.** The frontend API client sent a Supabase `apikey` header out of
  habit, but this function is not PostgREST and its `Access-Control-Allow-Headers` allows only
  `Content-Type, Authorization` — so every call died at preflight with an opaque browser error. The
  header was removed from `src/lib/api.js` (GOTCHA #4).
- **Changed: passcode minimum raised to 8** characters, up from the 6 that VFO uses.
