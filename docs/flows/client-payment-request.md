# FLOW — Client payment request

How a client is asked for a strategy fee, pays it by ACH — or, on the Implementation Fee, by card —
and gets booked. Spans the **Tax Strategies** tab, where the request is raised, the client
**Payments** tab and the payment detail screen, where it is tracked (frontend), the authed actions
that raise the request and read it back, the public `/pay` page, the two PUBLIC actions behind the
emailed link — one quotes the amount, one charges it — and the Stripe webhook that books the money
onto the row and then issues the paperwork for it.

**The money IS booked — and now paid out.** All four emails are Gmail DRAFTS unless their template's
Draft / Send switch is on Send (since 2026-10-07: drafted, then sent at once — `utils/send-email.ts`,
`flows/notifications.md` `email_send_failed`). But the pipeline no longer stops at Stripe:
since Phase D the webhook writes `payment_status` and the rest of the checkout block onto the row and
drafts the confirmation on an ACH booking, since Phase E a payment that CLEARS is also issued a
numbered invoice and receipt, rendered to PDF and attached to a third draft, and since Phase F that
same clearing stamps the whole revenue waterfall onto the row and TRANSFERS the COI's share to their
Stripe Connect account — and, since chat 15, the legal letter (or NBDT's attorney fee) and the
administration fee to the PAYEES the request named (*Hard costs by transfer*, step 40;
`flows/hard-cost-payees.md`). The row is now written end to end.

**And a second kind of record shares the pipeline.** On Boxhouse, 831(b), MDCD, Cost Segregation,
Film Deduction, R&D Credits, Consulting Fee and Closehaul the client pays the PROVIDER, never this portal — nothing is charged here and nothing is emailed to
the client — and the records are raised by recording the provider's lump sum as a RECEIPT, which is
its own flow: `docs/flows/provider-receipts.md`. Everything below the Available Revenue Pool is then
the same code on the same columns. What the two pipelines share is *Provider-funded records*, below;
everything between here and it is the client-funded path — LEOS, and the two strategies that are
LEOS's pipeline with a different fee block under it (LEOS V2, chat 25, is LEOS itself with a 0% administration fee —
`flows/hard-cost-payees.md`): the Implementation Fee, where the fee IS the
pool (*The Implementation Fee*, next), and the Nevada Bank Dynasty Trust, where ONE percentage hard
cost comes off it first (*The Nevada Bank Dynasty Trust*, after that).

## The Implementation Fee — the second client-funded shape

**One fee, nothing under it.** `IMPL_FEE` ("Implementation Fee", model `client_fee_pool`,
`funded_by = 'client'`, seeded active by `20260915100000_cost_seg_and_implementation_fee.sql`) is
billed through this portal exactly as LEOS is — the same request form, the same pay link, the same
webhook, the same documents — and then takes NONE of LEOS's arithmetic: the fee the client pays IS
the Available Revenue Pool. It is the strategy's `model` that says so, not `funded_by` — the client
funds both — and `client_payments.strategy_model` snapshots the answer onto the row when
`start_client_payment` inserts it, for the same reason `funded_by` is snapshotted: the step machine
is handed the row and nothing else. A NULL `strategy_model` reads as LEOS, which is what every row
raised before the column existed is and what the migration backfilled them to.

- **The form asks ONE field.** On a `client_fee_pool` strategy `ClientPaymentForm` renders a "Fee
  details" block with a single **Fee amount** — no offset, no "Legal opinion letter required"
  checkbox — above a `ClientFeePoolPreview` (`computeClientFeePoolPreview` in
  `src/lib/revenuePreview.js`, DISPLAY ONLY like the other two) showing the fee, the pool (the same
  figure, said twice on purpose — the second line is what the COI's share is a percentage of), the
  COI's ladder share and the net. The body carries `total_fee` and nothing else. `start_client_payment`
  does not read `offset_amount` or `legal_fee_waived` on that model: the row goes in with
  `offset_amount` **NULL** — not zero, which is a figure the waterfall would act on — and
  `legal_fee_waived` **false**, because there was no letter and the column must not claim one was
  skipped.
- **`computeWaterfall` has a `client_fee_pool` branch.** `admin_fee_amount`, `legal_fee_amount`,
  `processing_pct` and `processing_fee_amount` all come back **0** — zero rather than absent, so the
  screen can total them — `available_pool` is `round2(total_fee)`, the COI takes pool × the level's
  entry in `level_percentages`, and `coi_paid_via_ert` is **false**: there is no Path A on this model
  at all. Its one rule of its own is the **excluded motherships**. `isExcludedMothership(rules,
  mothership)` answers true when the COI's `mothership_number` is in
  `strategies.rules.excluded_motherships` — compared as NUMBERS, because the list is edited through a
  form; a COI with no mothership matches nothing — and then `coi_share_pct` is **0**, which lands on
  the existing `"Not Due"` state rather than a new one. The list holds **Tax Hive (`33`)** since
  migration 86 and **DDP (`47`)** since migration 88 (IAG, 2026-10-09 / 2026-10-12); ERT (`1`) was seeded on it and taken OFF — ERT itself is not paid on
  an Implementation Fee (it has no processing fee or Path A here anyway), but ERT's COIs ARE, by this
  portal on the level ladder like any other COI. Neither DDP nor its COIs are paid on it (Beth,
  2026-10-12). The Tax Strategies card's ERT callout follows the list: ERT listed → "NOT paid on this
  strategy at all", unlisted → "ARE paid by this portal… on the level ladder". The list is edited on the Tax Strategies edit form as a mothership dropdown plus chips, and
  `save_strategy` checks every entry against `motherships` (400 `Unknown mothership number: <n>`),
  deduping and sorting before it stores — a typo there would quietly pay a COI their full share.
  Since chat 14 the rule is not this model's alone: `computeProviderWaterfall` reads the same list,
  first, on provider rows, where Film Deduction, R&D Credits and Consulting Fee list ERT because ERT pays
  those COIs itself; one `validateExcludedMotherships` helper in `save_strategy` checks it on
  `client_fee_pool`, `pass_through` and `hourly_rate`, and requires the array on all three
  (*Provider-funded records*, below).
- **The pay page offers two ways to pay** (while ACH is on; *How a client may pay*, below, once it is
  off). `load_pay_link` answers `accepts_card: true` only when
  the strategy's `model` is `client_fee_pool`, and `PayPage.jsx` then draws a second `OptionCard` —
  "Credit / Debit Card", badge "2.9% + $0.30 Fee" — under an "— or —" divider beside the ACH card,
  copied from VFO's AccountantPayPage. **A card is grossed up**: the headline is
  `Math.round((fee + 0.30) / (1 - 0.029) * 100) / 100`, with the difference on its own "Card
  Processing Fee (2.9% + $0.30)" line, so the CLIENT pays Stripe's fee and IAG nets the whole
  fee. `pay_link_checkout` reads `body.method` **only on that model** — `"card"` is the one value
  that changes anything; anything else, on any model, is ACH — mints the session with
  `payment_method_types[]=card` and the same grossed-up `unit_amount`, and omits the manual-bank-entry
  warning (`custom_text[submit][message]`, step 8) — a card session has no bank to sign in to. The `[PAYMENT_METHODS_NOTE]` token in the request and reminder emails
  (`utils/payment-methods-note.ts`) tells the client before they choose: the card sentence, fee
  included, on `client_fee_pool`; the bank-only sentence everywhere else.
- **`card_processing_fee` is what Stripe actually took.** `bookClientPayment` reads `amount_received`
  off the PaymentIntent and stamps `card_processing_fee = round2(amount_received − total_fee)`,
  clamped at 0, on a card only; an ACH leaves the column NULL rather than writing a zero fee nobody
  charged. It is the CLIENT'S cost and never revenue: it appears on the two documents and on the
  detail screen ("Card processing fee $X (paid by the client)") and nowhere in the waterfall,
  whose pool is `total_fee`.
- **A card skips the confirmation email.** A card settles inside the session, so the checkout branch
  books it `"succeeded"` on the spot with `confirmation_status` **`"Not Needed"`** — the third value
  beside "Confirmation Needed" and "Sent" — and chains the invoice, the receipt and the revenue share
  immediately; those two documents ARE the confirmation (VFO's rule: that email is written for money
  still in flight). An ACH books `"processing"` with "Confirmation Needed" and is confirmed as before.
  The out-of-order `payment_intent.succeeded` branch stamps "Not Needed" for the same reason.
  `draftPaymentConfirmation` and `resend_payment_email` both refuse a "Not Needed" row with "No
  confirmation email is sent on a payment that settled on booking: the invoice and receipt are the
  confirmation." — `force` does NOT get past it, because force is for an email that was owed and went
  astray — the detail screen hides the Resend confirmation button on such a row, and sweep leg B,
  whose predicate names "Confirmation Needed" exactly, excludes it by construction.
- **Steps that never happened are ABSENT.** `buildPaymentSteps` drops the three hard-cost steps on a
  `client_fee_pool` row and the confirmation step on a "Not Needed" row — absent, not greyed: "greyed
  out with a reason" is for a step this pipeline HAS and this row lost (a waived letter, a share
  never due), not for a stage that was never part of the journey. A card-paid Implementation Fee
  therefore lists six steps and an ACH-paid one seven; the money steps still sum to `total_fee`,
  because an absent step carries no amount and on this strategy the fee is the pool.
- **The documents carry the card fee.** When a card fee was actually taken, the invoice's schedule
  grows a "Card Processing Fee (2.9% + $0.30)" row and a **Total Charged** row — the `✓ Paid` badge
  moves down to it — and its total band reads "Total Charged"; the receipt's band reads "Total
  Charged (incl. card fee)" over a **Card Fee Breakdown** box (the fee, the card fee, the total). With
  no card fee both documents are byte-identical to an ACH's. The receipt's method line reads "Via
  Credit/Debit Card · ending ****<last4>".
