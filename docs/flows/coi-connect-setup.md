# FLOW — COI Connect setup

How a COI gets a Stripe Connect account that the revenue-share sweep can pay. Spans the COI
Profile/Settings panes (frontend), one authed action that creates the account and drafts the email,
one PUBLIC action behind the emailed link, and one authed action that reads status back from Stripe.
**A payee** — the legal firm or GFX, paid the LEOS / NBDT hard costs — **is onboarded down the same
path** with its own pair of actions and emails (*Payees*, below; `flows/hard-cost-payees.md`).

**A COI paid by check needs none of this** (v: 2026-09-24). `members.payout_method = 'check'` hides the
Connect card on the profile ("Paid by paper check … No Stripe setup is needed"), and on the pay date the
share turns "Check Due" instead of reading an account (`flows/payout-schedule.md`). Imported COIs arrived
with no email; `coi_stripe_connect_request` still refuses one, so an email comes first.

**Nothing expires.** The setup email is a Gmail DRAFT, or sent at once when the `coi_connect_setup`
template's Draft / Send switch is on Send (since 2026-10-07; a refused send stays a draft and rings
the `email_send_failed` bell).
The emailed link is DURABLE: one permanent token per COI, reused by every resend, so an email
opened months later still works. Both are deliberate; see Traps.

## Firms — the account belongs to the FIRM (v120, v: 2026-11-17)

**Every COI belongs to a firm** (`firms`, migrations 105–106, `utils/firms.ts`; a solo COI is a firm
of one). The **firm** holds the Stripe Connect account, its two stamps, the `sandbox` mode and the
**billing email**; every COI in the firm is paid into that one account, so a second COI added under
First Purpose Tax needs no setup at all. Asked for by IAG on 2026-11-17: the firm always gets paid,
and individual COIs never enter personal bank details or receive payment links. A firm is a
GROUPING, never a mothership or a renumber — COI numbers are set in stone.

- **Two addresses.** The COI's **Primary Email** (`members.email`, the old "work email") gets
  everything about clients and its own payout statement; the firm's **billing email** gets the setup
  email and its reminders, and is copied on every COI's statement (v124; `flows/payout-schedule.md`). They may be the same address. Both are required when adding a COI (a new firm
  asks for its name and billing email; a picked firm shows its billing email read-only).
- **The actions.** `firm_connect_request` `{ firm_id, force }` and `firm_connect_status` `{ firm_id }`
  (any admin; `actions/firms/`) are the path below with "firm" for "COI": the Express account carries
  `metadata[firm_id]` and is stamped on `firms.stripe_account_id` only while it is null (a create race
  keeps the first); the token is `entity_type = 'firm'`; the email is still the `coi_connect_setup`
  template, sent to the billing email (RECIPIENT and COI both resolve to it), "Dear" being the COI's
  first name for a firm of one and the firm name otherwise (`firmGreetingName`). A firm with no
  billing email is refused. `coi_stripe_connect_request` / `coi_connect_status` survive and DELEGATE
  to the COI's firm, so an old frontend and every old button still work.
- **Old links still work.** A `coi` token already emailed resolves to that COI's firm at
  `/payout-setup`, so the account it opens is the firm's.
