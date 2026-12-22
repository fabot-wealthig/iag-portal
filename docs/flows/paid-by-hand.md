# Paid by Hand (v: 2026-12-21)

**Accounting → Paid by Hand** lists every amount the portal does NOT pay itself, grouped by who is owed, so nobody has to open
payments one by one (Brittany, 2026-12-21: "Will the portal send anything to Tracy?"; Jake: a screen, never a link to VFO's portal
and never auto pay). ERT and VFO request their money from their own VFO portal; this screen is what Brittany sends Tracy.

## Who is on it

One row per payment per payee, read off `buildPaymentSteps` (`utils/manual-payouts.ts`), never a rule of its own: a line IS a
manual step still outstanding on the payment's Progress, so a refunded or voided payment has none, and checking the step off
anywhere takes the line away.

| Group | Steps it reads | Label |
| --- | --- | --- |
| **ERT** | `processing_fee` (payer ERT), `ert_share` (Path A, the whole share; on a split payment ERT's cut alone) | "Processing fee", "COI share" (LEOS), "ERT and COI share" where `ert_split_pct` > 0 (60% strategies), "ERT share" (split) |
| **VFO Services** | `processing_fee` (payer VFO), `outside_share` on a mothership-46 COI | "Processing fee", "COI share" / "VFO and COI share" |
| **GFX** | `admin_fee` with no payee (migration 124) | "Administration fee" |
| **Law firm** | `legal_fee` with no payee (the letter "Paid outside the portal") | "Legal opinion letter" / "Attorney fee". No firm is stored on those rows, so the group is not named (likely Nowotny: ask Brittany) |
| **A COI, by name** | the COI share of a `check` COI still owed (`rev_paid` null / Check Due / held / failed), or `outside_share` on a non-VFO COI | "COI share", "On hold" or "Pay date …" under it |

Only stamped rows (`available_pool` set) are read. A sandbox payment bands apart as "<group> (Sandbox)", last, never in a real total.

## The screen (`PaidByHandPanel.jsx`)

- Client Overview's table, banded by who is owed; bands start CLOSED so every total is on one screen; a search or filter opens them.
  The row opens the payment (`← Back to paid by hand`), the client and COI names are links (`returnTo: accounting_by_hand`).
- **Download list** per band: a CSV with a column per kind of money (Processing fee, COI share, …) and a Total row; formula-leading
  cells are quoted out, a BOM for Excel. While a search or filter is on it reads **Download filtered list** and the file says
  "(filtered)" — a partial ERT list must never look complete.
- **Checkboxes** (Jake, 2026-12-21; the second exception to standing rule 4): a box per row and one per band (select all). Picking
  opens a bar — "N selected · $total" — and **Check off as paid** asks ONE confirmation naming the amount; a check / ACH COI's bar asks
  Check or ACH, the number (a check requires one) and the date, and **Record as paid** says it cannot be undone. Then one write per step,
  one after another, never retried: `update_payment_step` `done: true`, or `record_check_payment` (one number for every payment picked;
  a held payment recorded is released, as on the payment). A refusal is listed by client and the rest carry on; the list reloads.
  **Undo** (check-offs only — a recorded check has none anywhere) sends the same steps `done: false`.
- **Overpayment Reconciliation** (2026-12-22, `payout-schedule.md`): what a check / ACH COI owes back comes off here. The Amount column
  and the band's total are what to pay, the share and what is withheld under it; the picked rows use it up first and each record sends
  the figure shown. Nothing to pay = recorded as settled, no number. The CSV ends with the withheld amount and **Amount to pay**.
- A payment owing one group two amounts (a VFO LEOS: processing fee + COI share) is ONE box for both; paying only one = open the payment.

## Server

`load_manual_payouts` (`actions/payouts/manual.ts`, superadmin, read-only): every stamped payment, clients, members and strategies,
read in pages (#69). Each row carries the COI's `withhold_balance` (v155). Each item carries the `step` that settles it (`rev_share` = record the check). Smoke checks it (24th loader).

## Tested (v: 2026-12-21)

Jake: the list and totals against SQL (ERT $144,759, VFO $80,400, GFX $248,745, Law firm $60,000, Dorigatti $33,469.05, Searle Hart
$65,158), names, back link, search, the ERT download total; in sandbox a VFO and an ERT check-off with Undo and a check recorded (the
DB confirmed each step). Claude, offline: two-item rows, a refused write mid-batch, filtered download naming, ACH from the bar.