- **The fee is called what it is.** `utils/fee-label.ts` `clientFeeLabel(strategy, fallback)`
  appends " Client Fee" to the strategy's name — "LEOS Client Fee" — EXCEPT on `client_fee_pool`,
  where the name already is the charge and would otherwise print "Implementation Fee Client Fee" on a
  document a client keeps. The pay page label, the Stripe line item ("Implementation Fee -
  (<client_number>) <Name>") and both documents all ask it.
- **Several strategies on one invoice (chat 25, migration 92).** A client implementing several
  strategies is billed ONE Implementation Fee with a line per strategy — "LEOS Implementation Fee
  $5,000 / MDCD Implementation Fee $3,500" (Olivia via Brittany, 2026-10-26: both are IAG implementation
  fees, never what the client pays a provider; the strategy is named MDCD since migration 112,
  2026-11-23, its internal key still `DCD`, and lines on invoices issued before then keep "DCD"). The form's fee is
  `FeeLinesField` (`src/components/shared/FeeLinesField.jsx`): a Strategy select and an amount per
  line, "+ Add a line" (up to 10), a Total under two or more; one line left on "None (Implementation
  Fee)" is the plain fee and sends `total_fee` only. Any active strategy but the Implementation Fee
  itself may be a line, provider-funded ones included (the line is IAG's fee FOR that strategy; the
  provider's money still arrives on its own receipt), each once. `utils/fee-lines.ts` `parseFeeLines`
  validates them in `start_client_payment` and `edit_payment_request` (`client_fee_pool` only, else
  400), snapshots each label as `<line strategy name> <request strategy name>`, and makes `total_fee`
  their sum in CENTS (a sent `total_fee` that differs is a 400). **A line may carry an optional
  description** (Brittany 2026-10-27; up to 80 characters, a box under any line that names a
  strategy): the label becomes `<…> - <description>`, e.g. "LEOS Implementation Fee - 2026 tax year",
  so everything below that shows the label shows it, and the grids show `<strategy> - <description>`.
  They live on `client_payments.fee_lines` (jsonb, `[{strategy_key, label, amount, description?}]`,
  NULL = no lines, CHECK array of 1–10). `total_fee` stays the charge and the POOL: the split is
  unchanged (every line is shared like the Implementation Fee, MDCD's included, Brittany 2026-10-27). The client sees the lines on `/pay` (`load_pay_link` `fee_lines`, label + amount only), in
  Stripe Checkout (one line item each and, on a card, "Card Processing Fee (2.9% + $0.30)" as its own
  item = the grossed-up total minus the lines, so the session still charges exactly the grossed-up
  total; lines that do not sum to `total_fee` fall back to the one item), and on the invoice (a row
  per line in the panel and the Payment Schedule, then a bold "Total Client Fee" row carrying the
  badge; the footer names the lines) and the receipt (a row per line in Payment Details and in the
  Card Fee Breakdown). The emails are UNCHANGED — they state the total. A row with no lines renders
  every one of those exactly as before. The payment detail's Details card lists the lines above Total fee,
  and the list grids (`PaymentsGrid`, Client Overview) list them under the strategy name as bullets, the
  row growing (Jake, 2026-10-27): `fee_line_names` (`feeLineNames`: each line's CURRENT strategy name +
  amount) on `load_all_payments`, `load_client_payments` and `load_client_overview`, drawn by `FeeLineList`.
- **Tax Strategies lists its payments.** Every client-funded strategy's card carries a **Payments**
  list (`StrategyPayments` in `TaxStrategiesPanel.jsx`: the shared `PaymentsGrid` over
  `load_all_payments`, filtered by `strategy_key`), the twin of the provider cards' Receipts. A row
  opens the payment inside its COI with `returnTo: 'tax_strategies'`, so the first back link the
  admin sees returns to the tab.

## The Nevada Bank Dynasty Trust — the third client-funded shape

**One hard cost, and it is a PERCENTAGE of the fee.** `NBDT` ("Nevada Bank Dynasty Trust", model
`fee_pct_waterfall`, `funded_by = 'client'`, seeded active by `20260917100000_nbdt_strategy.sql`,
which also widens `strategies_model_check` to SEVEN) is billed through this portal exactly as LEOS is
— the same request form, the same pay link, the same webhook, the same documents — and then takes
almost none of LEOS's arithmetic: the attorney takes `rules.attorney_fee_pct` (60 today) percent OF
THE CLIENT'S FEE, and what is left IS the Available Revenue Pool. It fits neither shape already here,
which is WHY it is a seventh `model` rather than a rules tweak: `fee_waterfall` cannot describe it
because there is no offset for an administration fee to be a percentage OF and no letter to waive,
and `client_fee_pool` cannot because a cost genuinely does come off the fee first. Jake's PDF says
the fee structure is "exactly like LEOS"; what sits under it is not.

- **The form asks ONE field, like the Implementation Fee.** On a `fee_pct_waterfall` strategy
  `ClientPaymentForm` renders the "Fee details" block with a single **Fee amount** — no offset, no
  "Legal opinion letter required" checkbox — above a `FeePctWaterfallPreview`
  (`computeFeePctWaterfallPreview` in `src/lib/revenuePreview.js`, DISPLAY ONLY like the other
  three): the client fee, the attorney's line, the pool, the COI's share — carrying the "Paid to ERT
  outside the portal" note on Path A — and the net. Since chat 15 the block also asks the **Legal
  firm** the attorney fee is transferred to (always: nothing here is waivable) and carries the
  optional fee discount; the body is `total_fee`, `legal_fee_payee_id` and any discount.
  `start_client_payment` groups this model with `client_fee_pool` behind one **`feeOnly`** flag: only
  `total_fee` is read, `offset_amount` goes in **NULL** — not zero, which is a figure the waterfall
  would act on — and `legal_fee_waived` **false**, because the attorney fee is not the opinion letter
  and nothing was skipped. The pool guard applies unchanged.
- **`computeWaterfall` has a `fee_pct_waterfall` branch.** `legal_fee_amount` is `round2(total_fee ×
  attorney_fee_pct / 100)` and `available_pool` is `round2(total_fee − legal_fee_amount)`;
  `admin_fee_amount`, `processing_pct` and `processing_fee_amount` all come back **0** — zero rather
  than absent, so the screen can total them. The attorney fee is stamped on the EXISTING
  `legal_fee_amount` column because it is the same kind of figure, a legal cost — transferred to the
  chosen legal firm since chat 15 — and a second legal column would give one payment two legal lines that could disagree.
  **Path A here needs BOTH flags** — mothership 1 (ERT) or 46 (VFO, `pathAMothership`, IAG 2026-12-18) AND the strategy's `affiliated_via_ert`
  (the field `StrategyRules` gained for this), unlike the LEOS branch, which reads the mothership
  alone and was safe doing so while LEOS was the only client-funded shape. On Path A the COI takes
  `affiliated_share_pct` (60) of the POOL, `coi_paid_via_ert` is **true**, `rev_paid` is `"Via ERT"`
  and the manual `ert_share` tick is the completion; everyone else takes the level's entry in
  `level_percentages` (0/20/30/40/50) and is paid by transfer. **A firm under ERT paid directly**
  (the ERT split, 2026-12-09) splits Path A instead — on NBDT the COI 40% by transfer and ERT 20%
  checked off, on LEOS / LEOS V2 the COI 50% and ERT nothing of the pool (its processing fee unchanged):
  `flows/coi-connect-setup.md` *Firms under ERT paid directly*. `save_strategy` validates
  `rules.attorney_fee_pct` as a 0-to-100 percentage (400 "Attorney fee must be a percentage between 0
  and 100.") and writes `rules = { attorney_fee_pct }`; `affiliated_share_pct` is checked by the
  existing `affiliated_via_ert` block.
- **The hard-cost block is ONE step, and it is never waived.** On a row whose `strategy_model`
  snapshot is `fee_pct_waterfall`, `buildPaymentSteps` spreads a single step where LEOS has three:
  key **`legal_fee`** — already in `update_payment_step`'s whitelist, so there is no new tick to
  allow — label "Attorney fee paid", action "Pay attorney fee", manual, owner **Admin**, amount
  `legal_fee_amount`; on a row that names a legal firm (every NBDT request since chat 15) it is the
  transfer form instead — a state pill and Retry, never a tick (step 40). `admin_fee` and `processing_fee` are **ABSENT**, by standing rule 7: this
  pipeline never had them, and greyed-with-a-reason is for a step a row LOST. There is no waiver on
  this model at all — the PDF's attorney fee is a percentage the trust always pays — so the step is
  never greyed either, and `legal_fee_waived` stays false on every row.
- **The detail screen hides the offset and names the attorney.** `PaymentDetail` drops the "Offset
  amount" field on this model — there is no offset, and a dash there would read as one nobody typed —
  and renders an **Attorney fee** field from `legal_fee_amount` beside the rest of the waterfall. On
  the Tax Strategies tab the strategy renders BY ITS MODEL like every other: `feePctWaterfallSteps`
  in `TaxStrategiesPanel.jsx` explains it in five steps with the level chips and the via-ERT variant
  of the ERT callout, and `EditFeePctWaterfall` edits the attorney percentage and the ERT-affiliated
  share above the ladder — both live in `strategies`, so tuning either never needs a deploy.
- **Everything else is LEOS's pipeline, untouched.** It is **ACH only** until ACH is off (*How a client
  may pay*) — `load_pay_link` answers
  `accepts_card` **false**, `pay_link_checkout` consults `body.method` on `client_fee_pool` and
  nowhere else, and `[PAYMENT_METHODS_NOTE]` prints the bank-only sentence — which is the PDF's
  decision, not a limitation. `clientFeeLabel` appends " Client Fee" as it does on LEOS, so every
  document, the pay page and the Stripe line item read "Nevada Bank Dynasty Trust Client Fee".
  Checkout, the booking, the confirmation, the invoice and receipt, the revenue share, the sweep, the
  bell and the **Payments** list under the strategy's card are the same code on the same columns.
  There was no new table and no RLS change, and the action count stayed **50** (it is 55 since
  chat 15's payee actions and `retry_hard_cost`, v: 2026-09-22).

## How a client may pay — ACH off, card and wire (IAG, 2026-11-23)

From December 1 IAG stops taking ACH: the pay link takes a card, the 2.9% + $0.30 always the client's, on
EVERY client strategy (Jake: "keep paying by card the same way always fee with card"), and the page
carries wire instructions.

- **One answer, `utils/payment-options.ts`.** `payMethodsFor(options, { sandbox, model })` → `{ ach, card,
  wire }`, read by `load_pay_link`, `pay_link_checkout` and the request, reminder and failed emails, so
  none offers a method another refuses. ACH on: exactly the old rules. ACH off: card on every model, and
  the wire instructions. One row, `payment_options` (migration 113, deny-all): `ach_off_on` (NULL = on; off
  from midnight EASTERN that day, no deploy, no cron), `sandbox_ach_off` (off now for sandbox payments, the
  way to test it), `wire_instructions`.
- **The screen:** Automation & Config → **Payment Methods** (`PaymentMethodsPanel.jsx`, superadmins; `load_payment_options` /
  `save_payment_options`). ACH cannot be turned off with no wire instructions (400). Every change rings
  `payment_methods_changed` (superadmins, never with the bank details in it): the instructions are where
  clients send money. Clearing the date turns ACH back on.
- **The page:** `accepts_ach`, `accepts_card`, `wire: { instructions, reference }` (the client number). The Wire card
  opens the instructions; it charges nothing, and an admin presses **Wire received** (*Paid by wire*).
  The instructions are ONLY ever on the page, never in an email.
- **The checkout never falls back.** With ACH off, anything but an explicit `"card"` is a 400 asking the
  client to reload: a stale page must not bill a card fee it never showed. Options that cannot be read
  are a 500 on both public actions; an email then names no methods at all.
- **After paying,** `/pay?done=1&method=…` speaks for the method used; a return without one names no method.
- **Started ACH is untouched:** it settles and books as before, and an unpaid request's link simply changes
  what it offers. A failed ACH re-opens the link, and its email then says card or wire (`cardAndWireSentence`)
  in the tip's place. A Checkout session opened before midnight stays valid at Stripe for up to 24 hours.
- **Traps.** More wires mean more COI payouts drawn on IAG's own Stripe balance (#23). A client paying by wire
  still gets the two reminders until an admin records it.

## An Implementation Fee in the same request (IAG, 2026-11-24; migration 115)

A LEOS or LEOS V2 request may carry an Implementation Fee: the client pays both at once, on one link, one Stripe charge,
one invoice and one receipt, and each fee keeps its own split.

- **Two rows, one charge.** The LEOS row is the PARENT (the link, the PaymentIntent, every client email, the documents).
  The Implementation Fee is the ADD-ON (`parent_payment_id`, one per request): its own `total_fee`, lines, discount,
  waterfall, recipient, pay date, hold and team shares; no `checkout_token`, customer or PaymentIntent. One row could not
  do it: the two fees go to different people by different routes.
- **The trigger.** `mirror_payment_addon` copies the parent's client-side columns (status, method, date, check / wire,
  failure, request and confirmation stamps, invoice and receipt numbers, void, dispute, refund) onto the add-on in the
  SAME transaction, so no writer has a second path. Nothing in code writes them on an add-on, except the refund's claim.
  `refund_amount` becomes the add-on's own fee. Never copied: anything paid out, `payment_intent_id` (UNIQUE), vault paths.
- **`utils/payment-addon.ts`** answers what the client is asked for. `loadBill` sums the two in cents, a line each at the
  standard amount (the add-on's own strategy lines when it has them), the discounts together, the name "LEOS and
  Implementation Fee"; `/pay`, the checkout, the six client emails and both documents read it. A failed read is an error,
  never "no add-on": quoting LEOS alone would be a wrong bill. Templates are unchanged.
- **Booking.** The card fee is the settled charge less BOTH fees (`requestTotal`). `chainRevenueShare` runs the parent,
  then the add-on; sweep leg A is the net. An add-on's transfers draw on the parent's charge (`paymentIntentOf`).
- **Where it is done.** Edit, void, refund, check, wire and the emails are on the parent and cover both; an add-on refuses
  them (`ADDON_REFUSAL`) and its Actions card links across. Edit corrects the fee, lines and discount, never adds or
  removes it: void and raise again.
- **Refund.** Both fees go back, so neither one's share, team share or fee may have gone out (`refundCheck`'s `addon`). The
  add-on is claimed FIRST on its own money columns, because the trigger's copy asks nothing. A dashboard refund, a dispute
  or a failed refund holds both.
- **Methods** follow the LEOS request: ACH only until ACH is off, then card and wire.
- **The sweep and alarms** leave an add-on out of every leg that chases the client. Delete sandbox test removes both.
- **Screens:** `shared/AddonFeeFields.jsx` on the request and edit forms; *Billed with* and *Client pays in all* on Details;
  "Billed with …" under the strategy in the lists, which show each fee as its own row.

## The path

1. **An admin opens the Tax Strategies tab and presses "Start payment" beside LEOS.** Every payment
   in the portal starts there now (`TaxStrategiesPanel.jsx`) — an admin arrives holding the STRATEGY,
   not the client — and the client's Payments tab is tracking only. The strategy is already answered
   by the card that was pressed, so `ClientPaymentForm` renders with `fixedStrategyKey` set, its
   strategy select hidden and a `ClientPicker` as question 1 instead. A strategy whose `funded_by` is
   `provider` opens the receipt form rather than this one (*Provider-funded records*, below, and
   `flows/provider-receipts.md`), and a `client_fee_pool` strategy swaps the fee block for the
   one-field version (*The Implementation Fee*, above), so the fee block described here is the LEOS
   fee block. The admin
   enters the **offset amount**, the **total client fee** and optional notes, ticks or unticks
   **"Legal opinion letter required"** (ticked by default), and watches a read-only **Revenue share
   preview** recompute on every keystroke. The letter checkbox sits with the amounts because it IS
   one: unticking it takes the flat legal fee out of the preview, and the fee the client is invoiced
   is quoted on the strength of the answer. It is decided ONCE, here — a repeat client running the
   exact same strategy as last year may not need a new letter, which is the tax advisor's call — and
   is never revisited afterwards. **With the letter required, the form asks the Legal firm** it is
   transferred to — a select of ACTIVE `legal_firm` payees in the COI's Stripe mode, submit blocked
   until one is chosen (`flows/hard-cost-payees.md`); unticking the letter removes the question. Its
   first choice, and the default, is **"Paid outside the portal"** (chat 25): no firm is stored, nothing
   is transferred, and "Legal opinion letter paid" on Progress is ticked by hand once the firm's own
   system has been paid. Details then reads Legal firm "Paid outside the portal".
   Under the fee, **"+ Add a fee discount"** (`shared/DiscountFields.jsx`) opens an optional
   **Discount amount** and **Reason** — the reason required once an amount is typed. **Since
   2026-11-11 (Brittany; Jake: "the number put in the main box is ALWAYS the amount they are
   charged" — kept, by storing the charge):** the fee box is the **Standard fee** (LEOS "Standard
   client fee"; an Implementation Fee's lines are the standard amounts), the discount comes OFF it,
   and the form says "Client is charged: $X" as it is typed; the previews read the charge, and a
   discount of the whole fee or more is refused. The body sends `standard_fee`
   (`utils/charged-fee.ts` `resolveChargedFee` subtracts ONCE and stores the charge as `total_fee`;
   a body with no `standard_fee`, the form before, sends the charge as `total_fee`). The standard
   fee is never stored: it is `total_fee + discount_amount`. Below the notes the form also asks WHO: an **Other
   notification recipients** chip row with an "Add team member…" picker listing every active TEAM
   member, one with no portal login tagged "(no login)" (v: 2026-10-07, migration 74 — there is no
   Tax planner any more). The chip row starts **EMPTY** — nobody is pre-selected (Jake, 2026-09-09),
   because whoever should hear about a payment is a decision the form asks for rather than a side
   effect of who happened to raise it; the payment's Advisor and Implementation Specialist are
   notified without being picked. It is the same control the detail screen's Notifications card
   carries (`shared/NotificationPickers.jsx`). It renders INERT until the shared team roster
   (`useTeamRoster`, one cached `load_team_members` read) answers; a roster that never loads leaves it
   disabled behind a red "Could not load the team — add recipients on the payment afterwards." with
   the rest of the form still fully submittable, and no list is sent.
2. **The preview is DISPLAY ONLY.** Nothing it computes is sent — only `strategy_key`,
   `offset_amount`, `total_fee`, `legal_fee_waived`, `legal_fee_payee_id` (when a legal firm is
   asked), `discount_amount` / `discount_reason` (only when a discount was entered), `notes` and
   `recipient_team_ids` (only once the roster loaded) go to the server. It mirrors the
   strategy rules rather than replacing them, in the order Jake's "Understanding Revenue Share for
   the LEOS Strategy" sets out: the two **hard costs** come off the client fee first — admin fee =
   offset × `admin_fee_pct`, plus `legal_fee_flat` as a flat line, **or $0.00 when the letter is
   waived** (the line still shows, labelled "Legal opinion letter (waived)") — and **ERT's
   percentage is then taken off what remains, not off the whole fee** (`processing_pct_affiliated`
   when the COI's `mothership_number` is 1, else `processing_pct_unaffiliated`). Available Revenue
   Pool = after-hard-costs − ERT. The COI's share is where the **two paths** part: an ERT-affiliated
   COI (`mothership_number === 1`) takes pool × `affiliated_share_pct`, shown as "ERT affiliated
   share (50%)" with no level and a muted line reading *Paid to ERT outside the portal; ERT pays the
   COI*; everyone else takes pool × the level's entry in `level_percentages`. Net profit pool = pool
   − share. A **negative pool blocks submit** with "The client fee must cover the hard costs and the
   processing fee."
3. **`start_client_payment`** (authed; any admin session) refuses a strategy that is missing or
   `active !== true`, and — on this client-funded branch, where an email is the whole point — a client
   with no `email` — a deactivated strategy is one the portal has
   stopped offering, and its name is what the client is invoiced for. Money is parsed out of form
   text (`"25,000.00"`, `" $25000 "`) and must come back a finite positive number; notes are capped
   at 2000 characters. The fee and the discount go through `resolveChargedFee`
   (`utils/charged-fee.ts`, with `parseFeeDiscount` in `utils/discount-note.ts`) BEFORE the pool
   guard, which reads the charge: blank or zero is no discount, an amount needs a reason (400 "A
   reason is required when a discount is entered."), 500 characters at most, and must be less than
   the standard fee (400 "The discount must be less than the standard fee."). The
   legal firm and the admin-fee payee are resolved here too — required, active, and in this
   payment's mode (`flows/hard-cost-payees.md`).
4. **The row goes in FIRST**, before any external side effect: `client_id`, `strategy_key`,
   `funded_by`, `strategy_model` (the strategy's model, snapshotted), `offset_amount`, `total_fee`,
   `legal_fee_waived` (anything but a literal `true` is false — a body
   that omits the field charges the letter, which is the safe direction: charging one that was not
   needed is a conversation, skipping one that was is a missing legal document), `discount_amount` /
   `discount_reason` (NULL both when none), `legal_fee_payee_id` / `admin_fee_payee_id`, `notes`,
   `sandbox` and `created_by` (the admin's email, from the session).

   **The Stripe mode is decided here and only here.** `modeForCoi(coi)` — the COI's **Sandbox
   toggle** (`members.sandbox`, migration 44; only a literal `true` is sandbox), everyone else live
   (`utils/stripe-mode.ts`, Jake's rule since 2026-09-22 — names no longer matter, GOTCHA #20). The
   answer is stamped as `sandbox: mode === "sandbox"` and echoed in the response, and everything
   downstream reads it back off the row instead of asking the COI again. The client has no mode of
   their own: they inherit their COI's, because the Connect account their share is transferred to
   is the COI's.

   Then the **client's one Stripe customer** on that mode (`utils/stripe-customer.ts`
   `ensureClientCustomer`, Beth 2026-11-06, migration 102): `clients.stripe_customer_id_live` /
   `_sandbox`, its name and email refreshed from the portal; created the first time (metadata
   `client_id`, `client_number`, `pipeline=CLIENT_PAYMENT`) and claimed on the client row, replaced if
   Stripe no longer has it. Matched on the client record, never on email. Until 2026-11-11 every
   payment made a fresh customer; migration 102 pointed each client at its latest one, and the older
   duplicates stay in Stripe (it cannot merge). The row is updated with `stripe_customer_id` and a
   freshly generated `checkout_token`. A Stripe failure
   **deletes the row**: a payment with no customer can never be paid and would only sit on the
   screen looking live. The notification recipients go in beside it: exactly the team members the
   form named (`recipient_team_ids`), deduped, as ONE insert of many rows and non-fatally (see
   **Notifications** below). The list is checked BEFORE the row is inserted
   (`utils/payment-recipients.ts`: `parseRecipientIds` — uuids, at most 50 — then `checkTeamIds`
   against `team_members`), and an unknown one is a 400 "Unknown team member in the notification
   recipients.", because that has to be a mistake the admin can fix on the form in front of them
   rather than a row that names somebody who does not exist. `tax_planner_email` is no longer
   written or read (migration 74) and was dropped by migration 76.
5. **The draft**, raised by `actions/payments/request-email.ts` — the shared helper, not the handler:
   `start_client_payment` and `resend_payment_email` both call it, so an original and a resend are
   byte-identical, and the `payment_email_sent_at` stamp the resend guard reads is written INSIDE it
   rather than by whichever caller remembered. Subject and body come from the `email_templates` row
   `CLIENT_PAYMENT` / `client_payment_request` (fallback constants in the helper mirror the seed, so
   a deactivated row still produces a sane email). Six global regex replacements: `[First Name]`,
   `[Client Name]`, `[STRATEGY]`, `[TOTAL_FEE]` (en-US grouping, two decimals), `[DISCOUNT_NOTE]`
   (`discountNote` in `utils/discount-note.ts`: empty without a discount, else "This includes a
   discount of $X off the standard fee of $Y (<reason>). ", Y = the fee plus the discount, the reason HTML-escaped, through a function replacement for the same
   "$" reason as the next token; the same token sits in the reminder, the confirmation, the invoice
   and receipt email and the COI revenue share, placed by migration 46 and mirrored in all five
   fallback bodies),
   `[PAYMENT_METHODS_NOTE]` (the one sentence naming what the client can pay with, from
   `utils/payment-methods-note.ts` off the strategy's `model` — substituted through a FUNCTION
   replacement, because the card sentence carries a "$" that a plain replacement string would read
   as a capture group), plus
   `[PAYMENT_LINK]` becoming a primary-blue "Complete Payment" button pointing at
   `PORTAL_BASE` + `/pay?token=…`. Recipients resolve through `utils/email-recipients.ts` with
   `RECIPIENT` / `CLIENT` / `COI` offered — the COI role token lets an admin Cc the introducing COI
   from the Email Templates panel, and it resolves to null when that COI has no address. `ADVISOR` /
   `IS` (the payment's) and `LIAISON` (the client's active liaison, 2026-11-19, `flows/client-liaisons.md`)
   resolve from the payment id; the ten client templates Cc all three. An empty To
   falls back to the client. `WIG_SIGNATURE` is appended here.
6. **`payment_email_sent_at` is stamped only after Gmail accepts the draft.** A Gmail failure leaves
   the row in place with the stamp null — the request is real and the link works, so the admin
   should see it exists and that the email did not go. A *stamp* failure is logged and never
   surfaced, or the admin presses the button again and raises a second payment.
7. **The client opens the link.** `/pay` is public and session-less; the token IS the credential.
   The page calls `load_pay_link`, which quotes the client name, the strategy, a `payment_label`
   from `clientFeeLabel` (`"LEOS Client Fee"`; `"Implementation Fee"` on `client_fee_pool`), the
   amount and `accepts_card`, and renders an ACH `OptionCard` ("No Fee", `$0.00` processing) — plus,
   when `accepts_card` is true, a Credit / Debit Card one at the grossed-up figure (*The
   Implementation Fee*, above). The token states sit in `AuthShell`, whose left panel carries a
   per-page `tagline` — here the client-facing "Secure payment of your strategy fee" line, not the
   team-portal default. Both public handlers share ONE refusal, `payLinkState` (`load-pay-link.ts`):
   a null or **`failed`** status is payable; `processing` with `bank_verification_pending_at` answers
   VFO's "This payment is already underway — please use the bank verification link Stripe emailed
   you to finish it."; anything else "This payment has already been completed." The page heads a
   `state: "paid"` answer **"Payment already submitted"** (not "Something went wrong", and without
   the fresh-link line), and on a failed row `load_pay_link` answers `retry: true`, which draws an
   orange "Your last payment attempt did not go through, so no money was taken. Please try again
   below." over the options.
8. **`pay_link_checkout`** (PUBLIC) mints a Stripe Checkout session on the mode read back off the
   payment row (`modeForPaymentRow`) — the Stripe customer it bills against was created under that
   same key: `mode=payment`,
   `payment_method_types[]=us_bank_account` (`card` when the body says `method: "card"` on a
   `client_fee_pool` strategy — on every other model the body is not consulted), one `price_data`
   line item at `round(total_fee × 100)` cents (the grossed-up figure on a card) named
   `"<Strategy> - (<client_number>) <Name> - Client Fee"` (`"<clientFeeLabel> - (<client_number>)
   <Name>"` on `client_fee_pool`), and, on an ACH session only,
   `custom_text[submit][message]` = `ACH_BANK_SIGN_IN_NOTE` (`utils/ach-bank-note.ts`) — VFO's
   warning VERBATIM, bold via Stripe's `**…**`: do NOT enter bank details manually unless signing in
   to the bank does not work, because manual entry holds the payment for days of test deposits and
   Stripe cancels it if they are not confirmed. **There is deliberately NO
   `payment_method_options[us_bank_account][verification_method]` pin** (since 2026-09-29, Jake:
   copy VFO exactly). Stripe's default leads with "Sign in to your bank" (Financial Connections) and
   offers its own "Enter bank details manually" link under it for a bank that cannot be signed in to;
   that link's text is Stripe's and cannot be changed, which is why the warning lives in the fine
   print and in `[BANK_SIGNIN_TIP]` under the button of the request, reminder and failed emails.
   Pinning `instant` — what this step used to do — took the manual route away from a client whose
   bank has no sign-in; VFO learned that the hard way (VFO #298). Never re-pin it (GOTCHA #33). A
   manual entry is then handled on booking (*When the money does not arrive*, below). `success_url`
   is `/pay?done=1&method=card|ach` (the page says what happens next for that method, 2026-11-23), `cancel_url` is `/pay?token=…` so a cancel can try again. Both sit on the
   request Origin when it is in `ALLOWED_ORIGINS` — so localhost works — else production.

   **Before minting, the handler asks Stripe whether an earlier attempt already completed**
   (`reconcilePayment`, the double-charge guard): a missed `checkout.session.completed` would
   otherwise leave the link open and let the client pay twice. A reconcile that BOOKS answers the
   same `state: "paid"` refusal as a booked row; one that cannot reach Stripe answers **502** "We
   could not reach our payment provider. Please try again in a minute." rather than guess — a new
   session then could be the second charge the check exists to prevent. A Stripe failure minting
   the session raises the `checkout_failed` bell: a client who pressed Pay and got nothing has no
   way to tell anyone.
9. **Five metadata keys go on BOTH the PaymentIntent and the session**: `payment_id`, `client_id`,
   `checkout_token`, `pipeline=CLIENT_PAYMENT`, `payment_kind=client_fee`. `checkout.session.completed`
   carries only the session's own metadata, so without the duplicate the first webhook to arrive
   could not tell which payment row completed.
10. **Stripe hosts the checkout** and returns the client to `/pay?done=1`. That return carries NO
    token, so the page has no client data to show: it renders a standalone WIG success landing in
    `TokenShell` (navy gradient header bar, centered accent-strip card) — a green check, "Payment
    successful", and a "What happens next" panel promising three things, method-neutral because the
    page cannot know which was used: a bank transfer clears in 2 to 4 business days while a card
    settles immediately, an email as soon as the payment is received, and the invoice and receipt
    once it has settled. We never see a bank or card detail.

## Phase D — booking, confirmation, detail

11. **The webhook books it.** `router/webhooks.ts` still owns only the ENVELOPE — signature, replay
    window, mode guard, the `stripe_events` upsert. Once the raw event is durably on file it calls
    `bookClientPayment` **IN PROCESS**, not over HTTP: the auth gate would reject a service-role
    bearer, so a self-call would be a 401 dressed up as a chain. Routing is by metadata —
    `pipeline === "CLIENT_PAYMENT"` plus a `payment_id`, which every booking event carries — and
    anything else (a test checkout, a future pipeline) is logged and dropped. **Since 2026-09-29 the
    webhook handles TWELVE event types** in two groups: SIX booking events to `bookClientPayment`
    (`checkout.session.completed`, `checkout.session.async_payment_failed`,
    `payment_intent.succeeded`, `payment_intent.processing`, `payment_intent.payment_failed`,
    `payment_intent.canceled`) and SIX exception events to `handleStripeException`
    (`stripe-exceptions.ts`: `charge.dispute.created`, `charge.dispute.closed`, `charge.refunded`,
    `transfer.reversed`, and since v63 `refund.updated` / `refund.failed` for the portal's own
    refunds, *Refunds* below). Each must ALSO be ticked on BOTH Stripe endpoints, test and live, or it
    never arrives (GOTCHA #35; Jake ticked the eight Phase 1 ones and the two refund ones on both,
    2026-09-29).
12. **`checkout.session.completed`** is normally the first news. It reads the row, cross-checks the
    session's `checkout_token` against the row's (they can only differ if the link was reissued, in
    which case this session is billing a superseded request), then reads the PaymentIntent with
    `expand[]=payment_method` and writes the whole checkout block at once: `payment_status`
    (**"processing"** for ACH, because an ACH session completes with the money still in flight;
    "succeeded" for a card, which settles inside the session), `payment_intent_id`,
    `payment_method_type` (`"ach"` or `"card"`), `acct_last4`, `payment_date`, `confirmation_status`
    (`"Confirmation Needed"` on a processing booking, **`"Not Needed"`** on a succeeded one) and, on
    a card only, `card_processing_fee` from the PaymentIntent's `amount_received`. An unknown method
    is treated as ACH — claiming money has cleared when it has not is the more expensive mistake.
    Then, on an ACH booking, it drafts the confirmation; a card gets no confirmation and goes
    straight to the invoice, the receipt and the revenue share (*The Implementation Fee*, above).
    The same read now also takes the PaymentIntent's own `status`: `canceled` or
    `requires_payment_method` is an attempt already dead and books NOTHING, and an ACH whose intent
    is `requires_action` is a **manual bank entry** — booked `processing` with
    `bank_verification_pending_at` stamped (*When the money does not arrive*, below). A row whose
    status is **`failed`** is bookable again, but ONLY by a session carrying a NEW, non-null
    PaymentIntent (`retryOfFailed`); the booking wipes the old failure (`payment_failed_at`,
    `_reason`, `_email_sent_at` back to null) and its `client_paid` bell skips dedupe (`dedupe:
    "none"`), because a retry after a failure is news even while the first bell is unread.
13. **`payment_intent.succeeded`** is the ACH clearing, days later: `"processing"` → `"succeeded"`,
    `payment_date` re-stamped with the clearing moment, and any of `payment_intent_id` /
    `payment_method_type` / `acct_last4` still null backfilled — only those, so a later, thinner read
    cannot erase what the checkout branch already saw. It drafts NO second confirmation. If the row
    has no status at all (Stripe orders nothing, so this event can arrive first) it books the payment
    in full right there, straight to `"succeeded"` with `confirmation_status` `"Not Needed"`, and
    chains the paperwork itself: there was never a moment where money was in flight, so the invoice
    and receipt are what tell the client it arrived. The same out-of-order branch books a `failed`
    row when the success belongs to a NEW PaymentIntent; the failed intent itself can never succeed.
    A `processing` row is in flight on ONE attempt, so a success for any other PaymentIntent is
    skipped, and the clearing also nulls `bank_verification_pending_at` (belt and braces — Stripe
    orders nothing).
14. **Every write is a CONDITIONAL claim.** The update names the status it expects to replace —
    `.is("payment_status", null)` for a booking, `.eq("payment_status", "failed")` AND
    `.eq("payment_intent_id", <the failed one>)` for a re-booking of a failed row,
    `.eq("payment_status", "processing")` for the clearing and for a failure — and asks with
    `.select("id")` which rows it actually changed. Losing that race means
    another delivery already did the work, and the loser stops rather than drafting a second email.
    That is what makes at-least-once delivery safe, not luck about timing.
15. **500 means exactly one thing: a `client_payments` read or write FAILED.** Stripe then retries,
    which is harmless because the claims are idempotent. Everything else answers 200 — a foreign
    pipeline, an unknown payment id, a token mismatch, an already-booked row, a lost claim, a failed
    Stripe read, a Gmail outage. Retrying those forever would change nothing, and the raw event is
    already in `stripe_events` for a human to replay.
16. **The confirmation email** (`confirmation-email.ts`) is the same shape as the request: template
    row `CLIENT_PAYMENT` / `client_payment_confirmation` (reworded in VFO's short voice by
    `20260915120000_client_email_wording.sql` — no account digits in the sentence), fallback
    constants mirroring the seed, a Gmail DRAFT, recipients through the same role tokens. Its tokens
    are `[First Name]`, `[Client Name]`, `[STRATEGY]`, `[TOTAL_FEE]`, `[DISCOUNT_NOTE]` and
    `[ACCT_LAST4]` — the seeded
    body does not carry the last, but it is still substituted so an admin can add it through
    the editor, falling back to `"----"` when Stripe gave us no digits: obviously unknown, rather
    than a plausible account number. The latch is `confirmation_status === "Sent"` (+
    `confirmation_sent_at`), checked inside the helper so the webhook cannot draft twice, and a
    **second guard refuses `"Not Needed"`** for every caller, `force` included ("No confirmation
    email is sent on a payment that settled on booking: the invoice and receipt are the
    confirmation.") — the email is written for money still in flight, and a card-paid client told to
    allow 2-4 business days would be waiting on a transfer that never existed. A **third guard
    refuses a `failed` row** ("This payment did not go through, so there is nothing to confirm."):
    it is told by its own email, and "we have received the payment" would contradict it. On a row
    with `bank_verification_pending_at` set it drafts the **verify-bank twin** instead —
    `client_payment_confirmation_verify` (migration 59, VFO's `ach_verify` wording word for word
    bar the brand, same tokens and recipients, same `confirmation_status` latch): no money has moved,
    so it says Stripe will email a verification link and a small deposit with a code will follow. It
    NEVER throws, and on a Gmail failure it deliberately leaves the row on "Confirmation Needed" for
    an admin to resend. **A real failure — no client, no email, no recipient, Gmail unreachable or
    refusing — now raises the `confirmation_failed` bell**; the state refusals (not found, already
    sent, Not Needed, failed) stay silent. A *stamp* failure after a successful draft is logged only
    — surfacing it would get the email drafted twice.
17. **`resend_payment_email`** (authed) re-drafts either email: `kind` `request` or `confirmation`,
    guarded exactly like `coi_stripe_connect_request` — an already-sent email answers 200 with
    `already_sent_at` and `to_email` so the screen can ask "resend anyway?", and only `force: true`
    gets past it. The refusals are about the PAYMENT's state: a `request` is refused once
    `payment_status` exists — EXCEPT `failed`, whose link is open again — because the link is spent
    and mailing a dead button is worse than mailing nothing; a `confirmation` is refused while
    `payment_status` is null or `failed`, because there is nothing to confirm, and refused again — 400, ahead of the already-sent check, with the same
    sentence as the helper — when `confirmation_status` is `"Not Needed"`, because there is nothing
    here to do a second time. Both delegate to the same helpers the original callers use.
18. **The payment detail screen.** `load_client_payment` returns the row (with `checkout_token`
    spent composing `pay_url` and stripped in the LOADER, so no caller can forget), the client and
    strategy names, and an ordered `steps` list built SERVER-SIDE by `utils/payment-steps.ts`. On a
    LEOS payment that is ten
    steps in the real order of events — request emailed, client submitted, confirmation (drafted at
    submission, so it precedes clearing), "Invoice and receipt — funds cleared" (one step: the
    documents are drafted at the moment the money clears), the three hard costs, the COI's share, revenue-share email,
    and last the internal team share IAG retains (`net_profit`, no checkbox, `net_profit_pool`
    as its amount, done once the COI's share is settled; the five money amounts sum to `total_fee`,
    which the screen shows as a Total line once all are stamped). Two of those stages can be ABSENT
    rather than greyed, because the row never had them: the three hard costs on a
    `strategy_model === "client_fee_pool"` row, and the confirmation on a `confirmation_status ===
    "Not Needed"` row (*The Implementation Fee*, above). Every step carries
    `done`, `at`, `owner`, `manual` and `applicable` — plus, on the INAPPLICABLE steps
    ONLY, a `note` giving the reason in one line, which the screen renders as muted 12px text after
    the label ("Waived on the request form", "No share was due", "ERT pays the COI, so no email from
    the portal"): greying a step out says it does not apply, but on its own that is not an answer,
    and the reason is a property of the row rather than something the admin should have to infer
    from a strategy rule — an `amount` on the money steps (null
    until the payment clears and stamps the waterfall, rendered as "Pending calculation" until then)
    and a `state` wherever a not-done has kinds: on the COI's-share step the raw `rev_paid`; on the
    **checkout** step **`"failed"`** (a `failed` status is a status but NOT a payment — the step is
    outstanding again, action "Payment failed — awaiting client retry", rendered "· Payment failed"
    in orange); on the **invoice** step **`"bank_verification"`** while a manual entry is being
    verified (`processing` + `bank_verification_pending_at`), action "Pending — bank verification"
    (VFO's chip wording), owner **Client** rather than System, rendered "· Pending — bank
    verification". **The COI's-share step has two forms, and the ROW decides which** (the
    builder sees nothing else): on Path B it is `rev_share`, "COI revenue share paid", owner System,
    no checkbox; on Path A (`coi_paid_via_ert`) it is replaced IN PLACE — same position, because the
    money moves at the same point either way — by `ert_share`, "COI share paid to ERT", owner Admin,
    `manual: true`, done from `ert_share_done`, and the revenue-share email step below it goes
    `applicable: false` since the portal sent none. A **waived** legal letter likewise stays in the
    list, relabelled "Legal opinion letter waived" and marked `applicable: false` with its amount
    pinned to **0 rather than null**, so it greys out without blanking the screen's Total. What
    "done" means is a property of the row, and two readers deriving it independently is how a screen
    starts lying about whether a client has been paid.

    **Progress shows what DOES happen** (Jake, 2026-10-06, backend v76–77). `present()` drops the
    steps a payment never has: the COI revenue-share email on a Not Due, Via ERT or Via Team share,
    and the COI's-share step itself on Not Due. Kept greyed: a waived legal letter, and a refunded
    payment's unfinished steps (on a refund "Internal team share retained" greys too). For the
    internal team share: **"Team shares paid (Stripe)"** (no amounts; done when no Stripe share is
    owed, held, failed or processing; its action follows the payout gate) and **"Team shares on
    payroll report"** (done when no payroll share is owed), from the counts `applyTeamCounts` /
    `attachTeamPending` (`utils/team-shares.ts`) attach in the detail and the client / COI overview
    loaders. A refund adds a line only when one happened — "Refund recorded: $X" / "Refunded to
    client: $X" / "Refund on its way to the client" — and a dashboard refund "Refunded in the Stripe
    dashboard: $X" (`flows/internal-team-share.md`).
19. **`update_payment_step`** ticks the FOUR whitelisted `manual` steps — `admin_fee`, `legal_fee`,
    `processing_fee` and, on Path A, `ert_share` — and nothing else. A provider record's
    `revenue_received` step is deliberately NOT among them: it carries an amount and pays the COI, so
    it has an action of its own. The whitelist is load-bearing twice: the value is
    interpolated into two COLUMN names (`<step>_done`, `<step>_done_at`), and every other step is
    proved by something that happened. Un-ticking clears the timestamp. It answers the SAME
    `{ payment, steps }` shape from the SAME loader, so the screen re-renders from server truth
    instead of patching its own copy. **The tick is COSMETIC**: the portal moves no money for a
    ticked cost, and nothing downstream reads `*_done`. **Except a fee paid by transfer**: on a row
    that names a payee for `legal_fee` or `admin_fee`, the handler reads the row first and answers 400
    "This fee is paid by Stripe transfer — retry it from the step instead of ticking it."; the
    transfer writes that `*_done` itself (step 40). The ERT `processing_fee` and `ert_share` are
    always ticks.

### When the money does not arrive — failures, manual bank entry, reconcile (chat 17, v: 2026-09-29)

Jake's rule for this pass: nothing may fail silently, and manual bank entry copies VFO's approach
and wording exactly. Until it, the webhook heard two events, so a failed or returned ACH sat at
`processing` forever and a missed webhook left a paid client being reminded. Everything below lives
in `book-client-payment.ts`, which stays the ONLY writer of `payment_status`.

- **`payment_status` gains `failed`.** `payment_intent.payment_failed` (the bank refused;
  the reason is `last_payment_error`), `payment_intent.canceled` (Stripe cancels an unverified
  micro-deposit attempt after about ten days: "The bank account was not verified in time, so Stripe
  cancelled the payment.") and `checkout.session.async_payment_failed` (the session-level twin) all
  go through `failFromEvent` → `failPayment`, which fails ONLY a row that is `processing` on THIS
  PaymentIntent — claim `.eq("payment_status", "processing")` plus the stored `payment_intent_id`.
  A card declined inside Checkout never reached the row (status still null; the client retries on
  the spot), and a failure for an attempt the row has moved past changes nothing. The write stamps
  `payment_failed_at` and `payment_failure_reason` (≤500) and nulls `bank_verification_pending_at`;
  the winner raises the **`payment_failed`** bell and drafts the **failed email**.
- **A failed payment RE-OPENS its link — for a NEW attempt only.** `payLinkState` treats `failed`
  as payable, the pay page says why they are back (`retry`), and the booking accepts a failed row
  only from a session or intent whose PaymentIntent is non-null and DIFFERENT from the failed one
  (steps 12–14). The old failed PaymentIntent must never re-book: a redelivery of the session that
  carried it completed long ago and would resurrect money that never arrived. A session with no
  PaymentIntent proves nothing about a new attempt and never re-books a failed row.
- **The failed email** (`payment-failed-email.ts`, `CLIENT_PAYMENT` / `client_payment_failed`,
  migration 59): "your payment did not go through" in the voice of VFO's charge-failed emails,
  carrying the SAME `/pay` link and `[BANK_SIGNIN_TIP]`. Latched on `payment_failed_email_sent_at`,
  ONE PER FAILURE — the next checkout clears it, so a second failure is told again. It refuses a
  row no longer `failed` (the client already paid again) or with no link, NEVER throws and raises no
  bell of its own (`payment_failed` already told the payment's people); an undrafted one is sweep
  leg I. A failed row the client has not retried five business days after that email gets the
  **`payment_overdue`** bell from leg J (`flows/nightly-sweep.md`).
- **Manual bank entry: `bank_verification_pending_at`** (VFO's side-column model — the status
  stays `processing`, so no guard that enumerates statuses had to change). Stamped by the checkout
  booking when an ACH PaymentIntent is `requires_action` (the client typed account and routing
  numbers; Stripe is waiting on micro-deposits and NO money has moved). The `client_paid` bell is
  re-titled "Client submitted bank details (verification pending)", a **`bank_verification_pending`**
  bell follows, and the confirmation step drafts the **verify-bank** template (step 16).
  **`payment_intent.processing`** — the deposits verified, money moving — clears the stamp
  (`clearBankVerification`, conditional on `processing` and the same PaymentIntent; a no-op on an
  ordinary ACH, which never had it); the clearing and a failure clear it too. Five business days
  unverified raises **`bank_verification_stalled`** (leg J).
- **`reconcilePayment(paymentId)` asks STRIPE** when a webhook never arrived (a missed delivery, an
  endpoint down, an event type not ticked). An unpaid or failed row: list the customer's COMPLETE
  sessions (10), and for one whose metadata names this payment and token and whose PaymentIntent is
  not the failed one, run `bookFromCheckout`. A `processing` row: read its PaymentIntent — succeeded
  → `bookFromPaymentIntent`, `canceled` / `requires_payment_method` → `failPayment`, `processing` →
  `clearBankVerification`. It books through the SAME functions as the webhook, with the Stripe
  object's own `livemode`, so every claim, guard and chain is the proven one; answers `booked` /
  `failed` / `unchanged` / `error`. Callers: sweep leg R, and `pay_link_checkout` before every new
  session (step 8, 502 on `error`).
- **The resend and the screen follow.** `resend_payment_email` allows a `request` on a failed row
  (the `already_sent_at` / `force` prompt still applies) and refuses a `confirmation` on one; the
  detail screen shows the pay link, Send/Resend payment email and hides Resend confirmation on a
  failed row (*What the admin sees*, below).
- **A mode mismatch is no longer only a console line** — it raises `stripe_mode_mismatch`
  (superadmins by default): a mis-pointed endpoint means real payments going unrecorded.
- **Money coming BACK after clearing** — a dispute, a dashboard refund, a reversed transfer — is
  `stripe-exceptions.ts`: it finds the row by `payment_intent_id` (UNIQUE where set, migration 58;
  a transfer by its `payment_id` metadata), writes no `payment_status`, moves no money, holds the
  payouts still owed and bells (`flows/payout-schedule.md`, `flows/notifications.md`). **Since v62
  it is also recorded ON the payment** (migration 61, `20260929130000_payment_dispute_refund_state`;
  testing showed a disputed payment still reading "Paid"): `dispute_status` (Stripe's status —
  `needs_response` / `under_review` / `warning_*` while open, then `won` / `lost`), `dispute_reason`,
  `dispute_opened_at`, `dispute_closed_at`, and for a DASHBOARD refund `stripe_refunded_amount` (the
  charge's running total, dollars) and `stripe_refunded_at`. `recordDispute` never lets the opening
  write overwrite a close that already landed (Stripe sends a test dispute's two events within a
  second, unordered). These are what the Payment pill (**Disputed** / **Dispute lost** / **Refunded
  in Stripe**, orange; a won dispute leaves the pill as it was) and the detail screen's alert box
  read, and what `refundCheck` reads to refuse a portal refund (*Refunds*, below).
- **Also found in review and fixed before deploy:** a transfer (share or fee) that WENT THROUGH at
  Stripe but whose success write failed now raises `rev_share_failed` / `hard_cost_failed` "…
  needs checking" (after 24h the key is forgotten and a retry would pay twice), and
  `allocateDocNumber` NEVER GUESSES (step 22).
- **Known limits (honest).** A reconcile hit inside `pay_link_checkout` runs the whole booking chain
  (confirmation or invoice, share) inside the client's click — slow, but idempotent. Two OPEN
  checkout sessions from two tabs could both complete (pre-existing: the second finds the row
  already booked and is recorded nowhere). `payment_overdue` and `bank_verification_stalled`
  dedupe "ever" per payment, so a payment already told once is not told again for a later episode.
- **Tested (v: 2026-09-29), all PASSED:** Test 1, manual bank entry → verify-bank draft → SM11AA →
  processing → Paid, invoice drafted, bells to the superadmins by the fallback; Test 2, a failed
  payment and its retry; Test 3, a dispute hold; Test 4, a Stripe-dashboard refund; and the dispute
  display added in v62 (pill + notice).

## Phase E — invoice and receipt

20. **Clearing chains the paperwork.** Every route to `payment_status === "succeeded"` calls
    `draftPaymentInvoiceReceipt` **IN PROCESS**, exactly as the booking calls the confirmation:
    the normal `payment_intent.succeeded` clearing, the out-of-order branch that books a row it has
    never seen before, and a card that settled inside checkout. For an ACH the confirmation and the
    invoice therefore go out days apart, which is the whole point — the confirmation says the
    transfer started, the invoice and receipt say the money arrived.
21. **The latch is `invoice_email_sent`** (+ `invoice_email_sent_at`), read INSIDE the helper so two
    deliveries of the same clearing event cannot issue two sets of documents. The helper refuses
    outright unless `payment_status` is `"succeeded"`: an invoice states what was charged and a
    receipt states that it was paid, and money still in flight supports neither. Like the
    confirmation helper it NEVER throws — its caller only has to answer Stripe 200.
22. **Two numbers, two scopes.** `utils/doc-numbers.ts` counts the existing rows of the type, adds
    one, zero-pads to four and INSERTS into `document_numbers` — **the insert IS the allocation**.
    `number` is UNIQUE, so a collision comes back `23505`, the sequence bumps and it tries the next
    one (up to 100 times). A count alone would hand the same number to two documents, in two ways a
    sequence would never notice: a `client_number` can be reused by a renumbered test client, and two
    payments can clear in the same instant. **It never guesses** (v: 2026-09-29): any error other
    than a 23505 — the count failing, an insert refused for another reason, 100 attempts spent —
    returns NULL, and `draftPaymentInvoiceReceipt` STOPS with the `invoice_receipt_failed` bell, as
    it does when a number registered fine but could not be stamped on the row; it used to hand back
    the unregistered candidate, which the next document could be given too. Invoices are counted **GLOBALLY** —
    `INV-<client_number>-NNNN`, one continuous business-wide run — and receipts **PER CLIENT** —
    `REC-<client_number>-NNNN`, a series the client reads as their own 1, 2, 3.
23. **Each number is stamped on the row the instant it is allocated**, before either PDF exists.
    Allocation is the one step here that cannot be undone, so every later attempt reads what is
    already on the row and reuses it: a retry after a failed render, and the admin's force resend,
    both carry the ORIGINAL numbered documents. A resend never re-allocates.
24. **Numbers are never reissued.** `document_numbers.payment_id` is ON DELETE SET NULL, so deleting
    a payment leaves behind the evidence that its numbers were issued — the row survives with a null
    `payment_id` and the number stays spent. `client_id` cascades, because a deleted client takes
    their whole history with them by design.
25. **Two PDFs.** `utils/payment-documents-html.ts` builds both documents as standalone,
    inline-styled HTML: the same pair VFO issues for a tax engagement — header band, From / Bill To
    row, details panel, schedule table, total band, footer — rebranded to Innovation Advisory Group
    and simplified to what a client fee actually is. Navy `#0F355A` invoice with `#1D64A8` eyebrows;
    green `#1b9254` receipt. From is "Innovation Advisory Group / portal.wealthig.com"; the client
    appears by name with `Ref: <client_number>` and their email (Bill To on the invoice, Received
    From on the receipt). The service line is named by `clientFeeLabel` (`utils/fee-label.ts`), so
    the documents call the charge what the pay page and the Stripe line item called it. The
    schedule table has ONE payment row and it always reads `✓ Paid`, because a client fee is one
    payment — the sole addition is a card that was grossed up, which puts a "Card Processing Fee
    (2.9% + $0.30)" row and a "Total Charged" row under it, the badge moving down to the total, and
    the receipt's "Card Fee Breakdown" box under its band (*The Implementation Fee*, above). **A
    discount is printed, never subtracted AGAIN** (v: 2026-11-11 — the fee stored is already net of
    it): the invoice's details panel gains
    "Standard Fee" (fee + discount) and "Fee Discount -$X" with the reason in italics above Total
    Client Fee, and the schedule a muted "Fee discount applied — <reason>" row under the payment; the
    receipt's details gain one "Fee discount -$X (<reason>)" row. Every total still states the fee
    charged. The
    receipt adds "Via ACH Bank Transfer · Account ending ****<last4>" (or "Via Credit/Debit Card ·
    ending ****<last4>") and a **Date Received** of `payment_date`, while the document's own date is
    TODAY — conflating the two would date a receipt to the day it was re-issued. Every
    client-supplied string goes through `esc()`. Then `utils/html2pdf.ts` POSTs each document to
    `api.html2pdf.app` and
    returns it base64-encoded, ready to drop into a MIME part. Its key is `HTML2PDF_API_KEY`, read at
    call time so a rotation needs no code change, never logged — and the service's error BODY is
    never logged either, because it can echo the request, and the request carries the key.
26. **The email carries them as attachments.** `draftGmail` grew an `attachments` option: given any,
    the message becomes `multipart/mixed` — the HTML body as the first part, then one
    `application/pdf` / `Content-Transfer-Encoding: base64` part per document, named
    `<INV-…>.pdf` and `<REC-…>.pdf` so the client can match the sentence in the email to the files
    without opening them. Given none, the MIME is byte-identical to what it was before, which is what
    makes this safe to add under the two existing emails. Still a DRAFT. Subject and body come from
    `CLIENT_PAYMENT` / `client_payment_invoice_receipt` (reworded in VFO's short voice by
    `20260915120000_client_email_wording.sql`: the document numbers are not spelled out in
    the sentence — they are on both PDFs and in both attachment names, which is where a client looks
    for them) with fallback constants mirroring the seed, tokens `[First Name]`, `[Client Name]`,
    `[STRATEGY]`, `[TOTAL_FEE]`, `[DISCOUNT_NOTE]`, `[INVOICE_NUMBER]` and `[RECEIPT_NUMBER]` (the last two still
    substituted, so an admin can put them back through the editor), recipients through the same
    `RECIPIENT` / `CLIENT` / `COI` role tokens.
27. **A failure leaves the row succeeded, and the numbers stamped.** A PDF or Gmail failure comes
    back as a value the webhook logs; `payment_status` stays `"succeeded"`, `invoice_email_sent`
    stays false, the payments list shows an orange "Invoice not sent" under the green pill, and the
    detail screen's **Send invoice and receipt** button re-runs the whole helper — reusing the
    numbers it already stamped. Once they have gone the button reads **Resend invoice and receipt**
    and goes through the `already_sent_at` / `force` prompt the other two emails use.
28. **`resend_payment_email` kind `invoice_receipt`.** Phase E added no action; it added a third
    `kind`. It answers 400 unless `payment_status` is `"succeeded"` — there is no invoice for money
    that has not cleared — 503 when Gmail is unreachable (try again in a minute) and 502 for anything
    else, and its success payload names both numbers so the screen can quote them back.

**Then the documents are filed into the CLIENT's vault** (chat 17, Phase 3, v: 2026-09-29, backend
v64; `flows/client-vault.md`). Once the Gmail draft exists AND `invoice_email_sent` /
`invoice_email_sent_at` are stamped, `draftPaymentInvoiceReceipt` hands the SAME two base64 PDFs to
`fileDocumentsToVault` (`utils/client-vault.ts`), which uploads them to the private `client-vault`
bucket at `<client_id>/<INV-…>.pdf` and `<client_id>/<REC-…>.pdf` and stamps
`invoice_vault_path` / `receipt_vault_path`. The order is VFO's and it is the point: filing comes
AFTER the email, and it NEVER fails the chain — an upload error is logged and leaves the path NULL,
the helper still returns ok, and sweep leg **V** re-renders the issued documents from the row and
files them later (`refileDocumentsToVault`, dated `invoice_email_sent_at`). A render or Gmail failure
returns before this step, so nothing unsent is ever filed.
- **A resend REPLACES the file.** `resend_payment_email` kind `invoice_receipt` runs the same helper
  with `force`, and the path is fixed (upsert), so the resent PDFs — same numbers, dated today —
  overwrite the originals; the tab's **Filed** date moves to the resend. Never one file per send.
- **Latency.** Filing adds two sequential Storage uploads to the in-process chain AFTER the draft and BEFORE `runRevenueShare`, so the clearing webhook — and an
  admin's resend click — answers that much later. Never add a retry loop here (GOTCHA #39): a slow
  or failed upload is leg V's to finish.
- **Provider-funded records file nothing** — no invoice or receipt is issued on them.

## Phase F — revenue share

29. **Clearing chains the payout too.** Every route to `payment_status === "succeeded"` now calls
    `runRevenueShare` **IN PROCESS**, immediately after the invoice and receipt, on all three
    branches — the ACH clearing days later, the out-of-order clearing event, and the card that
    settled inside checkout. Like the two email helpers it **NEVER THROWS**: its caller only has to
    answer Stripe 200. **Since 2026-09-24 clearing stamps and DATES the share but pays it only on its
    pay date** (or Pay now) — `flows/payout-schedule.md`; the chain still runs here, and returns
    `deferred` until the date comes.
30. **The waterfall is STAMPED BEFORE ANY MONEY MOVES**, in ONE update conditioned
    `.is("available_pool", null)`, writing all ten columns at once: `admin_fee_amount`,
    `legal_fee_amount`, `processing_pct`, `processing_fee_amount`, `available_pool`,
    `coi_level_at_payment`, `coi_share_pct`, `coi_share_amount`, `net_profit_pool` and
    `coi_paid_via_ert`. The last is a boolean rather than a figure and it rides with the figures on
    purpose: `computeWaterfall` returns it, the whole object is spread into this one update, and
    a stamped waterfall is never recomputed — so which PATH a payment settled by has to be written
    down beside the numbers it produced, or nothing downstream could tell the two apart. The ONE later
    writer is a superadmin's `edit_coi_share` (2026-11-30), which rewrites `coi_share_pct`, `coi_share_amount`
    and `net_profit_pool` together (`flows/internal-team-share.md` *Editing the COI's share*). Losing that claim
    means another delivery stamped first, so the row is RE-READ rather than overwritten. **Every
    later run reuses the stamped numbers and never recomputes.** That is the whole design: a COI's
    level moves and a strategy's rules are editable, so a retry that re-snapshotted would pay a share
    the payment was never assessed for — and a transfer sized by numbers nobody kept is a payout with
    no record of why it was that size.
31. **The arithmetic lives in `utils/revenue-waterfall.ts`** — pure, no IO, and the ONE place the
    order and the rounding are written down. It mirrors `computePreview` in `revenuePreview.js`
    step for step (`round2` at every stage, admin fee off the OFFSET, ERT's percentage off WHAT
    REMAINS, affiliated = `pathAMothership`: mothership 1 or 46), because the admin was shown a figure before the
    client was ever asked for money and the server has to arrive at the same one. Values from
    PostgREST are coerced with `Number()` and a NaN reads as 0, so one unset rule cannot poison every
    figure below it. `StrategyRules` carries `model` and `rules` beside the six fee columns, and
    `strategy.model === "client_fee_pool"` takes the branch described in *The Implementation Fee*
    before any of this runs (mirrored by `computeClientFeePoolPreview`); everything from here on is
    the LEOS arithmetic. Two rules bend the middle of it. **`legalFeeWaived` is a REQUIRED input**, not
    an optional one, precisely so no caller can forget it and quietly charge a client for a letter
    nobody ordered; waived makes the legal line 0 and leaves `legal_fee_flat` alone. And
    `pathAMothership` — mothership 1 (ERT) or, since 2026-12-18, **46 (VFO)**, IAG: VFO is paid exactly
    what ERT is on its own COIs — now decides TWO things: the affiliated processing percentage as before,
    and **Path A** — an affiliated COI's `coi_share_pct` comes from `strategies.affiliated_share_pct`
    instead of the level ladder. Their level is still snapshotted, because it is a fact about the COI
    at the moment of payment that a human reads on the payment screen; it simply does not decide
    their money. **Only ERT's COIs go `Via ERT` or take the ERT split**: a VFO COI's flat share
    follows its payout method (Paid outside the portal — VFO pays its COI, an admin checks it off),
    and on LEOS the affiliated processing fee is VFO's, `processing_fee_payer` "VFO" (migration 126),
    its step reading "VFO processing fee paid" (ERT gets nothing on that payment). Film, R&D and OG
    Planning Fee exclude ERT only, so a VFO COI stays on the ladder there.
32. **`rev_paid` has five values plus one in-flight claim, and `revenue-share.ts` owns all of them.**
    `"succeeded"` (the transfer exists at Stripe — terminal), `"Not Due"` (the waterfall left the COI
    nothing — terminal), `"Awaiting Payout Account"` and `"Failed"` (owed, and NON-terminal on
    purpose, the same shape as VFO's "Awaiting Connect Setup"), `"Via ERT"` (**Path A**: the share is
    settled outside the portal — terminal for this pipeline), plus `"processing"` while a run holds
    the claim. (Since then `"Check Due"` for a check COI, and since v75 `"Via Team"` — a staff COI's
    share paid with their team pay, terminal like Via ERT, `flows/internal-team-share.md` Phase D1.)
    A held or failed share leaves `rev_completed_at` NULL: the client paid in full and the
    money is still owed, so it must not read as finished. **`"Via ERT"` leaves it NULL too, for a
    different reason** — the state is not the completion. What is still outstanding is an admin's
    acknowledgement that ERT was paid, and that lives on `ert_share_done` / `ert_share_done_at` like
    the three hard-cost ticks, which is where the payment's finishing date comes from.
33. **Path A short-circuits the run, after the stamp and after the "Not Due" check.** If
    `coi_paid_via_ert` is true and a share is actually due, `rev_paid` is moved to `"Via ERT"`
    through the same conditional `writeRevPaid` every other non-succeeded state uses (null, held,
    failed and processing are all valid starting points, since a Path A payment may have parked in
    one of them before this rule existed), one line is logged, and the run returns — **no account
    read, no transfer, no email**. The COI hears from ERT, who actually paid them; telling them twice,
    once from a system that moved no money, would be worse than not telling them. The ordering
    matters: a Path A payment whose pool left the COI nothing is still `"Not Due"`, because marking
    it `"Via ERT"` would put a $0.00 acknowledgement in front of an admin.
34. **Two guards on the transfer, and BOTH are required.** The **claim** moves `rev_paid` to
    `"processing"` conditioned on the states it expects
    (`.or("rev_paid.is.null,rev_paid.in.(\"Awaiting Payout Account\",\"Failed\")")`, plus
    `"processing"` under `force`) with `.select("id")`; a run that changes no rows stops. The
    **Idempotency-Key** — what `stripeFetch` grew an option for — is deterministic **per ATTEMPT**,
    `revshare-client-<payment_id>-<timestamp>`, minted by the claim update itself and stored in
    `client_payments.rev_idempotency_key` so the key and the in-flight state land together or not at
    all. It is REUSED in exactly one case: a mid-flight resume, previous state `"processing"`, reached
    only with `force`, where a transfer may already exist at Stripe under that key. From null,
    `"Awaiting Payout Account"` or `"Failed"` a FRESH key is minted, because no transfer exists to be
    duplicated — and because a key held fixed per payment made a REFUSED transfer unretryable for 24
    hours, Stripe replaying the cached refusal at every press of the retry button (GOTCHA #22). A claim
    without the key double-pays when a committed transfer's response is lost, because from this side
    that call never finished; the key without a claim double-pays on two concurrent deliveries.
35. **Destination is checked LIVE**, `GET /v1/accounts/{id}`, and pays only on
    `capabilities.transfers === "active"` **and** `payouts_enabled === true` — an id on `members`
    proves an account was created, never that the COI finished onboarding, which is the same reason
    `coi_connect_status` exists. No id, or an id that is not payable, is **Awaiting Payout Account**.
    A read that fails outright is **Failed**, because we do not know the COI is unpayable; Stripe's
    message is logged, never the key that fetched it.
36. **The transfer** POSTs `/v1/transfers` for `Math.round(share × 100)` cents in USD to the COI's
    account, described `Revenue Share - Client: (<client_number>) <Name> - COI: (<member_number>)
    <Name> - <Strategy>`, with metadata `payment_id`, `client_id`, `member_number` and
    `pipeline=COI_PAYOUT`. `source_transaction` is the PaymentIntent's `latest_charge`, so the payout
    is traceable to the charge the client's money arrived on and draws on those funds rather than the
    platform balance at large — but a PaymentIntent that cannot be read is logged and the transfer
    goes ahead WITHOUT it, because holding a COI's money over a diagnostic lookup is worse.
37. **SUPERSEDED (chat 24): the COI is told by ONE payout statement per run** — `COI_PAYOUT` /
    `coi_payout_statement` + a PDF of every client in it (`flows/payout-schedule.md` *Payout statements*);
    `runRevenueShare` drafts nothing now and `coi_revenue_share` is off. Was: **The email is latched on `rev_email_sent_at`** and drafted only after a transfer actually
    succeeds. Template `COI_PAYOUT` / `coi_revenue_share` with fallback constants mirroring the seed —
    ONE template for both kinds of record, deliberately neutral since chat 10 (*Provider-funded
    records*, below);
    tokens `[First Name]`, `[COI Name]`, `[Client Name]`, `[CLIENT_NUMBER]`, `[RECEIPT_NUMBER]`,
    `[STRATEGY]`, `[TOTAL_FEE]`, `[DISCOUNT_NOTE]` (opening the closing paragraph, the first prose
    after the figures), `[SHARE_AMOUNT]`, `[COI_LEVEL]` and `[SHARE_PCT]` — the last two read
    from the SNAPSHOT columns, so the email explains the figure that was actually transferred. The
    body is a WIG-styled HTML layout — white card on a light ground, slim navy top rule, orange
    eyebrow, hairline detail rows, a green received pill and a green-accented share card — carrying
    the same information in the same order as VFO's member revenue-share email but none of its
    styling. It is the one
    payment email addressed to the COI, so `RECIPIENT` and `COI` both resolve to their address and
    `CLIENT` is offered for a Cc. A COI with no address on file is logged and skipped with the
    transfer standing and `rev_email_sent_at` still null. The stamp is written only after Gmail
    accepts; a stamp failure is logged only, or the next reader drafts a second copy.
38. **`retry_revenue_share`** (authed) finishes a share the webhook could not, and one action covers
    every way it can be unfinished — held, failed, transferred with the email undrafted, or
    `rev_paid` still NULL because nothing ever ran (a payment that cleared before Phase F shipped, or
    a webhook run that died before writing a state) — because they are one sequence and the helper
    decides how far to get. It answers 400 unless the
    payment cleared — `payment_status = "succeeded"` on a client payment, `revenue_received_at` set on
    a provider record, each with its own wording — 400 on `"Not Due"` (there is nothing to retry into), 400 on `"Via ERT"` ("This
    share is paid to ERT outside the portal — tick it off on the payment", which says where to go
    rather than just saying no) and 400 once the share is
    both transferred AND emailed; 503 for Gmail unreachable, 502 for Gmail refusing the draft. It
    always passes `force: true`, which is safe precisely because of the idempotency key: past those
    four refusals, every call is a deliberate "finish this". A retry that stays held or failed still
    answers 200 with the state — that is the truth about the payment, not a failure of the request.
    The frontend matches it: the "Run/Retry revenue share" button does not render on a `"Via ERT"`
    payment at all.
39. **`start_client_payment` refuses a fee that leaves nothing to share.** Before the row is
    inserted it loads the client's COI (400 "The client's COI could not be found.") and the
    strategy's six rule columns, runs the same `computeWaterfall` — with the waiver from the body, so
    the guard is assessed against the fee the client will actually be quoted — and answers 400 "The
    client fee
    must cover the hard costs and the processing fee." when `available_pool <= 0`. The form already
    blocks that case, which is exactly why the check belongs here too: the preview is DISPLAY ONLY,
    the server does not trust the form, and a fee that cannot cover the hard costs is a typed amount
    that is wrong — a missing digit, or an offset and a fee the wrong way round. On a
    `client_fee_pool` strategy the guard runs with `offsetAmount` 0 (the branch reads nothing off
    it) and can only trip on a non-positive fee, which the money parser has already refused. The
    receipt action carries the same guard against the provider arithmetic: 400 "Row N: These inputs
    leave no revenue to share." from `resolveProviderInputs` when `expectedRevenue` comes back zero
    or less.
40. **Hard costs by transfer — after the share.** `chainRevenueShare` (`book-client-payment.ts`) runs
    `runHardCostTransfers` straight after `runRevenueShare` on every clearing branch, and it pays
    the stamped `legal_fee_amount` and `admin_fee_amount` to the payees the row names, off the same
    charge (`source_transaction`), with its own claim, per-attempt key and states on
    `legal_fee_paid` / `admin_fee_paid` (the `rev_paid` vocabulary). A row naming no payee for a
    cost — a waived letter, a LEOS request raised before any active GFX row in its mode, anything
    raised before chat 15 — keeps the manual tick. `retry_hard_cost` is the step's Retry; sweep leg H
    is the nightly finisher. The whole of it is `flows/hard-cost-payees.md` (v: 2026-09-22).

## Phase G — the sweep

Every stage above can stall: a Gmail outage swallows a draft, a COI has no payout account yet, a
client simply does not pay. Phase G adds one PUBLIC action, `run_payment_sweep`, fired nightly by
pg_cron at 10:00 UTC, that re-offers the stalled rows to the SAME latched helpers this flow already
uses — the revenue share, the confirmation, the invoice and receipt, and the request email — and adds
one new email of its own: a **payment reminder** two business days after the request went out, latched
on `client_payments.payment_reminder_sent_at`. It changes nothing in this flow; it just finishes it.
Leg **H**, right after A, re-offers the hard-cost transfers (step 40). Legs B to E filter
`funded_by = 'client'` explicitly — none of what they chase exists on a
provider-funded record — while **leg A chases both pipelines**, because once a record has cleared,
however it cleared, the COI is owed the same share by the same helper. Leg B's predicate names
`confirmation_status = 'Confirmation Needed'` exactly, so a row that settled on booking ("Not
Needed") is never chased for an email it was never owed.
Since chat 17 (v: 2026-09-29) leg **R** runs FIRST and asks Stripe about rows whose webhook may
never have come (`reconcilePayment`, above), leg B skips a `failed` row, **E2** drafts a second
reminder, **I** drafts an undrafted failed-payment email, and **J** raises the follow-up bells
(`payment_overdue`, `bank_verification_stalled`, `payout_followup`); every run leaves a
`sweep_runs` heartbeat. Since v63 a refunded row (`refund_status` anything but null / `failed`) is
left out of R, A, H, B and C, and leg **K** drafts a refund email that did not go (*Refunds*,
below). Since v64 leg **V**, last, files into the client's vault any issued invoice and receipt that
did not land there (*Phase E*, above). Full walk-through in `docs/flows/nightly-sweep.md`.

## Notifications — who on the team hears about this payment

A payment is money, and money has an audience. The detail screen's **Notifications** card sits between
Progress and Details and is open to EVERY admin — who follows a payment is a workload decision the team
makes among themselves, not a rank. **Recipients are TEAM MEMBERS and there is no Tax Planner** (Jake,
2026-10-06; migration 74, backend v79; `client_payments.tax_planner_email` was dropped by migration 76
(2026-10-07), and `set_payment_tax_planner` is gone).

- **Notified automatically:** the payment's **Advisor** and **Implementation Specialist**
  (`advisor_id` / `is_id`), shown as fixed chips with their role.
- **Other notification recipients** are a SET, so they get a table: `payment_notification_recipients`,
  `(payment_id, team_member_id)` UNIQUE, `team_member_id` FK `team_members` CASCADE (and CASCADE from
  the payment), carrying `added_by`. `update_payment_recipient` takes `team_member_id` and `subscribed:
  true|false` and is idempotent in both directions — an add that hits the unique violation is
  success, and removing somebody who is not there is success — because the caller is a chip that
  flips, and a double-click must not be an error.
- **A team member with no portal login** (`team_members.admin_email` NULL) can be picked and is shown
  with a "No login" tag, but is never notified until they have one.

**The list starts as whatever the form named, and NOBODY when it named nobody** (Jake, 2026-09-09).
`start_client_payment` inserts exactly the team members the body carried, right after the row lands; a
chip removed on the form stays removed, and a body with no list at all — the form when its roster
failed to load, or an older caller — seeds no one. It used to seed the raising admin in that case, and
that put people on records they had not chosen. The insert is deliberately NON-FATAL: the payment
request and the Stripe wiring are what that action exists for, and convenience rows anybody can re-add
from this card must never cost a client their payment link. Migration
`20260904120000_payment_notification_assignments.sql` backfilled the creator onto payments that
already existed when the join table was created, joining `admins` so a `created_by` that no longer
matched a live admin was skipped rather than breaking the foreign key.

`update_payment_recipient` re-reads through `loadPaymentDetail` and answers the SAME body as
`load_client_payment` (one shared `paymentDetailBody` helper): `recipients` and `auto_recipients` as
TeamRef `{ id, name, has_login, role? }` (`role` only on the automatic two), plus the admin directory
— **email and name only**, `loadAdminDirectory` in `actions/admins/directory.ts` — which now only
names the actors in the payout history. The pickers read the shared team roster (`load_team_members`,
any admin; every row carries a `has_login` boolean).

**NOTHING IS EMAILED FROM ANY OF THIS.** These are what the in-portal bell resolves: the default
audience `PAYMENT_RECIPIENTS` = the Advisor + the Implementation Specialist + every picked team member,
each ONLY if they have a portal login (`paymentRecipientEmails`, `utils/payment-recipients.ts`) — and,
when that resolves to nobody, the SUPERADMINS.
`flows/notifications.md` is the whole of it — 33 rules now (v: 2026-11-25), including the
`revenue_received` one a provider record raises, chat 17's fourteen failure and follow-up rules, and
the refund pair `payment_refunded` / `refund_failed`.

## What the admin sees afterwards

- The Payments tab is where a payment is TRACKED, never started (`ClientPayments` in
  `CoiClients.jsx`): an auto-layout table, **newest first**, under a column header: Date |
  Strategy | **Basis** | **Amount** | Method | Status. The two money columns are named for what they
  MEAN rather than for what LEOS calls them, because a provider-funded record has neither an offset
  nor a client fee: Basis is the offset here and the box label, the contribution, the hours ("2.5
  hrs") or the event and its base ("Loan $100,000.00") there, Amount is
  the client fee here and the received (or, in muted "expected", the forecast) revenue there.
  `basisText` prints an em dash where the basis is null — an Implementation Fee has no offset and a
  pass-through row (Cost Segregation, Film Deduction, R&D Credits) no contribution, because each is its own figure — rather than `$—`, which
  would claim a missing amount where there was never one to miss. The pay
  link is not on the list — it is on the
  payment's own detail screen, which the row opens. The date is `payment_date` once the
  money has moved and `created_at` before that — always the row's most recent fact. Method reads
  `ACH ····1234` (`Card ····1234` on a card), or nothing at all while there is no payment (a dash
  would read as "paid, method unknown"). The status pill reads `payment_status` capitalised — **Processing**, **Succeeded** in
  green — and before Stripe has produced one, **Awaiting payment** if the email went or a red
  **Email not sent** if the draft failed. Since chat 17 (`statusOfPayment` in `PaymentDetail.jsx`,
  `stageOf` in `overview/shared.ts` for the overviews) two more, both orange: **Failed** on a
  `failed` row, and **Awaiting bank verification** on `processing` with
  `bank_verification_pending_at` (VFO's pill wording) — underneath it is still `processing`, but no
  money has moved. **Money that came back outranks the status it came back from** (v: 2026-09-29,
  the same order in `statusOfPayment` and `moneyBackStage`): the portal's own refund first —
  **Refunded**, **Refund pending** (`processing` or `pending`), **Refund recorded** (a provider row
  too) — then **Refunded in Stripe**, then **Disputed** / **Dispute lost**, all orange. An orange "Confirmation not sent" sits under the pill while
  `confirmation_status` is "Confirmation Needed", and an orange "Invoice not sent" under a green
  Succeeded pill while `invoice_email_sent` is false — joined by "Revenue share held" on
  `rev_paid === "Awaiting Payout Account"` and "Revenue share failed" on `"Failed"`. A cleared
  payment can owe several of those, and the lines stack.
- **The whole row is clickable** and opens `PaymentDetail`, which REPLACES the client hero and its
  pills exactly as an open client replaces the COI's — the standing "nested detail takes over the
  parent header" rule, one level down. Inside: its own hero, a "← Back to payments" `BackLink`
  under it (never above the hero) — or the origin's own back link in ONE click when the visit
  deep-linked in from an overview, a receipt or Accounting (*Two phrases, two screens*, below), then,
  above the steps, an orange-ruled **alert box** when the state changes what the admin should do
  next — "Payment failed on <date>." with the stored reason, "No money was collected. The pay link
  is open again", and whether the failed email is drafted or still owed to the daily check; or
  "Awaiting bank verification." (manual entry, test deposits, the verify-bank email instead of the
  confirmation, Stripe cancels at about 10 days); or "Payment disputed." / "Dispute won." /
  "Dispute lost." with Stripe's reason and what to do; or "Refunded in Stripe." with the amount and
  date (a dashboard refund, outside the portal) — a
  **Progress** card
  rendering the server's `steps` (done mark or a real checkbox, **`label`**, owner chip, date), the
  **Payout** card (`flows/payout-schedule.md`) and under it the **Refund** card (*Refunds*, below), a
  **Notifications** card ("Notified automatically" Advisor / Implementation Specialist chips and the "Other notification recipients" chips — see above) and a
  **Details** card of fields — the invoice and receipt numbers, the available pool, the COI's level
  and share, the net profit pool, the revenue-share status and the transfer id among them; on a
  `client_fee_pool` payment the Offset amount and Legal opinion letter fields are not drawn at all,
  and a stamped `card_processing_fee` adds "Card processing fee $X (paid by the client)" — plus the
  actions: **Send payment email** while the request has never gone, **Resend payment email** once it
  has — both, and the copyable pay link, on an unpaid OR a `failed` row, whose link is open again —
  **Resend confirmation** once there is a payment (hidden on a "Not Needed" row and on a `failed`
  one, where the server would only ever answer with its refusal), and, on a SUCCEEDED payment only, **Send
  invoice and receipt** (reading **Resend invoice and receipt** once they have gone), **Retry revenue
  share** while `rev_paid` is held / failed / processing — reading **Run revenue share** when
  `rev_paid` is still NULL, because then nothing has run at all — and **Send revenue share email**
  once the transfer landed with `rev_email_sent_at` still null. The invoice message names both numbers; the
  revenue-share message is composed from what came BACK, not from what the button said, because one
  action covers three outcomes. In the Progress list the rev-share row shows its state in orange
  after the amount ("$1,147.50 · Awaiting Payout Account") and reads "No share due" instead of an
  amount when the waterfall left the COI nothing — in which case the rev-share EMAIL step drops out
  as not applicable — and the greyed row says so, "· No share was due".
  Coming back re-reads the list, because a step ticked in the detail changes the row it came from.
- **Accounting → Payments lists the same rows across every client.** The `AccountingPaymentsPanel` renders
  every payment in the portal, newest first, through the SAME `PaymentsGrid` the client's Payments tab uses
  (with a leading Client / COI column switched on) and opens the SAME `PaymentDetail` behind every row.
  Its toolbar sorts by **Payment date** (newest or oldest; a payment not made yet last both ways) and
  filters by a **Payment date** range (This / Last month, This year, or From / To, inclusive, in the
  browser's timezone like the Date column) — IAG, 2026-11-23. The date is `paidAt` in `PaymentsGrid.jsx`:
  a provider row's `revenue_received_at`, else `payment_date` — for an ACH the day it was paid until it
  clears, then the day it cleared — and NONE for an unpaid, voided or failed payment or a bank account
  still being verified, so a range leaves those out.

### Two phrases, two screens — `label` and `action`

**Every step carries BOTH, and neither is derived from the other.** `label` is the STATE — what is true
once the tick beside it is on ("Payment request emailed", "Client submitted payment", "COI share paid
to ERT"). `action` is the WORK OUTSTANDING, phrased to read correctly while the step is UNTICKED
("Email payment request to client", "Awaiting client payment", "Confirm ERT has paid the COI",
"Awaiting funds to clear", "Pay administration fee", "Pay legal opinion letter fee", "Pay ERT
processing fee", "Send payment confirmation email", "Send revenue share email", "Retain internal team
share"). They exist because two screens ask different questions of the same list: the **progress list**
renders `label` beside a tick, where a past tense is a fact; the **overview rows** surface the first
unticked step under **"Next action"**, where a past tense reads as if the work were already done. The
two are written side by side in `utils/payment-steps.ts` and must be kept in step when either changes.

**The COI-share step's action follows its state**, because that is the one step whose not-done has
kinds (`revShareAction`): `Failed` → "Retry COI revenue share", `Awaiting Payout Account` → "Awaiting
COI payout account", `processing` → "COI revenue share transfer in progress", and otherwise — null,
`succeeded` or `Not Due` — "Pay COI revenue share". Two more steps' actions follow the row since
chat 17: the checkout step's reads "Payment failed — awaiting client retry" on a `failed` row, and
the invoice step's "Pending — bank verification" (owner Client) while a manual entry is verified.

**`summarizePayment` (`actions/overview/shared.ts`) is the only reader**, and it deliberately calls
`buildPaymentSteps` rather than keeping a rule of its own: "what is next" is only meaningful if it
agrees with the pipeline the detail screen draws. It takes the first step that is applicable and not
done, and answers `next_action` (that step's `action`, falling back to its `label` as belt and braces)
plus `next_owner`. An INAPPLICABLE step is skipped rather than reported — a revenue share that was
never due is not work waiting — so a fully settled payment answers `next_action: null`.

**On Client Overview that answer is the row's point.** A null reads **"Nothing outstanding"** in words
rather than an em dash (a dash reads as missing data, and this is the opposite), with the Owner cell
left blank because there is nobody to wait on; an **Admin**-owned action reads in orange beside an
orange Admin chip, so the work this team owes stands out from the work it is waiting on somebody else
for; and a **"Needs admin action"** toggle beside the Status filter (`ListFilterToggle` — it reads
"Admin action only" once on) narrows the list to exactly those rows. **The whole row opens that row's
payment** (hover tint plus a card shadow; the table moved to `borderCollapse: separate` so a `<tr>` can
carry a shadow at all), and both NAMES stay links because each is a shortcut PAST the row's own
destination — the client's name to their profile, the COI's to the COI's — which is the reading of
standing UI rule 2 when a row itself navigates. `NameLink` stops the click propagating, so a name never
also fires the row.

**A row opened that way comes back in ONE click.** `coi_overview`, `client_overview`, `accounting` and
`tax_strategies` are the four deep origins (`DEEP_RETURN_TOS` in `CoiSearch.jsx`): from them, the first
back link the admin sees — on the payment detail, or on the client profile — returns to the origin,
with the origin's own wording, rather than walking back out through a COI and a client they never chose
to open. `CoiSearch` builds one `originBack` (`{ label, onClick }`) and hands it down whole to
`CoiClients`, which uses it and passes it on to `PaymentDetail` as `backLabel` + `onBack`.
`mothership_search` is excluded on purpose: that drill-in opens the COI profile itself, so its back
link is already the first one. An ordinary walk in from COI Search is unchanged.
- `load_client_payments` and `load_client_payment` both return `pay_url` composed from the token and
  **never the `checkout_token` itself** — the admin screen needs the link, not the secret inside it.

## Provider-funded records — Boxhouse, 831(b), MDCD, Cost Segregation, Film Deduction, R&D Credits, Consulting Fee, Closehaul

**On eight of the eleven strategies the client never pays through this portal.** They pay the provider —
Boxhouse, SRA, the MDCD strategy, Closehaul, ERT for a cost segregation study, a film deduction, R&D
credits or oil and gas — and the provider later pays
IAG its revenue, as ONE LUMP SUM covering several clients (Jake, 2026-09-09). No money for
those eight passes through Stripe here, so a
"payment" on them is a **revenue record**: the same `client_payments` row and the same screens, because
it is the same question — what is owed to whom on this client's strategy, and has it been settled.
`strategies.funded_by` decides which pipeline a strategy runs, and `client_payments.funded_by`
snapshots that answer onto the row for the same reason `coi_paid_via_ert` is snapshotted: the step
machine is handed the row and nothing else.

**THE ENTRY POINT IS THE RECEIPT, AND IT IS NOT THIS FLOW.** Since chat 11 those records are not
raised one at a time and cleared later; the lump sum itself is recorded on the **Tax Strategies** tab
as a `provider_receipts` row, split across the clients it covered, and every client row is **born
received** — its `revenue_received` stamp is written by the insert that creates it. `start_client_payment`
REFUSES a provider strategy outright, with 400 "`<name>` is recorded as a receipt from the Tax
Strategies tab.", and `mark_revenue_received` no longer exists: it was the action
that added a stamp to a row raised before the money came, and a row raised by a receipt has never been
in that state. The whole of it — the form, the sum rule, the per-row people, the three steps, the
receipts list and the receipt screen — is **`docs/flows/provider-receipts.md`**.

What stays true of this flow, and is what the two pipelines share:

- **`revenue-share.ts` branches in exactly two places.** First, **"cleared" has two spellings**:
  `payment_status === "succeeded"` on a client row, `revenue_received_at != null` on a provider one —
  a provider record has no `payment_status` and never will, and on these rows that column is set by the
  insert, so they are cleared the moment they exist. Second, the STAMP reads
  `computeProviderWaterfall` with `pool: revenue_received` — **what actually arrived on THIS client's
  line, not what the record expected**, because a lump sum rarely matches a per-client expectation to
  the cent. Everything below the pool is the LEOS code on the LEOS columns: `Not Due`, `Via ERT`, the
  live account check, the transfer, the hold, the failure, the email, the ten stamped columns and the
  rule that they are never recomputed. `retry_revenue_share` applies the same clearing test, with its
  own wording for a record whose revenue has not arrived.
- **The pool arithmetic is shared, and the previews mirror it.** `expectedRevenue`,
  `implementationFee` and `computeProviderWaterfall` (`utils/revenue-waterfall.ts`) are what
  `computeProviderPreview` (`src/lib/revenuePreview.js`) mirrors on screen, exactly as `computePreview`
  mirrors `computeWaterfall` here — and both previews are DISPLAY ONLY: the inputs go to the server,
  never the arithmetic. **Expected revenue** is the commission for the box size, or the premium ×
  SRA's premium-tiered retention percentage × IAG's 30% first-year / 20% returning cut (two
  roundings, not one — the retention fee is real money SRA keeps before it is a base for anything), or
  a straight 15% of the investment — or, on Cost Segregation, Film Deduction and R&D Credits
  (`pass_through`), the row's own amount; or, on Consulting Fee (`hourly_rate`, key `OIL_GAS`), the chargeable hours ×
  `rules.hourly_rate`; or, on Closehaul (`event_pct`), the base × the chosen event's `pct` (2% of a
  loan amount, 20% of an interest fee): `expectedRevenue`'s third argument is a `baseAmount` that is
  the contribution on 831(b) and MDCD, the event's base on Closehaul and the receipt row's amount on a
  pass-through, which asks no inputs at all. **The implementation
  fee** ($2,500 / $1,800 / 5% capped at
  $10,000, waivable on MDCD; none on the pass-through, hourly and per-event strategies) is **informational only**: billed by its own
  automation, shared by nobody,
  never off the pool — its ONE consequence is MDCD's Path A percentage, 55% charged and 60% waived,
  which is why the waiver is snapshotted onto the record as an input rather than recomputed later.
  **Path A needs BOTH flags** — mothership 1 (ERT) or 46 (VFO, 2026-12-18, item 31) AND `strategies.affiliated_via_ert` —
  because on 831(b) and Cost Segregation an ERT-affiliated COI is paid by this portal on the level
  ladder like anyone else (Closehaul, like Boxhouse and MDCD, has a Path A at 60%). **An excluded
  mothership comes before either path**: `computeProviderWaterfall` reads
  `rules.excluded_motherships` first, and a listed mothership's COI earns 0%, is never on Path A, and
  lands on `Not Due` — ERT on Film Deduction, R&D Credits and Consulting Fee, where ERT pays its COIs
  itself and this portal owes them nothing.
- **The progress list is THREE steps**, not ten: the COI's share, the revenue-share email, the
  internal team share (`providerSteps` in `utils/payment-steps.ts`). The seven client-facing and
  hard-cost steps are absent rather than inapplicable, and "Revenue record created" / "Revenue
  received from provider" are gone because both were true the instant the row existed.
- **In the nightly sweep, leg A takes both pipelines** — one `.or()` per question, so the pair reads
  "cleared, either way, AND unfinished" — while legs B to E filter `funded_by = 'client'` explicitly,
  because nobody was emailed and nothing was charged on these records. Several of those legs would
  exclude them today anyway, but only by ACCIDENT of a null column (`flows/nightly-sweep.md`). Leg A is
  also what finishes a receipt whose run timed out part way through.
- **One COI email covers both kinds of record.** Rather than a template per strategy,
  `20260909160000_coi_revenue_share_email_neutral.sql` rewrote the `COI_PAYOUT` / `coi_revenue_share`
  row — and the fallback constants that mirror it — until every line is true of both: **"Payment
  received"** rather than "Client fee received", a **Reference** row rather than "Receipt number", and
  the "Paid in full" line gone. `[RECEIPT_NUMBER]` resolves to the client's receipt number on LEOS and
  to `revenue_reference` on a provider record (an em dash when neither exists), and `[TOTAL_FEE]` to
  whichever amount actually arrived, because `total_fee` is NULL on a provider row. `email_templates`
  still holds SEVEN rows: this was a rewrite, not an eighth.
- **What the admin sees.** The payments grid's money columns read **Basis** and **Amount** — Basis is
  the box label on Boxhouse, the contribution on 831(b) and MDCD, "2.5 hrs" on Consulting Fee, "Loan
  $100,000.00" on Closehaul and an em dash on the pass-through strategies,
  Amount is the received revenue or
  the expected one with a muted "expected" beside it — and the status pill is one of two stages of its
  own, **Awaiting provider payment** or **Revenue received**, because there is no Stripe state to
  report and no request was ever emailed. The detail screen shows the inputs the record was raised on,
  the expected and received revenue, the received date and the reference, and hides the client fee, the
  method, the documents and every email action; it also carries a **"View receipt"** link to the lump
  sum this record was one line of, shown only to an admin who may see the Tax Strategies tab.

## Refunds — the Refund button (chat 17, Phase 2, v: 2026-09-29)

Money back to the client, from the payment detail screen, on BOTH pipelines. Backend v63, migration 62
(`20260929140000_refunds.sql`). **Jake's decisions** (2026-09-29, all wording approved in chat):
refund ONLY while nothing has gone out; also refused once anything is marked paid by hand; allowed with
a warning while a check is only Due or a Via ERT share unticked; a card refunds the FEE, never the card
fee (the client keeps paying it — VFO's rule); a refund EMAIL only, no credit note; a provider-funded
refund emails the client too; ANY admin may refund; a reason is required; "Refund" / "Confirm refund"
where money moves back through Stripe, "Record refund" / "Confirm refund recorded" where it does not.

**The columns** (migration 62, written ONLY by `actions/payments/refund.ts` and the refund branch of
`stripe-exceptions.ts`): `refund_status` (`processing` | `pending` | `refunded` | `recorded` |
`failed`, CHECK), `refund_kind` (`pi_cancel` | `stripe_refund` | `record_only`), `refund_amount`,
`refund_id`, `refund_reason`, `refund_by`, `refund_requested_at`, `refund_completed_at`,
`refund_failure_reason`, `refund_idempotency_key` (per ATTEMPT, #22, written by the claim) and
`refund_email_sent_at` (the email's latch). **A refund never writes `payment_status`, `rev_paid` or
the stamped waterfall** — the row keeps what it was; `refund_status` is the one fact that a refund
exists. `REFUND_ACTIVE` (`processing`, `pending`, `refunded`, `recorded`) is what stops every payout;
`failed` is not active, because it may be retried. **A portal refund also VOIDS the payment's internal team
shares** (`voidTeamShares`, status `void`, reason `refunded`; chat 18 — nothing has been paid on them while a
refund is allowed; `flows/internal-team-share.md`).

**The ONE rule — `refundCheck(row)` in `utils/refund.ts`.** `load_client_payment` ships it as
`payment.refund` (`{ blocked, warnings, kind, amount }`), so the card greys the button with the
server's own words, and `refund_payment` runs it again before claiming. Blocked, first match wins:

1. Already `refunded` / `recorded`; `pending` ("on its way to the client"); `processing` and not
   stale ("Reload in a minute").
2. A provider row with no `revenue_received_at`. A client row that is unpaid, `failed`, has no
   `payment_intent_id` (refund it outside the portal), was already refunded in the Stripe dashboard
   (`stripe_refunded_amount > 0`), or is DISPUTED (`dispute_status` set and not `won` — money back
   goes through the dispute; this reason comes before any payout reason).
3. Anything gone out: `rev_paid` outside null / `Awaiting Payout Account` / `Failed` / `Not Due` /
   `Check Due` / `Via ERT` (`REFUNDABLE_REV_STATES`), or `rev_transfer_id` / `rev_check_number` set;
   either fee's `{cost}_paid` outside null / `Awaiting Payout Account` / `Failed`, or its
   `_transfer_id` set.
4. Anything marked paid by hand: `legal_fee_done`, `admin_fee_done` or `processing_fee_done` (a
   ticked legal, admin or ERT processing fee), or `ert_share_done` (the share marked paid to ERT).

Allowed, with an orange warning in the confirm box: `Check Due` ("Make sure the COI's check has not
been mailed"), an unticked `Via ERT` ("Make sure ERT has not paid the COI"), and a stale claim. The
AMOUNT is `total_fee` on a client-funded row (on a card the fee, never the grossed-up charge —
`card_processing_fee` stays with Stripe) and `revenue_received` on a provider row.

**The three money paths** (`refund_payment`, mode from `modeForPaymentRow`):

| The payment | What `refund_payment` does | `refund_kind` → `refund_status` |
| --- | --- | --- |
| An ACH still in flight (`payment_status = processing`) | `POST /v1/payment_intents/{id}/cancel` (`requested_by_customer`, key `<claim key>-cancel`) — no money ever moves. If Stripe refuses (the debit already posted) it falls through to the refund row below, which Stripe holds until the charge settles. | `pi_cancel` → `refunded` at once; the outcome write also clears `bank_verification_pending_at` (coded 2026-09-29, **live from v65**), so a cancelled manual entry stops reading as awaiting verification |
| A settled ACH, or a card | `POST /v1/refunds` — `payment_intent`, `amount` = the fee in cents, `reason=requested_by_customer`, `metadata[payment_id]`, `metadata[pipeline]=CLIENT_REFUND`, Idempotency-Key = the claim's key | `stripe_refund` → `refunded` if Stripe answers `succeeded`, else `pending` until `refund.updated` |
| A provider-funded record | Nothing at Stripe: the money goes back outside the portal | `record_only` → `recorded` |

**The claim, and the transfer claims — both sides carry the other's condition (#37).** The refund
claim is ONE conditional update writing `refund_status = processing`, the kind, amount, reason,
`refund_by` (the SESSION's admin), `refund_requested_at` and a fresh key `refund-<id>-<ms>`,
conditioned in SQL on the SAME money columns `refundCheck` read — `rev_paid` refundable (null
spelled out), `rev_transfer_id` and `rev_check_number` null, both fees refundable with no transfer
id, none of the four `*_done` true — and on `refund_status` null or `failed`. No row → 409 "This
payment changed a moment ago (a payout may have just gone out)". The other side: `payoutGate` reads an
active refund as `on_hold` and `pendingTransfers` answers `[]` (`utils/payout-schedule.ts`), and the
`rev_paid` claim in `revenue-share.ts`, both fee claims in `hard-costs.ts`, `record_check_payment`'s
write and `update_payment_step`'s tick each add `.or("refund_status.is.null,refund_status.eq.failed")`.
Whichever lands first, the other changes no row: exactly one wins.

**Stale resume.** When the Stripe call THROWS (no answer at all) the claim and its key stay, and the
admin reads 502 "Wait five minutes, then press Refund again". `refundStale` — `processing`, a stored
key, `refund_requested_at` more than 5 minutes ago (`STALE_REFUND_MS`) — re-opens the button with the
"resumes that same refund" warning, and that press claims on `refund_status = processing` AND the
stored key, REUSES it and keeps the original `refund_requested_at`, so Stripe replays the refund it
made rather than making a second. The outcome write (`finish`) is conditioned on `processing` and the
key, so a write for a superseded attempt changes nothing.

**After the outcome:** `refund_status`, `refund_kind`, `refund_id`, `refund_completed_at` (not on
`pending`); a `refunded` event in `payout_events` (reason, actor); the **`payment_refunded`** bell
("Refund recorded" / "Payment cancelled and refunded" / "Payment refunded", each saying no share or
fee will be paid); the refund email; and the payment detail body, so the screen re-renders in place.

**A failure puts the payouts ON HOLD.** A Stripe refusal, or a refund answered `failed` / `canceled`:
`refund_status = failed` with `refund_failure_reason`, then `holdForFailedRefund` — the money is back
in IAG's balance but still owed to the client, so nothing may go to the COI or a payee until a person
decides — sets `payout_hold` ("Refund failed: <why>", by the admin; conditional on the hold being
off; a `held` event), the **`refund_failed`** bell (`dedupe: "none"`: each failure is told) and a 502
with the reason. Refund may be pressed again (a fresh key); Release on the Payout card is the
person's decision.

**The webhooks** (`stripe-exceptions.ts`, #38). `refund.updated` / `refund.failed` act ONLY on
`metadata.pipeline = CLIENT_REFUND`, find the row by `metadata.payment_id`, apply the per-row mode
guard, and ignore a refund id that is not the one stored. `succeeded` promotes `processing` OR
`pending` → `refunded` (+ `refund_completed_at`, `refund_id`) — `processing` because Stripe can
answer before `refund.ts` has written its own outcome, whose write then finds nothing to change.
`failed` / `canceled` / `refund.failed` flips `processing` / `pending` / `refunded` → `failed`, clears
`refund_completed_at`, RE-ARMS the email latch (`refund_email_sent_at` null — the client was told a
refund was issued and the next one must tell them again), holds the payouts (actor "Stripe") and
bells `refund_failed`, saying the client was already emailed. `charge.refunded` on a row whose
`refund_status` is set and not `failed` is SKIPPED — it is the portal's own refund, not one "outside
the portal"; a dashboard refund keeps its Phase 1 path. On the booking side (`book-client-payment.ts`)
the cancel's `payment_intent.canceled` reaches `failPayment`, which returns first on an active refund:
no failed email, no re-opened link, no bell, and **`payment_status` stays `processing` underneath**
(the pill reads Refunded and the sweep skips it). An ACH whose refund fell through to a held refund
still clears: `payment_intent.succeeded` records `succeeded` but runs no `funds_cleared`, no invoice
and receipt, no share. `reconcilePayment` answers `unchanged` on a refunded row.

**The email** (`refund-email.ts`, `CLIENT_PAYMENT` / `client_payment_refund`, migration 62, To
`RECIPIENT`): subject "Innovation Advisory Group - Refund of your [STRATEGY] payment - [Client Name]",
body "Dear [First Name]," + `[REFUND_DETAIL]` + a questions line; `[REFUND_AMOUNT]` also resolves.
`[REFUND_DETAIL]` has FOUR variants, by how the money goes back: `pi_cancel` (cancelled before it was
collected, nothing will be taken), `record_only` (the refund has been processed), a card (to the card
ending ****NNNN, 5-10 business days, plus "The card processing fee of $X is not refundable." when one
was charged) and a bank account (ending ****NNNN, within 5 business days). Drafted on `pending` /
`refunded` / `recorded` only, latched on `refund_email_sent_at`, NEVER THROWS; one that did not draft
is sweep leg K (`flows/nightly-sweep.md`).

**What the admin sees.** The **Refund** card (`RefundCard.jsx`) sits under the Payout card on every
payment detail. Before: the button ("Refund" or "Record refund"), greyed with `blocked` beneath it;
pressed, a confirm box in the approved wording by path (the in-flight ACH: Stripe cancels it if it
can, else refunds it once settled; a card: the card processing fee is not refundable; a bank account;
a provider row: "No money moves here"), the warnings in orange, **Reason (required)** (≤500), and
"Confirm refund" / "Confirm refund recorded" — a write, never retried, 60 s clock. After: "Refunded" /
"Refund on its way" / "Refund recorded" / "Refund in progress" with the amount, who, when and the
reason ("the bank transfer was cancelled before it was collected, so no money moved" on a cancel),
and "No share or fee will be paid on this payment." A failed last attempt shows its reason in orange
above the button. The Payment pill reads **Refunded** / **Refund pending** / **Refund recorded**
(*What the admin sees afterwards*, above), the Payout pill **Refunded — nothing paid**
(`shared/PayoutPill.jsx`), and `buildPaymentSteps` greys every undone step with the note "Payment
refunded" / "Refund recorded" / "Refund in progress", owner **System**, the same words as its
`action`, the payout schedule's "On hold" wording stripped — so Next action reads "Nothing
outstanding".

**Tested (v: 2026-09-29), all PASSED:** R1 the blocked reasons (a disputed payment shows the dispute
reason first); R2 a settled ACH refund `pending` → `refunded` by `refund.updated`, `charge.refunded`
correctly ignored; R3 a card refund of the fee only, the $6.28 card fee kept; R4 an in-flight ACH
cancelled by PaymentIntent cancel, no failure email or bell, `payment_status` still `processing`
underneath while the pill reads Refunded and the sweep skips it; R5 a Cost Segregation provider
record refund recorded, the COI share never paid.

## Partial refunds (IAG, 2026-12-14; backend v149, migration 120)

Part of what the client paid goes back; the payment carries on as a smaller one. **Jake's rules** (2026-12-14): the split
shrinks IN PROPORTION; only while nothing has gone out; one per payment; refused on a share set by hand and on a request
that also bills an Implementation Fee (an add-on); any admin; reason required; the client emailed.

- **Action:** `partial_refund_payment` (`actions/payments/partial-refund.ts`), body `payment_id`, `amount` (> 0, less than
  what was paid), `reason`. The rule is `partialRefundCheck` (`utils/partial-refund.ts`), which the detail answers as
  `payment.partial_refund` (`blocked`, `warnings`, `kind`, `max`, `resume`); it reads the full refund's `refundCheck` first.
- **The figures** (`scaledSplit`, scaled from the split STAMPED at clearing, never today's rules): the pool is the fee less
  the refund — LEOS / LEOS V2 less the fixed admin fee and letter, ERT's processing fee its percent of what is left; NBDT's
  attorney fee shrinks with the fee; the Implementation Fee and provider rows: the pool less the refund. The COI's (or
  mothership's) share and ERT's own cut shrink in the proportion the pool did; the NPP is the rest; every team share is
  recalculated at its `rate_pct`, a staff COI's at the new COI share. A refund that would leave no pool is refused.
- **Order:** ONE conditional update claims it (`partial_refund_status` "processing", per-attempt key, #22) AND writes the
  split down, on the full refund's money conditions plus the figures read; then the team shares (re-read first); then the
  money — Stripe `/v1/refunds` with `metadata[pipeline]` `CLIENT_PARTIAL_REFUND`, or recorded for a check, wire or provider
  row. Stripe REFUSES: split and shares put back, status `failed`, bell. NO answer: the claim stays; after five minutes the
  same press resumes with the stored key and amount.
- **Columns** (migration 120): `partial_refund_status` (`processing` | `pending` | `refunded` | `recorded` | `failed`),
  `_kind`, `_amount`, `_reason`, `_by`, `_requested_at`, `_completed_at`, `_id`, `_idempotency_key`, `_failure_reason`,
  `_email_sent_at`, `_before` (the split as it was). NOT `refund_status`, which stops every payout: the payouts carry on at
  the new figures on their pay date.
- **A full refund afterwards** returns what is left (`refundCheck` amount = paid less the partial) and waits while a partial
  one is processing or pending; its claim refuses one in flight.
- **Stripe events:** `refund.updated` / `refund.failed` with the partial pipeline settle or fail it (a failure holds every
  payout, `holdForFailedRefund`, and rings `refund_failed`); `charge.refunded` whose refunded total equals the partial is
  the portal's own and is NOT a dashboard refund.
- **Email:** the refund template, its `[REFUND_DETAIL]` in three partial wordings (card, bank, recorded), latch
  `partial_refund_email_sent_at`, retried by sweep leg K.
- **Screens:** the Refund form's Full / Partial choice (`RefundCard.jsx`), the pill **Partly refunded** (`statusOfPayment`,
  `moneyBackStage`), the Progress line "Partly refunded to client: $X" (`partialRefundStep`, no `amount`, so Total is unchanged).
- **Tested** 2026-12-14 (sandbox, Jake): $200 recorded on a $1,000 wire (pool $800, COI $320, NPP $480, team $74.40), the rest
  $800 refunded in full; $100 through Stripe on a $500 card (pool $400, COI $160, NPP $240), its email, no dashboard bell.
  **Untested:** a Stripe refusal (split put back), a resume after no answer, a `refund.failed` on a partial, a pending ACH
  partial, LEOS / NBDT / provider / check partials on screen, the add-on and set-by-hand refusals on screen, anything LIVE.

## Deleting a sandbox test (Jake, 2026-10-13, v97)

Testers clean up without a developer. At the very bottom of every SANDBOX payment's detail sits a
**Delete sandbox test** card (`SandboxDeleteCard.jsx`): any admin, two steps ("Delete sandbox test" →
red "Confirm delete"), never retried, and the screen goes back when it is done (a receipt's detail that
loads "Receipt not found" sends itself back to Tax Strategies). `delete_sandbox_test`
(`actions/payments/delete-sandbox-test.ts`) refuses a live payment (400) and, on a provider row, takes
the WHOLE receipt — refused if any line on it is live. It removes the rows' vault PDFs FIRST (a refused
storage delete leaves every row for a retry), then the bells (their FK is SET NULL), then the payments
(team shares, payout events and recipients cascade), then the receipt, then any sandbox payout statement
left with nothing on it (chat 24, v101). The test COI and client, the
`document_numbers` rows (unlinked, so the number run never restarts) and anything at Stripe or in Gmail
stay. Tested: a Film Deduction receipt and an unpaid Implementation Fee request, both left nothing behind.

## Editing an unpaid request (IAG, Brittany 2026-10-22; chat 24)

A request sent with a wrong amount, or before updated information arrived, is CORRECTED, not re-raised.
Under Progress on a client-funded payment that is unpaid (`payment_status` null, or `failed`: its link is
open again) and has no refund sits the **Edit payment request** card (`EditRequestCard.jsx`): any admin,
the request form's own fields pre-filled — the fee (on the Implementation Fee its lines, `FeeLinesField`;
a changed line counts as a changed fee and re-sends the request); on LEOS the offset, "Legal opinion letter required"
and the legal firm (a LEOS letter with no firm reopens as "Paid outside the portal", chat 25); on NBDT the legal firm; the fee discount. There is NO email box (Jake, 2026-10-26): the
client is re-sent the request exactly when the FEE or the DISCOUNT changed — the two edited things the
email states (`[TOTAL_FEE]`, `[DISCOUNT_NOTE]`) — and never for the offset, the letter or the legal firm,
which the client never sees. The strategy and the client are NOT editable (a wrong strategy is a new request); a misspelled
name is fixed on the client's profile, which the email, `/pay`, Stripe and the documents all read live.

Why it is safe: nothing is computed before clearing — `/pay` charges `total_fee` as it reads at the CLICK
and the waterfall is stamped when the money clears. The one thing holding the old amount is a Stripe
Checkout page the client already opened (24 h). `edit_payment_request` (`actions/payments/edit-payment-request.ts`):

1. validates exactly as `start_client_payment` does (pool guard, legal firm in the payment's mode — the one
   already on the row stays allowed if since deactivated — discount rules); **"Nothing changed." is a 400**;
2. `reconcilePayment` FIRST — booked is a 409, Stripe unreachable a 502, nothing written;
3. closes the customer's OPEN Checkout sessions (`/v1/checkout/sessions/{id}/expire`; each payment has its
   own customer) — a refusal is a 502, nothing written;
4. ONE conditional update, landing only while `payment_status` is null/`failed` and `refund_status` null (else 409);
5. closes any session opened between 3 and 4 (priced at the OLD amount) and reconciles again — a booking
   found NOW answers 200 with a `warning` to check the payment against Stripe (the window is under a second);
6. writes a signed note on the CLIENT's profile (`profile_notes`, kind `client`: "Payment request edited
   (LEOS): total fee $5,000.00 → $4,500.00; …", Jake 2026-10-26) — not fatal;
7. when the fee or discount changed, re-drafts the request through `draftPaymentRequestEmail` (the same
   email, its template's Draft/Send mode; `email_drafted` says whether it ran); a drafting failure keeps the save and answers `email_error` ("Use Resend
   payment email"). The token and link are unchanged — an old email's button now shows the new amount.

## Paid by check (IAG, Brittany 2026-10-27; chat 25)

A client may mail a paper check instead of using the pay link. The **Paid by check** card
(`ClientCheckCard.jsx`, under Edit payment request) records it on any client-paid request in the two
stages an ACH already runs, through `record_client_check` (`actions/payments/client-check.ts`; any
admin; the writes themselves live in `book-client-payment.ts`, the only writer of `payment_status`):

1. **Check received** (unpaid or failed; check number and date): Stripe is asked first whether the
   client paid online meanwhile (booked or unanswerable is a refusal), open Checkout pages are closed,
   then the row goes `payment_status` "processing", `payment_method_type` "check",
   `client_check_number` / `client_check_recorded_by` (migration 94), the old Stripe attempt cleared.
   Reminders stop, `/pay` says the payment is complete, the pill reads **Check clearing**, and the
   client gets `client_payment_confirmation_check` ("We have received your check #…"). A page opened
   in the gap is closed again and any online payment found is answered as a warning.
2. **Check cleared** (date): "succeeded" on that day, then the funds-cleared bell, the invoice and
   receipt ("Check #…" as the method) and the revenue share, exactly as a cleared ACH. The payout date
   runs from the cleared date. **The money is in IAG's bank, not the Stripe balance**: the COI, team
   and fee transfers draw on the balance, so IAG adds the funds in Stripe before the pay date (a
   transfer that fails waits for Retry, as on a provider receipt).
3. **Check returned** (instead of cleared; optional reason): `failPayment` with no PaymentIntent —
   "failed", the link open again, the `client_payment_failed_check` email.

A Stripe event never books or fails a check row: a success or a completed checkout on one raises the
**Client also paid online** bell instead (one of the two goes back). A cleared check's refund is
RECORD-ONLY (`refund_kind` "record_only", like a provider receipt); one still clearing is refused
("mark it returned instead"). Progress: "Client paid by check" with the number as its note, and the
invoice step reads "Mark the check cleared…" (owner Admin) while it clears; the stuck-items alarm
says the same after `alarm_processing` days.

## Paid by wire (IAG, Brittany 2026-11-03)

A client may wire the fee instead: on a portal request, or on an invoice IAG sent OUTSIDE the portal
(raise the payment first with **Invoiced outside the portal** checked; see below). The same card, now headed
**Paid by check or wire**, has **Wire received** next to Check received, through `record_client_wire`
(`actions/payments/client-check.ts`; any admin). ONE stage: a wire is final once it is in IAG's bank.

- **Wire received** (unpaid or failed; date, optional reference up to 80 characters): the same Stripe
  guards as a check (asked first whether the client paid online, open pages closed, checked again
  after; a page paid in the gap is a warning), then `bookWireReceived` books "succeeded" on that day
  with `payment_method_type` "wire", `client_wire_reference` / `client_wire_recorded_by` (migration
  100), the old Stripe attempt cleared and `confirmation_status` "Not Needed" (no confirmation email).
  Then the funds-cleared bell, the invoice and receipt ("Wire Transfer · Ref …" as the method) and the
  revenue share, exactly as a cleared ACH; the payout date runs from that day. A signed note goes on
  the client's profile. Nothing is written to Stripe (no invoice, no charge), so nothing new reaches
  QuickBooks through Stripe for the payment itself; the COI, team and fee transfers draw on the Stripe
  balance, which IAG tops up, as on a check.
- No returned stage. A Stripe event on a wired row raises **Client also paid online**, never a
  booking. A refund is RECORD-ONLY. Progress: "Client paid by wire" with the reference as its note;
  Details and the grid: "Wire · <reference>".

## Invoiced outside the portal (Jake, 2026-11-03)

A client IAG invoiced outside the portal must never be emailed by it about that payment, even once the
client templates are on Send. The request form's **Invoiced outside the portal** checkbox (client-paid
strategies only; the button becomes **Create payment**) sends `invoiced_outside: true` to
`start_client_payment`, which stores `client_payments.invoiced_outside` (migration 101) and stops after
the insert: no Stripe customer, no `checkout_token`, no request email. With no link there are no
reminders (legs E, E2), no unsent-request retry (leg D), no reconcile (leg R) and no overdue bell.

- Paid by a check or wire recorded on the payment. Every client email helper skips or refuses the row:
  request and reminder refuse; the check confirmation sets `confirmation_status` "Not Needed"; the
  failed (returned-check) and refund emails are skipped, and legs I and K never pick the row up;
  `resend_payment_email` refuses every kind; `edit_payment_request` needs no link and sends nothing.
- Once paid, `draftPaymentInvoiceReceipt` makes both PDFs, latches `invoice_email_sent` and files them
  to the client's vault, and drafts NO email. Progress: "Invoiced outside the portal" (done, at
  creation) and "Invoice and receipt filed, not emailed". The payment screen shows no pay link and no
  email buttons; Details shows "Invoiced: Outside the portal". Payouts run as on any payment.

## The Actions card (Jake, 2026-11-11)

Since 2026-11-11 the "cards" named in the sections around this one (Edit payment request, Paid by check or
wire, Void request, Refund, Delete sandbox test) and the email buttons that sat under Details are ONE
**Actions** card (`PaymentActions.jsx`), on every strategy, in labelled rows: **Request** (Edit, Void,
Refund, always in place and greyed with the reason on hover until usable; a provider record has Refund only),
**Paid by check or wire**, **Emails and links**, **Revenue share** (only when it did not finish) and
**Sandbox test**. A row with nothing to offer is not drawn; a form opens in the card in place of the rows. The files keep their names and now export the forms
(`EditRequestForm`, `ClientCheckForm`, `VoidRequestForm`, `RefundForm`, `SandboxDeleteForm`) and the status
lines (`CheckStatus`, `VoidStatus`, `RefundStatus`); which buttons show is decided in `PaymentActions.jsx`. A
refund that cannot be made also says why in a line of words once money is in. Page order: Progress,
Actions, Payout (Team shares inside it, superadmins), Details, Notifications. Every button shares one look
(`shared/actionStyles.js`): white with a border; blue filled only for a form's Save / Record / Confirm; red
filled only for void, refund and delete.

## Voiding an unpaid request (Beth, 2026-11-05)

A portal request is not a Stripe invoice: Stripe holds only the client's customer, and a Checkout page
once the client presses Pay, so an unpaid request never appears in Stripe and is voided HERE. The
**Void request** card (`VoidRequestCard.jsx`) on an unpaid or failed client request calls
`void_payment_request` (`actions/payments/void-request.ts`; any admin; a reason is required):

- The same Stripe guards as a check or wire (`beforeOffStripe` / `afterOffStripe` in
  `client-check.ts`): asked first whether the client paid online (refused if so), open pages closed,
  `voided_at` / `voided_by` / `void_reason` claimed (migration 102), closed and checked again.
- The pay link answers `state: "void"` ("Payment request cancelled"); sweep legs R, D, E, E2, I and J
  and the stuck-items reads skip the row; edit, check, wire and resend refuse it; the not-paying bells
  are cleared; Progress greys every step not done ("Request voided") and ends with a "Request voided:
  <reason>" line; the pill and the overview stage read **Void**. A signed note goes on the profile.
- Optional: "Email the client that the request is cancelled" drafts (or, on Send, sends)
  `client_payment_void` (`void-email.ts`, latched on `void_email_sent_at`; migration 103, its Cc matched to the request's — Advisor, IS, Liaison (migration 111), COI, issupport@ — by 104), never to a
  client invoiced outside the portal; **Send void email** (resend kind `void`) retries it.
- A Stripe payment that still lands on a voided request is never booked: it rings **Client paid a
  cancelled request** once, for a person to refund in Stripe. Money already in flight is not voided;
  that is the Refund button. A void cannot be undone: raise a new request.

The payment's Details also carry **Stripe customer: Open in Stripe**, a link to the client's
customer in the Stripe dashboard (`/test/` on a sandbox payment).

## Moving a client to another COI (IAG, Brittany 2026-12-22; migration 130)

A client set up under the wrong COI, or whose COI is no longer one, moves to another COI with every
payment. Before this each move was a data fix (migration 119, Craig Coombs; Jake then chose a one-off
over a tool, reversed 2026-12-22 so Brittany can do it herself).

- **Where:** the client's **Profile ▾ → Move to another COI** (`MoveClientCard.jsx`, SUPERADMIN only:
  the option is hidden from anyone else and `move_client_coi` is `superadminOnly`). Pick the COI (active,
  same sandbox / live as this one), read the preview, choose a merge if offered, give a reason, confirm.
  The screen then opens the client under its new COI.
- **Action:** `move_client_coi` (`actions/clients/move-coi.ts`). Body `client_id`, `to_coi`, `reason`
  (≤ 500), optional `merge_into`, `preview: true` to write nothing. The preview answers the same shape the
  move works from: each payment's `kind`, `block`, and `before` / `after` (COI share and %, Net Profit
  Pool, the team's total, how the COI's share is paid), `merge_candidates` (the new COI's clients with
  the same last name, same first name first) and `liaison_cleared`.
- **Each payment:** a CLEARED one is **re-split as if it had cleared under the new COI** — the same
  `computeWaterfall` / `computeProviderWaterfall`, off the new COI's level, mothership and firm (the
  ERT split), today's strategy rules — and `rev_paid` set the way clearing sets it (Not Due, Via ERT,
  Kept by IAG, Paid Outside, Via Team at once; null for a Stripe, check or mothership share, paid on its
  pay date, which does not change). The team's shares are recalculated off the new Net Profit Pool at
  today's rates and leads, the COI manager's following the NEW COI's manager (none on IAG's own COI, so
  that share is voided "reassigned"); a staff COI's share is added or removed the same way. A person
  keeping the same share keeps its Stripe state. A payout hold placed for the OLD COI follows the new
  one's (released, or Hold all's). An UNPAID request just follows the client and pays the new COI when
  it clears; a VOID or REFUNDED one moves as it stands.
- **Refused, whole move** (preview shows why, the move answers 409): a live payment to a sandbox COI or
  back; a partial refund; a payment clearing right now or whose team shares are still being written;
  the COI's share paid, being paid, on a statement, recorded as a check or ACH, the COI emailed, checked
  off as paid outside or ERT's share checked off, set by hand (Edit a share), or part of it withheld
  (Overpayment Reconciliation); any team share paid, being paid, on a payroll report or set by hand;
  a strategy not offered to the new COI's mothership (`client_motherships`); a hard cost that would
  change and is already paid.
- **Merge** (`merge_into`, Jake 2026-12-22: the Arafas were already set up under IAG): the payments,
  their `document_numbers`, bells and the client's notes move onto that client, its Stripe customers
  are kept (the old ones fill a gap), and the old client is DELETED — its number stays in
  `client_numbers`, never issued again. The vault PDFs are COPIED to the merged client's folder and the
  payment's paths re-pointed (Storage is not in the transaction; a failed copy is listed on screen and
  logged, the originals stay in the old folder like any deleted client's). Without a merge the client
  keeps its record and takes the next number under the new COI; a liaison who does not work with the
  new COI comes off.
- **Invoices and receipts already issued keep the number printed on them** (as migration 119).
- **One transaction:** `public.move_client_coi(jsonb)` (migration 130, INVOKER, `search_path` pinned,
  service role only) re-reads the client, every payment and every team share under a row lock and
  raises if anything differs from what the plan was worked out from (another payment raised, a share
  paid, a hold placed) — the screen says to reload. It writes the payments, the shares, the client, a
  `coi_moved` line on each payment's payout history (`lib/payoutText.js`: "Client moved from … to …",
  the COI's share before and after; team figures left off) and three notes: the client and both COIs.
- **Untested:** see the hub's OWED.

## Where the pieces live

| Piece | File |
| --- | --- |
| Payments tab + grid rows | `iag-portal/src/components/CoiClients.jsx` (`ClientPayments`), `PaymentsGrid.jsx` (`PaymentRow`) |
| Payment detail + status pill | `iag-portal/src/components/PaymentDetail.jsx` (also exports `StatusPill`, `methodText`) |
| Shared `Field` / `BackLink` / `TrackHero` | `iag-portal/src/components/shared/TrackKit.jsx` |
| Recipient chips + "Add team member…" select, "No login" tag (shared with the receipt form and the Notifications card) | `iag-portal/src/components/shared/NotificationPickers.jsx` (`RecipientChip`, `AddRecipientSelect`) |
| Request form (client picker + fixed strategy, Legal firm select) | `iag-portal/src/components/ClientPaymentForm.jsx` |
| Legal firm select ("Paid outside the portal" first on LEOS) | `iag-portal/src/components/shared/LegalFirmField.jsx` |
| Void an unpaid request (and its optional email) | `iag-portal/src/components/VoidRequestCard.jsx` → `void_payment_request` (`actions/payments/void-request.ts`), `void-email.ts`, resend kind `void`; migrations 102–103 |
| One Stripe customer per client | `iag-admin-api/utils/stripe-customer.ts` (`ensureClientCustomer`), called by `start-client-payment.ts`; migration 102 |
| Invoiced outside the portal (no client email, ever) | `iag-portal/src/components/ClientPaymentForm.jsx` (the checkbox) → `start_client_payment`; the guards in `request-email.ts`, `reminder-email.ts`, `confirmation-email.ts`, `payment-failed-email.ts`, `refund-email.ts`, `invoice-receipt.ts`, `resend-payment-email.ts`, `edit-payment-request.ts`, `sweep.ts` legs I and K; migration 101 `supabase/migrations/20261103140000_invoiced_outside.sql` |
| Paid by wire (one stage) | `iag-portal/src/components/ClientCheckCard.jsx` → `record_client_wire` (`actions/payments/client-check.ts`, guards `beforeOffStripe` / `afterOffStripe`), the write `bookWireReceived` in `book-client-payment.ts`; migration 100 `supabase/migrations/20261103120000_client_wire_payments.sql` |
| Paid by check (received → cleared / returned) | `iag-portal/src/components/ClientCheckCard.jsx` → `record_client_check` (`actions/payments/client-check.ts`), the writes `bookCheckReceived` / `bookCheckCleared` / `bookCheckReturned` in `book-client-payment.ts`; migration 94 `supabase/migrations/20261027160000_client_check_payments.sql` |
| Dollar fields with commas (display only) | `iag-portal/src/components/shared/MoneyInput.jsx` (`BareMoneyInput`, `MoneyInput`) |
| Edit an unpaid request (fee, offset, letter, legal firm, discount; re-send) | `iag-portal/src/components/EditRequestCard.jsx` → `edit_payment_request` (`actions/payments/edit-payment-request.ts`) |
| The fee discount fields (record only) and their read-outs | `iag-portal/src/components/shared/DiscountFields.jsx` (used by the two forms, `PaymentDetail`, `ProviderReceiptDetail`, `PaymentsGrid`) |
| Where every payment now starts | `iag-portal/src/components/TaxStrategiesPanel.jsx` |
| The four previews (display only) | `iag-portal/src/lib/revenuePreview.js` (`computePreview`, `computeClientFeePoolPreview`, `computeFeePctWaterfallPreview`, `computeProviderPreview`) |
| Public pay page (one `OptionCard` per method; card grossed up; the retry line and "Payment already submitted") | `iag-portal/src/pages/PayPage.jsx` (`OptionCard`) |
| Payments under each client-funded strategy's card | `iag-portal/src/components/TaxStrategiesPanel.jsx` (`StrategyPayments`) |
| Route + emitted static page | `iag-portal/src/App.jsx`, `iag-portal/scripts/emit-route-pages.mjs` |
| Row + customer + token + draft | `iag-admin-api/actions/payments/start-client-payment.ts` |
| Request-email helper (shared) | `iag-admin-api/actions/payments/request-email.ts` (also exports `paymentLinkButton`) |
| Payment-reminder helper (latched, sweep only) | `iag-admin-api/actions/payments/reminder-email.ts` |
| Payment history (composes `pay_url`) | `iag-admin-api/actions/payments/load-client-payments.ts` |
| One payment + its `steps` | `iag-admin-api/actions/payments/load-client-payment.ts` |
| Step builder (the ONE step machine; `label` + `action`) | `iag-admin-api/utils/payment-steps.ts` |
| First outstanding step → `next_action` / `next_owner` | `iag-admin-api/actions/overview/shared.ts` (`summarizePayment`) |
| One-click return from a deep origin | `iag-portal/src/components/CoiSearch.jsx` (`DEEP_RETURN_TOS`, `originBack`), `CoiClients.jsx`, `PaymentDetail.jsx` (`backLabel`) |
| Row filters and the admin-action toggle | `iag-portal/src/components/ListFilterKit.jsx` (`ListFilterToggle`) |
| Manual step toggle (refuses a fee with a payee, and any refunded row) | `iag-admin-api/actions/payments/update-payment-step.ts` |
| Hard-cost transfers, their retry | `iag-admin-api/actions/payments/hard-costs.ts`, `retry-hard-cost.ts` (`flows/hard-cost-payees.md`) |
| Discount parsing + the `[DISCOUNT_NOTE]` sentence | `iag-admin-api/utils/discount-note.ts` (`parseFeeDiscount`, `discountNote`) |
| Notification recipients (a set of team members) | `iag-admin-api/actions/payments/update-payment-recipient.ts`; parse, check, resolve in `iag-admin-api/utils/payment-recipients.ts` (`parseRecipientIds`, `checkTeamIds`, `paymentRecipientEmails`) |
| Admin directory (email + name; the payout history's actor names) | `iag-admin-api/actions/admins/directory.ts` (`loadAdminDirectory` + `load_admin_directory`) |
| Webhook envelope → booking call | `iag-admin-api/router/webhooks.ts` |
| Booking (the ONLY `payment_status` writer; `failPayment`, `clearBankVerification`, `reconcilePayment`) | `iag-admin-api/actions/payments/book-client-payment.ts` |
| Disputes, dashboard refunds, reversed transfers, and the portal's own refunds settling or failing (the second webhook handler) | `iag-admin-api/actions/payments/stripe-exceptions.ts` (`EXCEPTION_EVENT_TYPES`, `handleStripeException`, `recordDispute`) |
| The refund rule (the ONE check), the stale resume, the failed-refund hold | `iag-admin-api/utils/refund.ts` (`refundCheck`, `REFUND_ACTIVE`, `refundActive`, `refundStale`, `holdForFailedRefund`) |
| The refund action: claim, cancel / refund / record, outcome, bell, email | `iag-admin-api/actions/payments/refund.ts` (`refund_payment`) |
| The refund email (four `[REFUND_DETAIL]` variants, latched) | `iag-admin-api/actions/payments/refund-email.ts` (`draftRefundEmail`) |
| A refund as a hold nobody can release; nothing pending | `iag-admin-api/utils/payout-schedule.ts` (`payoutGate`, `pendingTransfers`) |
| Refunded steps greyed, owner System | `iag-admin-api/utils/payment-steps.ts` (`buildPaymentSteps` over `buildStepsUnrefunded`) |
| Money back in the pill's words (overviews) | `iag-admin-api/actions/overview/shared.ts` (`moneyBackStage`) |
| The Refund form | `iag-portal/src/components/RefundCard.jsx` (its button in the Actions card, `PaymentActions.jsx`) |
| Dispute / dashboard-refund state on the payment (61) | `supabase/migrations/20260929130000_payment_dispute_refund_state.sql` |
| The `refund_*` columns, `payout_events` `refunded`, the two rules, `client_payment_refund` (62) | `supabase/migrations/20260929140000_refunds.sql` |
| "Your payment did not go through" email (latched per failure) | `iag-admin-api/actions/payments/payment-failed-email.ts` |
| Manual-bank-entry warning + `[BANK_SIGNIN_TIP]` (VFO verbatim) | `iag-admin-api/utils/ach-bank-note.ts` (`ACH_BANK_SIGN_IN_NOTE`, `bankSignInTip`) |
| The one pay-link refusal both public handlers give | `iag-admin-api/actions/payments/load-pay-link.ts` (`payLinkState`) |
| Confirmation-email helper (latched; the verify-bank twin) | `iag-admin-api/actions/payments/confirmation-email.ts` |
| Resend any of the three emails | `iag-admin-api/actions/payments/resend-payment-email.ts` |
| Invoice + receipt chain (latched); files into the vault after the draft; `refileDocumentsToVault` for leg V | `iag-admin-api/actions/payments/invoice-receipt.ts` |
| The client vault: bucket, fixed path, `fileDocumentsToVault`; the two view actions; the tab (`flows/client-vault.md`) | `iag-admin-api/utils/client-vault.ts`, `iag-admin-api/actions/vault/client-vault.ts`, `iag-portal/src/components/ClientVault.jsx`; migration 63 `supabase/migrations/20260929150000_client_vault.sql` |
| Revenue share: stamp, transfer, email | `iag-admin-api/actions/payments/revenue-share.ts` (owns `rev_paid` and `rev_idempotency_key`) |
| The waterfall arithmetic (pure) | `iag-admin-api/utils/revenue-waterfall.ts` — `computeWaterfall` (with its `client_fee_pool` and `fee_pct_waterfall` branches and `isExcludedMothership`) plus `expectedRevenue`, `implementationFee`, `computeProviderWaterfall` |
| The nine models and the two funding sources | `iag-admin-api/utils/strategy-models.ts` |
| Strategy rules: read, and validate per model (`excluded_motherships` checked against `motherships` by one helper, `validateExcludedMotherships`) | `iag-admin-api/actions/strategies/load.ts`, `save.ts` (the ONLY writer of `model` and `rules`) |
| Strategy rules editor, one form per model | `iag-portal/src/components/TaxStrategiesPanel.jsx` |
| Overview grids (Basis / Amount, provider rows) | `iag-admin-api/actions/overview/shared.ts`, `clients.ts`, `all-payments.ts`; `iag-portal/src/components/ClientOverviewPanel.jsx` |
| Provider lump sum → client rows born received (the ONLY `revenue_received*` writer) | `iag-admin-api/actions/receipts/create.ts` (`flows/provider-receipts.md`) |
| Those receipts back: the list and one receipt | `iag-admin-api/actions/receipts/load.ts` |
| Per-model provider inputs (pure, shared) | `iag-admin-api/utils/provider-record-inputs.ts` |
| The receipt form and the receipt screen | `iag-portal/src/components/ProviderReceiptForm.jsx`, `ProviderReceiptDetail.jsx` |
| Finish an unfinished revenue share | `iag-admin-api/actions/payments/retry-revenue-share.ts` |
| Number allocation (insert = claim) | `iag-admin-api/utils/doc-numbers.ts` |
| The two documents, as HTML | `iag-admin-api/utils/payment-documents-html.ts` |
| HTML → PDF (only reader of the key) | `iag-admin-api/utils/html2pdf.ts` |
| Gmail draft + MIME attachments | `iag-admin-api/utils/gmail-draft.ts` |
| Public quote handler | `iag-admin-api/actions/payments/load-pay-link.ts` |
| Public checkout handler | `iag-admin-api/actions/payments/pay-link-checkout.ts` |
| Recipient role tokens | `iag-admin-api/utils/email-recipients.ts` |
| What the fee is called, everywhere the client reads it | `iag-admin-api/utils/fee-label.ts` (`clientFeeLabel`) |
| Several strategies on one Implementation Fee: parse, store, compare, describe | `iag-admin-api/utils/fee-lines.ts` (`parseFeeLines`, `storedFeeLines`, `sameFeeLines`, `feeLinesText`); the control `iag-portal/src/components/shared/FeeLinesField.jsx`; migration 92 `supabase/migrations/20261027120000_payment_fee_lines.sql` |
| Which methods a payment may use (ACH on / off, card, wire) | `iag-admin-api/utils/payment-options.ts` (`payMethodsFor`), `actions/payment-options/options.ts`; the screen `iag-portal/src/components/PaymentMethodsPanel.jsx`; migration 113 `supabase/migrations/20261123140000_payment_options.sql` |
| The `[PAYMENT_METHODS_NOTE]` sentence, from those methods | `iag-admin-api/utils/payment-methods-note.ts` (`paymentMethodsNote`) |
| Stripe key + `stripeFetch` (mode REQUIRED) | `iag-admin-api/utils/stripe.ts` |
| The mode rule (the COI's toggle, then by row) | `iag-admin-api/utils/stripe-mode.ts` (`modeForCoi`, `modeForPaymentRow`) |
| Pipeline table (all columns) | `supabase/migrations/20260828123000_client_payments.sql` |
| Issued-number registry | `supabase/migrations/20260902150000_document_numbers.sql` |
| Assignments: column + join table + backfill | `supabase/migrations/20260904120000_payment_notification_assignments.sql`; re-keyed to `team_member_id`, `TAX_PLANNER` removed from every rule: `20261007140000_recipients_team_members.sql` (74) |
| Strategy models: `model`, `rules`, `affiliated_via_ert`, the three seeded rows | `supabase/migrations/20260909120000_strategy_models.sql` (activated by `20260910100000_activate_provider_strategies.sql`) |
| Provider-funded columns (`funded_by`, `strategy_inputs`, `revenue_*`) | `supabase/migrations/20260909130000_provider_funded_records.sql` |
| `provider_receipts` + `client_payments.receipt_id` (ON DELETE RESTRICT) | `supabase/migrations/20260910120000_provider_receipts.sql` |
| The per-attempt transfer key | `supabase/migrations/20260909150000_rev_idempotency_key.sql` |
| Two more models in the CHECK, `client_payments.strategy_model` (backfilled) + `card_processing_fee`, `COSTSEG` and `IMPL_FEE` seeded active | `supabase/migrations/20260915100000_cost_seg_and_implementation_fee.sql` |
| `NBDT` seeded ACTIVE, `fee_pct_waterfall` added to the model CHECK (seven) | `supabase/migrations/20260917100000_nbdt_strategy.sql` |
| `members.sandbox` | `supabase/migrations/20260922130000_coi_sandbox_toggle.sql` |
| `discount_amount` / `discount_reason` + `[DISCOUNT_NOTE]` in five templates | `supabase/migrations/20260922150000_fee_discount.sql` |
| `payees`, the payee and hard-cost columns, the two hard-cost rules | `supabase/migrations/20260922160000_payees_and_hard_costs.sql` |
| `[PAYMENT_METHODS_NOTE]` in the request and reminder templates | `supabase/migrations/20260915110000_payment_email_methods_note.sql` |
| The failure columns, the sweep's bookkeeping columns, `payment_intent_id` UNIQUE, `sweep_runs`, the 14 new rules (migration 58) | `supabase/migrations/20260929100000_payment_failure_paths.sql` |
| `client_payment_confirmation_verify`, `client_payment_failed`, `[BANK_SIGNIN_TIP]` in the request and reminder (59) | `supabase/migrations/20260929110000_payment_failure_emails.sql` |
| One text size in six plain templates (60) | `supabase/migrations/20260929120000_email_font_sizes.sql` |
| Confirmation and invoice-receipt templates in VFO's voice | `supabase/migrations/20260915120000_client_email_wording.sql` |
| Seeded template rows | `supabase/migrations/20260902130000_client_payment_request.sql`, `20260902140000_client_payment_confirmation.sql`, `20260902151000_client_payment_invoice_receipt.sql`, `20260903120000_coi_revenue_share_email.sql`, `20260903130000_coi_revenue_share_email_layout.sql`, `20260909160000_coi_revenue_share_email_neutral.sql` |

## Traps

- **The two public handlers MUST agree on what a token means.** `load_pay_link` quotes the amount
  and `pay_link_checkout` charges it, from the same row by the same lookup, with identical `invalid`
  and `paid` answers. Letting them drift shows the client one figure and bills another.
- **NEVER hand-write `payment_status`.** It does two irreversible things at once. Both public
  handlers refuse a row whose `payment_status` is non-null — EXCEPT `failed` — with `state: "paid"`
  (`payLinkState`), so the pay link is retired. The ONE way a link re-opens is the booking itself
  writing `failed` for an attempt Stripe reports dead; there is no admin re-open, and a request that
  must be charged afresh any other way is a new payment. And the webhook's claims are conditional on
  that column, so a booking that arrives afterwards finds nothing to claim and SKIPS the row: Stripe
  takes the money and the portal never records the PaymentIntent, the method or the digits. A manual
  fix or a reconciliation script that touches this column is doing both — `reconcilePayment` exists
  precisely so that nothing else ever has to: it books through the webhook's own functions.
- **`bookClientPayment` must stay the ONLY writer of `payment_status`.** Every idempotence guarantee
  in this flow is one function claiming one column; a second writer anywhere — a repair handler, an
  admin "mark as paid" button, a future sweep — removes the guarantee rather than adding a feature.
  If a payment ever has to be corrected by hand, that is a decision to make with the reasoning
  written down, not a column to poke.
- **A step's `label` and its `action` are two phrases, and BOTH must be edited together.** Neither is
  derived from the other: the progress list renders the label beside a tick, the overview renders the
  action under "Next action". Change one and the other quietly starts describing a different step —
  and the failure is silent, because each screen reads only its own field. Every step the machine
  builds carries an action; `summarizePayment`'s fallback to `label` is belt and braces for one added
  without, not a licence to omit it.
- **The four `*_done` flags are acknowledgements, never gates on a PAYOUT.** (Since chat 15 a `legal_fee_done` /
  `admin_fee_done` on a row with a payee is written by the successful TRANSFER instead — still read by
  nothing that moves money.) They record that a cost was settled OUTSIDE the portal — the three hard costs, and on Path A the COI's share handed to ERT
  (`ert_share_done`, which the whitelist in `update_payment_step` reaches through the same
  `${step}_done` / `${step}_done_at` shape as the other three). Nothing that PAYS reads them, and
  nothing should start: the revenue share works
  from the calculated waterfall alone, so wiring a payout to a checkbox would let a click move money.
  **The one reader since chat 17 is the refund**: a tick means money was marked paid by hand, so
  `refundCheck` and the refund claim's SQL refuse a refund while any of the four is true, and
  `update_payment_step` refuses a tick on a refunded row — a tick BLOCKS money going back, it never
  sends money out.
  The ticks are not inputs to the waterfall, before or after it is stamped. `ert_share_done` is the
  one that also carries a DATE the screen leans on — a `"Via ERT"` payment has no `rev_completed_at`,
  so `ert_share_done_at` is what finishes it — but it still moves nothing.
- **NEVER recompute a waterfall that is already stamped.** The ten columns are written once, in one
  conditional update, and every later run reads them back. `coi_level_at_payment`, `coi_share_pct`
  and `coi_paid_via_ert` exist BECAUSE a COI's level moves, a COI can change mothership and a
  strategy's rules are editable in the
  portal, so a "helpful" recalculation on a retry pays a share this payment was never assessed for,
  quietly, against numbers no longer on the row. If the numbers on a booked payment are wrong, that
  is a decision to make with the reasoning written down, not a function to re-run.
- **`rev_paid`'s values are owned by `revenue-share.ts`.** EIGHT strings, listed in that file:
  `succeeded`, `processing`, `Not Due`, `Awaiting Payout Account`, `Failed`, `Via ERT`, `Check Due`,
  `Via Team` (v75). The step
  machine, the payments list, the detail screen, the sweep's leg-A predicate and
  `retry_revenue_share` all branch on those exact strings, so a
  ninth state invented anywhere else is a payment that shows as neither done nor retryable. And the
  two non-terminal states must STAY non-terminal — collapsing a held share into "Not Due" is how VFO
  lost shares that were owed, never paid, never alerted and never retried. `Via ERT` is terminal for
  the transfer pipeline but NOT for the payment: its outstanding item is the `ert_share` tick, which
  is why nothing may treat the state alone as money having reached the COI (the COI Overview's
  earnings total counts a Path A share only once the tick is on).
- **The transfer's CLAIM and its Idempotency-Key are both required; neither replaces the other.**
  The claim stops two concurrent deliveries from both reaching Stripe. The key stops a transfer that
  committed but whose response was lost from being created twice on the retry — the claim cannot help
  there, because from this side that call never finished. The key must stay deterministic **for one
  ATTEMPT** and must be the STORED one on a mid-flight resume: a key generated fresh inside the
  transfer call, after the claim, guarantees nothing at all, and a key held fixed per PAYMENT makes a
  refusal permanent for 24 hours (GOTCHA #22). The scope is the whole rule — one attempt, written by
  the claim, read back only from `"processing"`.
- **NEVER un-receive a provider record's revenue.** The `revenue_received` stamp — written by
  `actions/receipts/create.ts` when the row is inserted, and by nothing else — is the amount the COI's
  share is computed from and transferred against. A hand-edit of it, or a "correction" screen, leaves a
  transfer sized by a figure that is no longer on the row, and re-opening the record cannot un-send the
  money. It is the exact shape of the `payment_status` trap above, for the same reason. There is no
  clearing step in the provider progress list for a tick handler to reach, and none should be added;
  the rest of this trap lives in `flows/provider-receipts.md`.
- **`refund_status` is written ONLY by `refund.ts` and the refund branch of `stripe-exceptions.ts`.**
  Every payout path, the steps, the pills, the booking's clearing and failure branches, reconcile
  and five sweep legs read it; a third writer — a "fix the refund" script, an admin "undo" — is a
  payout path the claims no longer fence.
- **NEVER un-refund a payment.** No path moves `refund_status` from `refunded` / `recorded` /
  `pending` back to null, and none may be added: the money has gone (or is going) back to the
  client, and clearing the column lets the gate pay the COI and the payees out of it on the next
  run. Only Stripe's own `failed` answer moves a refund off `refunded`, and that holds the payouts.
- **A refund NEVER touches `payment_status` (or `rev_paid`, or the stamped waterfall).** An in-flight
  ACH cancelled by its refund stays `processing` underneath on purpose — `book-client-payment.ts`
  stays the only writer, and every reader that must know asks `refundActive` instead. Writing
  `failed` there would re-open the pay link and email the client "your payment did not go through"
  about money they asked to have back.
- **The refund claim and every transfer claim must each keep BOTH sides' conditions** (GOTCHA #37).
  The refund claim repeats the money columns `refundCheck` read; every transfer claim, the check
  record and the manual tick repeat `refund_status` null or `failed`. Drop either half and a refund
  and a payout pressed in the same second can both win — the client refunded and the COI paid. A
  NEW manual tick or payout path must add the refund guard in its own SQL, not rely on the gate.
- **Both public handlers must keep answering 200 with a `state`**, exactly like `/set-password` and
  `/payout-setup`. A 404 or 400 on a bad token turns the endpoint into an oracle for guessing them.
  Only a *missing* token is a 400 — that is a malformed request, not a wrong guess. The two
  non-200s `pay_link_checkout` does answer are about a VALID token's upstream: 502 when the
  reconcile or the session mint cannot reach Stripe, 500 when Stripe is unconfigured. Both refuse
  through the ONE `payLinkState`, so they cannot disagree about which statuses are payable (null
  and `failed`) — never re-grow a second copy of that test in either file.
- **The old failed PaymentIntent must NEVER re-book.** A `failed` row is bookable only by a
  PaymentIntent that is non-null AND different from `payment_intent_id`, and the claim names the
  failed intent it replaces. Stripe redelivers for days, and a redelivered `checkout.session.completed`
  for the attempt that died carries a completed session over money that never arrived; letting it
  claim would book `processing` on a dead intent and chase a confirmation for nothing. The same
  rule on `payment_intent.succeeded`: a `processing` row is in flight on ONE intent, and a success
  for any other is skipped.
- **A session with no PaymentIntent never re-books a failed row.** `retryOfFailed` requires a
  PaymentIntent id; a null one "differs" from the failed intent only by accident of comparison, and
  proves nothing about a new attempt (found in review, fixed before deploy).
- **NEVER re-pin `verification_method`** (GOTCHA #33). Manual bank entry is deliberate — VFO's
  approach, Jake 2026-09-29, VFO #298 — and the warnings (the Stripe page's fine print, the emails'
  `[BANK_SIGNIN_TIP]`) are what steer clients to signing in. Pinning `instant` "to avoid
  micro-deposit delays" locks out every client whose bank has no Financial Connections sign-in.
- **`bank_verification_pending_at` is a side column, not a status.** The row stays `processing`
  so every guard that enumerates statuses stays right; the readers are the confirmation (which
  template), `payLinkState` (the verification wording), the steps, the pills and leg J. Promoting it
  to a `payment_status` value would silently break every `.eq("payment_status", "processing")` in
  the booking and the sweep.
- **`checkout_token` must never reach the browser.** Both readers spend it composing `pay_url` and
  drop the field — `load_client_payment` does it in the LOADER, before the payload is built, so a
  future caller cannot forget. Adding it to a response "for convenience" leaks the credential into
  every admin screen, log and screenshot.
- **The emailed link points at production**, so `/pay` must stay in `ROUTES` in
  `scripts/emit-route-pages.mjs` or GitHub Pages serves a real 404 to a client arriving from an
  email with money in hand.
- **`sandbox` is stamped once, at request time, and never revised.** It is the AUTHORITY for this
  payment's mode from then on — `pay_link_checkout`, the webhook booking, the revenue share and the
  hard-cost transfers all read it back off the row rather than asking the COI again. Flipping the
  COI's Sandbox toggle afterwards changes FUTURE payments only (GOTCHA #20) — and is refused once
  they have a Connect account; a live payment cannot be flipped onto a test key by an edit to a
  profile.
- **The `livemode` guard is per row, and it lives in `bookClientPayment`.** After the row is read and
  before any write: `event.livemode === !!row.sandbox` IS the mismatch (livemode true must pair with
  sandbox false). A mismatch logs both values, raises the `stripe_mode_mismatch` bell (superadmins
  by default) and answers Stripe 200 with `skipped: "mode_mismatch"`, writing nothing — a 4xx would
  make Stripe retry an event this portal will never accept, forever. `stripe-exceptions.ts` applies
  the same per-row guard to disputes and refunds. The `stripe_events` upsert still happens BEFORE the booking call:
  record first, act second.
- **"Start payment" is not a resend.** A second press raises a SECOND payment request with its
  own row, amount and token. Re-sending the same request is `resend_payment_email`, and its
  `already_sent_at` guard is the only thing standing between a double-click and a client holding two
  payment emails — never bypass it with `force` on the client's behalf.
- **A number is stamped on the row BEFORE the PDFs are rendered**, and that order is the design, not
  an accident of where the line ended up. Rendering first would mean a PDF failure — or a Gmail
  failure, or a retry of the same webhook — burning a second number and issuing two documents that
  describe one payment. Anything that reorders those steps, or that "tidies up" by allocating both
  numbers next to the render, breaks the one property this scheme has to have.
- **NEVER delete a `document_numbers` row.** The row IS the record that the number was issued; the
  count that produces the next number reads that table, so a deleted row is a number that will be
  handed out a second time, to a different client, for a different amount. Deleting a PAYMENT is
  fine — its numbers are already detached by ON DELETE SET NULL — and a cleanup script that follows
  the payment into this table is reissuing invoice numbers without knowing it.
- **The vault is never the source of the numbers.** A file named `INV-…` in the `client-vault`
  bucket proves the document was filed, not that the number was issued — `document_numbers` and the
  row's `invoice_number` / `receipt_number` are. A number may be issued with no file yet (leg V
  pending), and nothing may allocate, derive or check a number by listing the bucket.
- **A supabase-js `.select()` must be ONE string literal** (GOTCHA #16). Wrapping a long select with
  `+` collapses the row type to `GenericStringError` and turns every property read into a TS2339,
  dozens at a time, none of them pointing at the select. `load-client-payments.ts` gets away with a
  concatenated select only because its rows are consumed as `any`; copying that shape into a file
  that types its rows is what breaks the type gate.
- **`HTML2PDF_API_KEY` is read in exactly one file.** `utils/html2pdf.ts` owns the endpoint, the key
  and the base64 conversion, so there is one place to rotate, one place that could log the key, and
  one place to change if the PDF service is ever swapped. The key travels in the request BODY, which
  is why that file logs the response STATUS and never the response body.
- **`method` in the checkout body is honoured only on `client_fee_pool`.** On every other model
  `pay_link_checkout` does not consult the body at all: LEOS is ACH only — a product decision, not a
  limitation — and the page offers no card there because `load_pay_link` answers `accepts_card`
  false. Even on `client_fee_pool` only the literal `"card"` changes anything; any other value, on
  any model, is ACH. A card option must never be grown by way of a payload field. And there is
  deliberately no `payment_intent_data[setup_future_usage]` on either method — a client fee is a
  single payment, so storing the client's bank or card details past this charge would be keeping
  data nothing will ever use.
- **The fee discount is RECORD ONLY — never let it into arithmetic.** The fee typed is what the
  client is charged; the discount says how much was knocked off a standard price and why. It is read
  after the pool guard and by nothing that sizes money — not the waterfall, not the Stripe amount,
  not a receipt's sum check, not a document's total. Subtracting it anywhere would discount the fee
  twice.
- **A card's `card_processing_fee` is the client's cost, never revenue — it must never enter the
  waterfall.** The charge is grossed up so IAG nets the fee, and the pool is `total_fee`; the
  column exists so the invoice, the receipt and the detail screen can show what Stripe actually
  took. Adding it to the pool pays a COI a share of Stripe's fee; subtracting it from the pool
  charges the COI for the client's choice of method. It is NULL on an ACH, not 0 — a zero would
  claim a fee was computed and came to nothing.
- **Never draft a confirmation on a `"Not Needed"` row.** That value is the booking writing VFO's
  rule onto the row — the payment settled on the spot, the invoice and receipt are its confirmation —
  and `draftPaymentConfirmation`, `resend_payment_email`, sweep leg B and the detail screen's button
  all read it. `force` does not bypass it and must not start to: force is for an email that was owed
  and went astray, and a "please allow 2-4 business days" draft to a client who paid by card
  describes a transfer that never existed. `confirmation_status` has THREE values, and a reader that
  only knows two will treat this row as one with something missing.