- **Screens.** COI → **Firm** group (Firm Search, Add Firm; `FirmsPanel.jsx`): the firm profile lists
  its COIs and carries the Stripe card and notes (`profile_notes` kind `firm`); Edit Profile holds the
  name, billing email (never clearable once set) and the sandbox switch (locked once an account
  exists; a rename or mode change re-mirrors every COI's `company` and `sandbox`). The COI profile
  shows a Firm card and "Paid to <firm>"; its Edit Profile moves the COI by picking another firm of
  the SAME Stripe mode.
- **Left in place, unread:** `members.stripe_account_id` and its stamps (rollback safety). The five
  accounts and three sent stamps that existed moved to their one-COI firms in the backfill.

The path below is written for a COI; read "firm" for every account, stamp and token since v120.

## Firms under ERT paid directly — the ERT split (IAG 2026-12-09, Brittany 2026-12-10)

On ERT's Path A strategies a COI's whole share normally goes to ERT, which pays the COI. A firm with
**`firms.ert_split`** on (migration 118; **Tax Smart** first, both its COIs) is paid DIRECTLY instead:
its COI takes the Path A share LESS ERT's own cut, by transfer to the firm's account like any Path B
COI, and ERT keeps its cut, settled outside the portal.

- **ERT's cut** is `strategies.ert_split_pct` (null = no split on that strategy): Boxhouse, Closehaul,
  MDCD and NBDT **20** (the COI 40 of 60), LEOS and LEOS V2 **0** (the COI 50 of 50: ERT keeps only its
  10% processing fee, taken before the pool and unchanged). Editable on Edit Strategy ("ERT's cut when
  the firm is paid directly", blank = no split), never above the Path A share (`save_strategy` 400s).
  MDCD's Path A is **60% whether or not the fee is waived** (Brittany 2026-12-10, migration 118).
- **The calculation** is `ertSplitFor` in `utils/revenue-waterfall.ts`, mirrored in
  `lib/revenuePreview.js`, inside the Path A branch only — EXCLUDED, then the mothership, then Path A
  (split or not), then the ladder. A split row has `coi_paid_via_ert` **false**, so the COI's share runs
  the ordinary pipeline (schedule, holds, statements, Pay now, Record check, Edit a share).
- **The snapshot** is `client_payments.ert_split_pct` / `ert_split_amount`, stamped with the waterfall,
  NULL on every unsplit row; `net_profit_pool` = pool − COI − ERT. The firm's switch is read at
  clearing (`firmErtSplit`; an unreadable firm is a retry, never "no") and at receipt time for the
  row's flag, so a switch flipped later never moves a cleared payment.
- **ERT's cut on Progress** is the step **"ERT's share paid"** (`ertSplitStep`, absent at $0), the same
  `ert_share` key and `ert_share_done` columns Path A ticks; "Internal team share retained" waits for it.
  It blocks a refund once checked and warns before; leg J chases it weekly while unchecked; the COI share
  edit keeps it fixed (`edit_coi_share` caps at pool − ERT). Details shows an **ERT share** line.
- **The switch** is the firm's **ERT Strategies** setting (Edit Profile, a dropdown, shown on a firm
  with an ERT COI or the switch already on); a CHANGE is superadmin-only (`save_firm` 403s) and notes the
  firm's profile. `load_members` carries `firm_ert_split` for the request form's preview.

## Motherships paid directly (IAG, 2026-11-23)

On some strategies the **mothership** is paid and its COIs are not; what a COI gets is between the two.
Innovative Group (2): 40% of the pool on MDCD and the Implementation Fee. DDP (47): 12.5 of IAG's 15 points
on MDCD, and nothing on the Implementation Fee (its excluded list). Every other strategy is untouched.

- **The rule** is `rules.mothership_shares` on the strategy (migration 114): `{ mothership, pct }` of the
  pool, or `{ mothership, contribution_pct }`, worked out as a fraction of `pool_pct` so $100,000 pays exactly
  $12,500.00. `mothershipShare` in `utils/revenue-waterfall.ts`, mirrored in `lib/revenuePreview.js`. Order:
  EXCLUDED first, then the mothership, then Path A, then the ladder. Only the `client_fee_pool` and provider
  models read it. Set by migration; `save_strategy` carries it over.
- **The snapshot** is `client_payments.share_mothership_number`, stamped with the waterfall; NULL = the COI's.
  The `coi_share_*` columns hold the figure either way. WHOSE is snapshotted, never which account: a payout
  firm changed later is used by every share not yet transferred.
- **Who is paid** is the FIRM on `motherships.payout_firm_id` / `payout_firm_sandbox_id`, one per Stripe mode
  (`utils/mothership-payee.ts`; a firm in the wrong mode reads as none). Add the firm (COI ▾ → Firm), pick it
  on the mothership (Mothership Search → **Payout Firm**, `save_mothership_payout`, superadmins), then Send Setup
  Email on the firm. No firm or no working account = `Awaiting Payout Account`, as for a COI.
- **The COI decides nothing:** its payout method (check, kept, outside, team), firm and level are skipped in
  `revenue-share.ts`, `record_check_payment` refuses, a staff COI gets no `staff_coi` share, and COI Overview's
  total leaves the share out. A hold on the COI still holds the payment. The team shares come off what is left.
- **Statement:** one per mothership per mode, To the payout firm's billing email, naming each client's COI; the
  COIs get none (IAG confirmed, 2026-11-25). A `contribution_pct` entry (DDP on MDCD) reads "12.5% of contribution"
  with the contribution under the amount received (IAG, 2026-11-25), worked out as share ÷ `contribution_amount`.
- **Payout firms set (2026-11-30, by Jake in the portal):** Innovative Group → "The Innovative Group"
  (lamar@theinnovativegrp.com), DDP → "The Due Diligence Project" (asonkin@vfohub.com), both live; setup emails
  drafted in admin@'s Drafts and sent by IAG on 2026-11-30. Leg F chases the mothership's firm; stuck items, Payouts and the payment name the mothership.
- **COI owed elsewhere:** on a strategy with no entry, these COIs are on the ladder as before.

## The path

1. **An admin opens a COI and presses the button.** "Set Up Payment Details" (Settings), "Send Setup
   Email" (Profile), "Resend setup email" once an account exists — one `StripeConnectCard`, one call.
2. **`coi_stripe_connect_request`** (authed; any admin session) refuses a COI with no `email`, then
   checks the resend guard BEFORE any side effect. If clear it creates a Stripe **Express** account
   — `country=US`, `capabilities[transfers][requested]=true`, product description "Innovation
   Advisory Group revenue share payouts", `metadata[member_number]` — in the COI's mode — and stamps
   `members.stripe_account_id`. An existing id is reused, never re-created.
3. **The durable token** comes from `ensureConnectSetupToken()`: one row per (`entity_type`,
   `entity_key`) in `connect_setup_tokens`, minted on first use and re-selected if a create race
   loses the unique. The emailed link is always `PORTAL_BASE` + `/payout-setup?token=…`.
4. **The draft.** Subject and body come from the `email_templates` row `COI_PAYOUT` /
   `coi_connect_setup` (fallback constants in the handler mirror the seed, so a deactivated row
   still produces a sane email). `[First Name]` and `[SETUP_LINK]` are replaced by global regex —
   there is no general renderer — with `[SETUP_LINK]` becoming a primary-blue button. Recipients resolve
   through `utils/email-recipients.ts` (`RECIPIENT` / `COI` / `CLIENT` role tokens, falling back to
   the COI's own address if To resolves empty). `WIG_SIGNATURE` is appended here. Only after Gmail
   accepts the draft is `connect_setup_email_sent_at` stamped — a stamp failure is logged, never
   surfaced, so nobody presses the button twice.
5. **The COI opens the link.** `/payout-setup` is public and session-less; the token IS the
   credential. It calls `connect_setup_link` and redirects to whatever URL comes back.
6. **`connect_setup_link`** (PUBLIC) looks the token up, loads the COI, and mints a **fresh** Stripe
   account link on every single click — `type=account_onboarding`,
   `collection_options[fields]=eventually_due`, `refresh_url` looping back to this page with the
   same token, `return_url` = `/payout-setup?done=1`. Those two use the request Origin when it is in
   `ALLOWED_ORIGINS` (so localhost works), else the production host. Failures answer 200 with
   `state: "invalid"` and one generic message; `last_used_at` is stamped fire-and-forget.
7. **Stripe hosts the onboarding** and returns the COI to `/payout-setup?done=1`, which renders the
   "Payment details submitted" card. We never see a bank or card detail.
8. **`coi_connect_status`** (authed) is what the admin's pill reads — a live GET of the account from
   Stripe on every open, through `readConnectStatus` in `utils/connect-status.ts`, the Stripe half
   shared with `payee_connect_status` so both answer the same six statuses (v: 2026-09-22). Nothing
   about status is stored.

## Re-sending and status

- **The resend guard is `members.connect_setup_email_sent_at`**, and it sits above account creation
  and token minting. A second press returns `{ already_sent_at, to_email }` having done nothing at
  all; the card shows a `window.confirm`, and only if the admin accepts does it re-call with
  `force: true`. Cancelling is a true no-op. The resend carries the SAME token.
- **A reminder two business days later, then weekly while money is owed.** The nightly sweep (`run_payment_sweep`, see
  `docs/flows/nightly-sweep.md`) picks up Active COIs whose `connect_setup_email_sent_at` is more than
  two BUSINESS days old — a Friday send is not chased on Sunday — and asks **Stripe**, not the roster
  row, whether the account is payable (`connectAccountPayable`, `utils/connect-status.ts`, in the
  COI's own mode). The same leg then does the same for active payees (`payee_connect_reminder`). Still not payable and it drafts `COI_PAYOUT` /
  `coi_connect_reminder`, carrying the SAME durable link over the SAME `connectSetupButton()` markup.
  The latch is `members.connect_reminder_sent_at`: one reminder, then (v82, 2026-10-07) another every
  five business days ONLY while a share is `Awaiting Payout Account` on one of the COI's clients — the
  stamp is the latest reminder. It is stamped **without an email** when Stripe says the COI is already
  payable, purely so a finished row stops being re-queried every night, and is NOT stamped when the
  Stripe read itself fails. Every reminder is a Gmail draft someone sends. The held bell
  (`rev_share_held`) now says what blocks the share — no email on file, the setup email never sent
  ("press Send Setup Email"), or setup started and unfinished (`connectSetupHint`, `utils/connect-status.ts`).
- **There is no polling and no `account.updated` webhook.** The pill refetches on profile open, COI
  switch, the manual **Refresh** link, and once after a successful send — matching VFO.
- **Six statuses.** `none` (no account id) · `pending` (red, "Setup pending") · `eligible_capped`
  (amber, "Account setup — payouts eligible to $3,000" — payouts and transfers live but fields still
  `eventually_due`, so payouts freeze later; the case this endpoint exists to expose) · `complete`
  (green, "Account Set up") · `mode_mismatch` (grey — not found on the active key but found by the
  other mode's) · `unavailable` (grey — any other failure).

## Payees

The legal firm and GFX (`payees`, migration 47) need a Connect account for the same reason a COI
does, and get one the same way (v: 2026-09-22):

- **`payee_connect_request`** `{ payee_id, force? }` is `coi_stripe_connect_request` keyed by the
  payee's uuid: same email requirement, same `connect_setup_email_sent_at` resend guard ahead of
  every side effect, an Express account in the payee's mode (`modeForPayee`, `payees.sandbox`)
  described "Innovation Advisory Group fee payouts" with `metadata[payee_id]`, and the durable token
  minted with **`entity_type = 'payee'`**, `entity_key` = the uuid.
- **Their own wording** (migration 48, approved by Jake): `COI_PAYOUT` / `payee_connect_setup` and
  `payee_connect_reminder` — fee payments, the firm's EIN and a representative's details, where the
  COI pair says revenue share and SSN. `[First Name]` is the contact name, else the firm's name;
  To is the `RECIPIENT` token only. The fallback constants live in `actions/payees/connect-request.ts`
  and `actions/members/connect-reminder-email.ts` and must be edited with the rows.
- **The "complete every field" line (migration 78, Jake 2026-10-07, copied from VFO):** all SIX Connect
  emails — the COI, payee and team setup emails and their three reminders — carry a small grey line under
  the setup paragraph: a person's "Please complete every field in the **Personal Details** section — including
  your SSN and date of birth. Leaving these blank causes Stripe to restrict the account once your payouts
  pass $3,000." (VFO's word for word), a payee's the **Business** and **Representative** version (EIN plus the
  representative's SSN and date of birth). Rows and every `FALLBACK_*` constant are edited together.
- **`connect_setup_link` serves both kinds**: a `coi` token loads `members` by `member_number`, a
  `payee` token loads `payees` by id, each in its own mode; any other `entity_type` is the generic
  `invalid`. `/payout-setup` is the same page.
- **`payee_connect_status`** reads through the same `readConnectStatus`. The card is the COI's —
  `shared/StripeConnectCard.jsx`, handed the payee's action pair — on the payee's detail under
  Automation & Config → Payees.
- **Leg F's second part** reminds a payee on `payees.connect_reminder_sent_at`, only while `active` and
  with an email: once, then weekly while a fee to them is `Awaiting Payout Account` (v82).

## Team members (Phase C, v: 2026-10-06)

A team member paid by Stripe transfer (`team_members.pay_method = 'stripe'` — Carson Grover, 1099;
`flows/internal-team-share.md`) is onboarded the payee's way, **superadmins only** (pay data, Jake):

- **`team_connect_request`** `{ team_member_id, force? }`: refuses a payroll member, an inactive one, or
  one with no email (400); the same resend guard (`team_members.connect_setup_email_sent_at`) ahead of
  every side effect; an Express account in the member's mode (`modeForTeamMember`,
  `team_members.sandbox`) described "Innovation Advisory Group revenue share payouts" with
  `metadata[team_member_id]`; the id is stamped CONDITIONALLY on there being none (two presses cannot
  orphan an account); the durable token with **`entity_type = 'team'`**, `entity_key` = the member's uuid.
- **Wording:** `TEAM` / `team_connect_setup` (migration 71, approved by Jake), the fallback in
  `actions/team/connect-request.ts`. `[First Name]` is the member's first name; To is `RECIPIENT` only.
- **`connect_setup_link`** loads `team_members` by id for a `team` token, in the member's own mode.
- **`team_connect_status`** reads through the same `readConnectStatus`. The card is the shared
  `StripeConnectCard` on the Team profile, shown to superadmins for a Stripe-paid member only.
- **The Sandbox toggle** is on the Team Edit Profile (`save_team_member`, absent = leave alone) and
  LOCKED once an account exists, the COI's and payee's rule. It also decides which test shares are real:
  a SANDBOX payment's share to a member NOT switched to sandbox is written void (`internal-team-share.md`).
- **Reminders (v82, 2026-10-07):** leg F's third part — `team_connect_reminder` (TEAM pipeline,
  migration 78) two business days after the setup email, then weekly while one of their Stripe shares is
  `held`; latch `team_members.connect_reminder_sent_at`. The `team_share_held` bell names what blocks it
  (`connectSetupHint`).
- **WATCH:** Stripe's Connect platform review is still pending, so a LIVE team account fails at Stripe
  until it clears, like a live COI or payee.

## Where the pieces live

| Piece | File |
| --- | --- |
| Connect card (pill, Refresh, Send/Resend), shared with payees | `iag-portal/src/components/shared/StripeConnectCard.jsx`, mounted by `CoiSearch.jsx` and `PayeesPanel.jsx` |
| Sandbox toggle (Add COI, Edit Profile, payees; locked once an account exists) | `iag-portal/src/components/shared/SandboxToggle.jsx`, `src/lib/stripeMode.js` (`isSandboxCoi`) |
| Public setup page | `iag-portal/src/pages/PayoutSetup.jsx` |
| Route + emitted static page | `iag-portal/src/App.jsx`, `iag-portal/scripts/emit-route-pages.mjs` |
| Account create + email draft | `iag-admin-api/actions/members/stripe-connect-request.ts` |
| Live status read | `iag-admin-api/actions/members/connect-status.ts`, `actions/payees/connect-status.ts` → `utils/connect-status.ts` (`readConnectStatus`, `connectAccountPayable`) |
| Payee account + email draft | `iag-admin-api/actions/payees/connect-request.ts` |
| Team member account + email draft, status | `iag-admin-api/actions/team/connect-request.ts`, `actions/team/connect-status.ts`; the card on `iag-portal/src/components/TeamPanel.jsx` |
| Public link handler | `iag-admin-api/actions/payouts/connect-setup-link.ts` |
| Durable token + emailed URL | `iag-admin-api/utils/connect-setup-token.ts` |
| Recipient role tokens | `iag-admin-api/utils/email-recipients.ts` |
| Stripe key + `stripeFetch` (mode REQUIRED) | `iag-admin-api/utils/stripe.ts` |
| The mode rule (the `sandbox` toggle: `modeForCoi`, `modeForPayee`) | `iag-admin-api/utils/stripe-mode.ts` |
| The lock | `iag-admin-api/actions/members/update-coi.ts`, `actions/payees/save.ts` |
| Guard column + seeded template | `supabase/migrations/20260902120000_coi_connect_setup.sql` |
| `members.sandbox` (both test COIs switched on) | `supabase/migrations/20260922130000_coi_sandbox_toggle.sql` |
| `payees`, the `payee` token kind; the payee email pair | `supabase/migrations/20260922160000_payees_and_hard_costs.sql`, `20260922170000_payee_connect_emails.sql` |

## Traps

- **The token is meant to be permanent.** No expiry, no consumption, no rotation — that is what
  makes every email ever sent keep working. Adding an `expires_at` "for security" silently breaks
  old emails; the short-lived credential here is the Stripe account link, re-minted on every click.
- **`stripe_account_id` is NOT a "set up" signal.** It proves an account was created, nothing more.
  Only `coi_connect_status` can say whether onboarding finished — never infer it from the roster row.
- **The emailed link points at production**, so `/payout-setup` must be deployed on the frontend
  before any real COI is emailed, and it must stay in `ROUTES` in `scripts/emit-route-pages.mjs` or
  GitHub Pages serves a real 404 to someone arriving from an email.
- **The mode comes from the COI's `sandbox` toggle** (`members.sandbox`, migration 44, default off;
  Jake's rule, 2026-09-22 — names no longer matter), everywhere their account is touched: created by
  `coi_stripe_connect_request`, linked by `connect_setup_link`, read by `coi_connect_status` and
  checked by sweep leg F all call `modeForCoi(member)` (`utils/stripe-mode.ts`), where only a literal
  `true` is sandbox. `add_coi` and `update_coi` accept it; Add COI and Edit Profile carry the
  checkbox. **A COI whose toggle is off gets a LIVE Connect account on the first send.** A payee
  follows its own `payees.sandbox` the same way.
- **A sandbox-created account is invisible to the live key** (and vice versa). That is what
  `mode_mismatch` reports — `readConnectStatus` retries the other mode precisely so a healthy account
  is not painted red. Flipping the toggle would move where every one of those calls looks WITHOUT
  moving the account, so **it is LOCKED once a Connect account exists**: `update_coi` (and
  `save_payee`) answer 400 "…already has a Stripe payout account in <mode> mode; the sandbox setting
  cannot change.", and the form shows the checkbox disabled with the reason. `mode_mismatch` now means
  an account made under the old name rule, or a column changed outside the portal (GOTCHA #20).
- **`update_coi` must never write `stripe_account_id` or `connect_setup_email_sent_at`.** Both are
  owned by the Connect flow; letting the Edit Profile form touch either would clear the resend guard
  or point a COI at someone else's payout account.
- **`connect_setup_link` must keep answering 200 with a `state`** on every failure, exactly like
  `/set-password`. A 404 or 410 turns the endpoint into an oracle for guessing tokens.
