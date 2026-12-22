import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { callApi, getSession, clearSession } from '../lib/api'
import { usePortalTheme } from '../lib/theme'
import WigLogo from '../components/shared/WigLogo'
import NotificationBell from '../components/NotificationBell'
import AdminSettings from '../components/AdminSettings'
import CoiSearch from '../components/CoiSearch'
import CoiKpis from '../components/CoiKpis'
import AddCoi from '../components/AddCoi'
import AddMothership from '../components/AddMothership'
import MothershipSearch from '../components/MothershipSearch'
import MothershipKpis from '../components/MothershipKpis'
import FirmsPanel, { FIRM_RETURN_COI_KEY, FIRM_SELECTED_KEY, FIRM_TAB_KEY, NEW_FIRM_SCREEN } from '../components/FirmsPanel'
import LiaisonsPanel, { LIAISON_RETURN_KEY, LIAISON_SELECTED_KEY, LIAISON_TAB_KEY, NEW_LIAISON_SCREEN } from '../components/LiaisonsPanel'
import CoiOverviewPanel from '../components/CoiOverviewPanel'
import ClientOverviewPanel from '../components/ClientOverviewPanel'
import TaxStrategiesPanel from '../components/TaxStrategiesPanel'
import EmailTemplatesPanel from '../components/EmailTemplatesPanel'
import NotificationEditorPanel from '../components/NotificationEditorPanel'
import PayeesPanel from '../components/PayeesPanel'
import TeamPanel from '../components/TeamPanel'
import TeamRatesPanel from '../components/TeamRatesPanel'
import AccountingPaymentsPanel from '../components/AccountingPaymentsPanel'
import PayoutsPanel from '../components/PayoutsPanel'
import PaidByHandPanel from '../components/PaidByHandPanel'
import PayoutSchedulePanel from '../components/PayoutSchedulePanel'
import PaymentMethodsPanel from '../components/PaymentMethodsPanel'
import PayrollReportPanel from '../components/PayrollReportPanel'
import TeamPayrollPanel from '../components/TeamPayrollPanel'
import NeedsAttentionPanel from '../components/NeedsAttentionPanel'
import IntercompanyPanel from '../components/IntercompanyPanel'
import { applyIntercompanyLink, clearIntercompanyLink, INTERCOMPANY_SELECTED_KEY } from '../lib/intercompanyLink'
import { DirectoryListSkeleton } from '../components/shared/Skeleton'

const TAB_KEY = 'wigActiveTab'
const COI_SECTION_KEY = 'wigCoiSection'
const SELECTED_COI_KEY = 'wigSelectedCoi'
const COI_FEATURE_TAB_KEY = 'wigCoiFeatureTab'
const AUTOMATION_SECTION_KEY = 'wigAutomationSection'
const ACCOUNTING_SECTION_KEY = 'wigAccountingSection'
const SELECTED_MOTHERSHIP_KEY = 'wigSelectedMothership'
// Which client to open inside the COI, and which of that client's panes.
const SELECTED_CLIENT_KEY = 'wigSelectedClient'
const CLIENT_FEATURE_TAB_KEY = 'wigClientFeatureTab'
// The open payment, written by both places PaymentDetail is mounted — a
// client's Payments tab and Accounting → Payments.
const SELECTED_PAYMENT_KEY = 'wigSelectedPayment'
// Set only when a COI profile was opened from somewhere other than COI Search,
// so its back link knows where to send you.
const COI_RETURN_TO_KEY = 'wigCoiReturnTo'
// Which screen the Tax Strategies tab is on — a strategy's payment form, or one
// recorded receipt. Owned by the panel, cleared here like every other sub-state.
const STRATEGY_SCREEN_KEY = 'wigStrategyScreen'
// The open payee (or the Add form) on Automation & Config → Payees.
const PAYEE_SELECTED_KEY = 'wigPayeeSelected'
// Profile or Edit Profile on that payee.
const PAYEE_TAB_KEY = 'wigPayeeTab'
// The open team member (or the Add form) on Automation & Config → Team.
const TEAM_SELECTED_KEY = 'wigTeamSelected'
// Which of that person's tabs is open: Profile, Edit Profile or Portal Access.
const TEAM_TAB_KEY = 'wigTeamTab'
// Which view Accounting → Payouts is on: Upcoming, Paid or Changes.
const PAYOUTS_VIEW_KEY = 'wigPayoutsView'
const TEAM_PAYROLL_REPORT_KEY = 'wigTeamPayrollReport'

// Every key the portal writes. Together they describe the whole signed-in
// screen, so a browser refresh lands exactly where the admin was; nothing is
// dropped on first read. backToWelcome and each nav handler clear the ones that
// are no longer meaningful, so a stale selection can never survive a move to a
// different part of the portal: clicking "Mothership Search" in the nav must
// land on the mothership LIST, not on whichever one was open last. The drill-in
// keys outlive that only because openCoiProfile and returnToOrigin re-write
// them AFTER clearSubState has run.
const SUB_STATE_KEYS = [
  COI_SECTION_KEY, SELECTED_COI_KEY, COI_FEATURE_TAB_KEY,
  AUTOMATION_SECTION_KEY, ACCOUNTING_SECTION_KEY,
  SELECTED_MOTHERSHIP_KEY, SELECTED_CLIENT_KEY, CLIENT_FEATURE_TAB_KEY,
  SELECTED_PAYMENT_KEY, COI_RETURN_TO_KEY, STRATEGY_SCREEN_KEY,
  PAYEE_SELECTED_KEY, PAYEE_TAB_KEY, PAYOUTS_VIEW_KEY, TEAM_SELECTED_KEY, TEAM_TAB_KEY,
  TEAM_PAYROLL_REPORT_KEY, FIRM_SELECTED_KEY, FIRM_TAB_KEY, FIRM_RETURN_COI_KEY,
  LIAISON_SELECTED_KEY, LIAISON_TAB_KEY, LIAISON_RETURN_KEY, INTERCOMPANY_SELECTED_KEY,
]

// The secondary tabs, keyed to match the backend's constants/tabs.ts.
const SECONDARY_TABS = ['coi_overview', 'client_overview', 'tax_strategies', 'automation', 'accounting']
// The secondary tabs whose grid tables need more than the 1000px the editors use.
const WIDE_TABS = ['coi_overview', 'client_overview', 'tax_strategies', 'accounting']

const COI_GROUPS = [
  {
    key: 'coi',
    label: 'COI',
    options: [
      { key: 'coi_search', label: 'COI Search' },
      { key: 'coi_kpis', label: 'COI KPIs' },
      { key: 'add_coi', label: 'Add COI' },
    ],
  },
  {
    key: 'firm',
    label: 'Firm',
    options: [
      { key: 'firm_search', label: 'Firm Search' },
      { key: 'add_firm', label: 'Add Firm' },
    ],
  },
  {
    key: 'liaison',
    label: 'Liaison',
    options: [
      { key: 'liaison_search', label: 'Liaison Search' },
      { key: 'add_liaison', label: 'Add Liaison' },
    ],
  },
  {
    key: 'mothership',
    label: 'Mothership',
    options: [
      { key: 'mothership_search', label: 'Mothership Search' },
      { key: 'mothership_kpis', label: 'Mothership KPIs' },
      { key: 'add_mothership', label: 'Add Mothership' },
    ],
  },
]

// Wide screens get two hover-out flyouts. Narrow screens get the same six
// options stacked flat under their group headers instead — a flyout opening at
// left:100% would run off the side of the window.
const COI_DROPDOWN_ITEMS = COI_GROUPS.map(g => ({ key: g.key, submenuLabel: g.label, submenu: g.options }))
const COI_DROPDOWN_ITEMS_FLAT = COI_GROUPS.flatMap(g => [
  { key: `${g.key}_h`, header: g.label },
  { key: g.key, options: g.options },
])

const AUTOMATION_DROPDOWN_ITEMS = [
  {
    key: 'automation',
    options: [
      { key: 'email_templates', label: 'Email Templates' },
      { key: 'notification_editor', label: 'Notification Editor' },
      { key: 'payment_methods', label: 'Payment Methods' },
      { key: 'payees', label: 'Payees' },
      { key: 'team', label: 'Team' },
      { key: 'team_rates', label: 'Team Share Rates' },
      { key: 'payout_schedule', label: 'Payout Schedule' },
    ],
  },
]

const ACCOUNTING_DROPDOWN_ITEMS = [
  {
    key: 'accounting',
    options: [
      { key: 'payments', label: 'Payments' },
      { key: 'payouts', label: 'Payouts' },
      { key: 'by_hand', label: 'Paid by Hand' },
    ],
  },
]

// The payroll report's two screens show what staff earn, so they are offered to
// SUPERADMINS only (Phase D2): Automation & Config → Payroll Report, Accounting →
// Team Payroll. Everyone else gets the lists above unchanged.
function withSuperadminItems(items, extra, isSuperadmin) {
  return isSuperadmin ? [{ ...items[0], options: [...items[0].options, ...extra] }] : items
}

// A dropdown row that, on hover, flies a submenu out to the right. The flyout
// lives inside the row's own wrapper, so travelling into it never leaves the
// hover target and no grace timer is needed — leaving the row closes it at
// once. Matches the VFO portal's SubmenuRow exactly.
function SubmenuRow({ label, options, onSelect }) {
  const [open, setOpen] = useState(false)

  return (
    <div style={{ position: 'relative' }} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', width: '100%', padding: '8px 20px', background: open ? 'var(--wig-tint)' : 'transparent', border: 'none', color: 'var(--wig-ink)', fontSize: '13px', cursor: 'pointer', textAlign: 'left', fontFamily: 'Inter, sans-serif' }}>
        {label}<span style={{ fontSize: '9px', opacity: 0.6 }}>▸</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: '-4px', left: '100%', background: 'var(--wig-card)', border: '1px solid var(--wig-border)', borderRadius: '12px', minWidth: '200px', zIndex: 210, paddingTop: '4px', paddingBottom: '4px', boxShadow: '0 14px 36px rgba(20,45,95,0.16)' }}>
          {options.map(opt => (
            <button key={opt.key} onClick={() => onSelect(opt.key)}
              style={{ display: 'block', width: '100%', padding: '8px 20px', background: 'transparent', border: 'none', color: 'var(--wig-ink)', fontSize: '13px', cursor: 'pointer', textAlign: 'left', fontFamily: 'Inter, sans-serif' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--wig-tint)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function NavDropdown({ label, items, onSelect, isActive, muted = false }) {
  const [open, setOpen] = useState(false)
  const closeTimer = useRef(null)

  function handleMouseEnter() {
    clearTimeout(closeTimer.current)
    setOpen(true)
  }

  function handleMouseLeave() {
    setOpen(false)
  }

  // The COI tab reads as primary — larger, bolder, darker. The secondary tabs
  // beside it are visually quieter so the nav has an obvious front row.
  const btnStyle = muted ? {
    padding: '14px 14px', background: 'transparent', border: 'none',
    borderBottom: isActive ? '2px solid #1D64A8' : '2px solid transparent',
    color: isActive ? '#1D64A8' : '#97a3ba', fontSize: '13px',
    fontWeight: isActive ? '600' : '500', cursor: 'pointer',
    fontFamily: 'Inter, sans-serif', whiteSpace: 'nowrap',
    display: 'flex', alignItems: 'center', gap: '6px'
  } : {
    padding: '15px 20px', background: 'transparent', border: 'none',
    borderBottom: isActive ? '2px solid #1D64A8' : '2px solid transparent',
    color: isActive ? '#1D64A8' : 'var(--wig-ink)', fontSize: '14.5px',
    fontWeight: isActive ? '700' : '600', cursor: 'pointer',
    fontFamily: 'Inter, sans-serif', whiteSpace: 'nowrap',
    display: 'flex', alignItems: 'center', gap: '6px'
  }

  return (
    <div style={{ position: 'relative' }} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
      <button style={btnStyle}>
        {label}
        <span style={{ fontSize: '10px', opacity: 0.6 }}>▾</span>
      </button>
      {open && (
        <div style={{ position: 'absolute', top: '100%', left: 0, background: 'var(--wig-card)', border: '1px solid var(--wig-border)', borderRadius: '12px', minWidth: '180px', zIndex: 200, paddingTop: '4px', paddingBottom: '4px', boxShadow: '0 14px 36px rgba(20,45,95,0.16)' }}>
          {items.map(item => (
            <div key={item.key}>
              {item.submenu && (
                <SubmenuRow label={item.submenuLabel} options={item.submenu} onSelect={(k) => { onSelect(k); setOpen(false) }} />
              )}
              {item.header && (
                <div style={{ padding: '8px 16px 4px', fontSize: '10px', color: 'var(--wig-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>{item.header}</div>
              )}
              {(item.options || []).map(opt => (
                <button key={opt.key} onClick={() => { onSelect(opt.key); setOpen(false) }}
                  style={{ display: 'block', width: '100%', padding: '8px 20px', background: 'transparent', border: 'none', color: 'var(--wig-ink)', fontSize: '13px', cursor: 'pointer', textAlign: 'left', fontFamily: 'Inter, sans-serif' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--wig-tint)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  {opt.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Portal() {
  const navigate = useNavigate()
  const session = getSession()
  usePortalTheme()

  // A superadmin sees every secondary tab; anyone else sees only what the
  // superadmin granted them on the Team screen's Portal Access tab.
  // Every admin: COI Overview, Client Overview, Tax Strategies. Superadmins also:
  // Automation & Config and Accounting (Jake, 2026-10-07; the server 403s their
  // actions to anyone else). No per-person grants.
  const canSeeTab = (key) => !!session?.is_superadmin || ['coi_overview', 'client_overview', 'tax_strategies'].includes(key)

  // VFO's emailed Review Request link, before the navigation keys are read below. Accounting
  // is superadmin-only, so for anyone else the link goes nowhere and is dropped.
  useState(() => {
    if (session?.is_superadmin) applyIntercompanyLink()
    else if (session) clearIntercompanyLink()
  })
  const [activeTab, setActiveTab] = useState(() => {
    const t = sessionStorage.getItem(TAB_KEY)
    // The secondary tabs are access-gated — never restore an admin into one
    // they no longer have (a grant can be revoked between visits).
    if (SECONDARY_TABS.includes(t) && !canSeeTab(t)) return null
    return t || null
  })
  const [coiSection, setCoiSection] = useState(() => sessionStorage.getItem(COI_SECTION_KEY) || 'coi_search')
  const [automationSection, setAutomationSection] = useState(() => sessionStorage.getItem(AUTOMATION_SECTION_KEY) || 'email_templates')
  const [accountingSection, setAccountingSection] = useState(() => sessionStorage.getItem(ACCOUNTING_SECTION_KEY) || 'payments')
  // Bumped on every nav click so the COI panels remount and pick the (now
  // cleared) selection key back up — a same-section click must land on the list.
  const [navClickCount, setNavClickCount] = useState(0)
  const [showSettings, setShowSettings] = useState(false)
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  // Collapse the secondary tabs into a single More menu when the nav would
  // otherwise run off the side of a narrow window.
  const [navNarrow, setNavNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 1180px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1180px)')
    const fn = () => setNavNarrow(mq.matches)
    mq.addEventListener('change', fn)
    window.addEventListener('resize', fn)
    return () => { mq.removeEventListener('change', fn); window.removeEventListener('resize', fn) }
  }, [])

  // One loader shared by the mount effect and the post-write reload. `isLive`
  // lets the mount call drop a response that lands after unmount.
  async function loadMembers(isLive = () => true) {
    try {
      const data = await callApi('load_members')
      if (!isLive()) return
      setMembers(data.members || [])
      setLoadError(null)
    } catch (err) {
      if (!isLive()) return
      setLoadError(err.message || 'Something went wrong')
    } finally {
      if (isLive()) setLoading(false)
    }
  }

  // Re-read the directory after a write (Add COI, COI edit/delete) so the change
  // shows up.
  function reload() { return loadMembers() }

  useEffect(() => {
    if (!session) { navigate('/', { replace: true }); return }
    let cancelled = false
    loadMembers(() => !cancelled)
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function signOut() { clearSession(); navigate('/') }

  function clearSubState() {
    SUB_STATE_KEYS.forEach(k => sessionStorage.removeItem(k))
  }

  function backToWelcome() {
    setShowSettings(false)
    setActiveTab(null)
    sessionStorage.removeItem(TAB_KEY)
    clearSubState()
  }

  // Every nav handler goes through here: it resets the panes nobody navigated
  // to, so arriving anywhere always lands on that section's own top-level view
  // rather than on whatever was open last.
  function goToTab(tab) {
    setShowSettings(false)
    setActiveTab(tab)
    sessionStorage.setItem(TAB_KEY, tab)
    clearSubState()
    setNavClickCount(n => n + 1)
  }

  function selectCoiSection(key) {
    goToTab('coi')
    // Add Firm is the Firm screen opened on its Add form.
    const section = key === 'add_firm' ? 'firm_search' : key === 'add_liaison' ? 'liaison_search' : key
    setCoiSection(section)
    sessionStorage.setItem(COI_SECTION_KEY, section)
    if (key === 'add_firm') sessionStorage.setItem(FIRM_SELECTED_KEY, NEW_FIRM_SCREEN)
    if (key === 'add_liaison') sessionStorage.setItem(LIAISON_SELECTED_KEY, NEW_LIAISON_SCREEN)
  }

  // A liaison, from a COI's Liaisons card or a client's profile: its back link
  // returns to that COI (or client). `from` = { memberNumber, clientId? }.
  function openLiaison(liaisonId, from) {
    goToTab('coi')
    setCoiSection('liaison_search')
    sessionStorage.setItem(COI_SECTION_KEY, 'liaison_search')
    sessionStorage.setItem(LIAISON_SELECTED_KEY, liaisonId)
    if (from?.memberNumber) sessionStorage.setItem(LIAISON_RETURN_KEY, JSON.stringify(from))
    window.scrollTo(0, 0)
  }

  function returnFromLiaison(from) {
    if (from.clientId) openClientProfile(from.memberNumber, from.clientId)
    else openCoiProfile(from.memberNumber)
  }

  // A COI's firm, from the COI's profile: the firm's back link returns to that COI.
  function openFirm(firmId, { fromCoi } = {}) {
    goToTab('coi')
    setCoiSection('firm_search')
    sessionStorage.setItem(COI_SECTION_KEY, 'firm_search')
    sessionStorage.setItem(FIRM_SELECTED_KEY, firmId)
    if (fromCoi) sessionStorage.setItem(FIRM_RETURN_COI_KEY, fromCoi)
    window.scrollTo(0, 0)
  }

  // Drill-in from anywhere that names a COI — a mothership's roster, or either
  // overview panel. CoiSearch restores its selection from sessionStorage on
  // mount, so the route in is to pre-seed the selection key and then remount it
  // via navClickCount — the same shape the VFO portal uses to open a member's
  // profile from an overview screen. goToTab clears the sub-state first, which
  // is why every key is written after it.
  //
  // returnTo marks where the visit came from: it is what lets the COI's back
  // link go back there instead of dumping the admin in the COI Search list they
  // never opened. Only the mothership trip also has to remember WHICH firm.
  function openCoiProfile(memberNumber, { returnTo, mothershipNumber, firmId, liaisonId } = {}) {
    // Read BEFORE goToTab wipes it, for the same reason the mothership number
    // is passed in: a visit that began on the Tax Strategies tab has to come
    // back to the screen it began on, and that key IS the screen.
    const strategyScreen = returnTo === 'tax_strategies' ? sessionStorage.getItem(STRATEGY_SCREEN_KEY) : null
    goToTab('coi')
    setCoiSection('coi_search')
    sessionStorage.setItem(COI_SECTION_KEY, 'coi_search')
    sessionStorage.setItem(SELECTED_COI_KEY, memberNumber)
    if (returnTo) sessionStorage.setItem(COI_RETURN_TO_KEY, returnTo)
    if (returnTo === 'mothership_search' && mothershipNumber != null) {
      sessionStorage.setItem(SELECTED_MOTHERSHIP_KEY, String(mothershipNumber))
    }
    if (returnTo === 'firm' && firmId) sessionStorage.setItem(FIRM_SELECTED_KEY, firmId)
    if ((returnTo === 'liaison' || returnTo === 'liaison_client') && liaisonId) sessionStorage.setItem(LIAISON_SELECTED_KEY, liaisonId)
    if (strategyScreen) sessionStorage.setItem(STRATEGY_SCREEN_KEY, strategyScreen)
    window.scrollTo(0, 0)
  }

  // The receipt a provider-funded payment was one line of, opened from that
  // payment's detail screen. goToTab clears the sub-state, which is why the
  // screen key is written after it — the same order every drill-in uses.
  //
  // Handed out ONLY to an admin who may see the Tax Strategies tab: the receipt
  // lives on that tab, so for anybody else the link is a trip to a screen the
  // portal will not render, and the payment detail leaves it out entirely.
  function openReceipt(receiptId) {
    goToTab('tax_strategies')
    sessionStorage.setItem(STRATEGY_SCREEN_KEY, `receipt:${receiptId}`)
    window.scrollTo(0, 0)
  }

  // The same drill-in one level deeper: the COI opens on its Clients tab with
  // one client already selected, optionally on that client's Payments pane, and
  // optionally with one of those payments already open — the Client Overview's
  // rows are payments, so its names land on the payment, not just near it.
  // Every key stays put until an explicit navigation replaces or clears them —
  // goToTab above, a back link, or opening a different COI, client or payment.
  // goToTab has already cleared the payment key, so an unnamed paymentId leaves
  // the client on its list rather than on whatever was open last.
  function openClientProfile(memberNumber, clientId, { clientTab = 'client_profile', returnTo, paymentId, liaisonId } = {}) {
    openCoiProfile(memberNumber, { returnTo, liaisonId })
    sessionStorage.setItem(COI_FEATURE_TAB_KEY, 'clients')
    sessionStorage.setItem(SELECTED_CLIENT_KEY, String(clientId))
    sessionStorage.setItem(CLIENT_FEATURE_TAB_KEY, clientTab)
    if (paymentId != null) sessionStorage.setItem(SELECTED_PAYMENT_KEY, String(paymentId))
  }

  // The trip back out, to whichever origin the drill-in marked. For the
  // mothership the number is read BEFORE goToTab wipes it and written again
  // after, so MothershipSearch remounts straight back into the same firm's COI
  // list; the return marker is left cleared in every case, because the journey
  // it described is over.
  function returnToOrigin(returnTo) {
    if (returnTo === 'mothership_search') {
      const mothershipNumber = sessionStorage.getItem(SELECTED_MOTHERSHIP_KEY)
      goToTab('coi')
      setCoiSection('mothership_search')
      sessionStorage.setItem(COI_SECTION_KEY, 'mothership_search')
      if (mothershipNumber) sessionStorage.setItem(SELECTED_MOTHERSHIP_KEY, mothershipNumber)
    } else if (returnTo === 'firm') {
      // The firm the COI was opened from, read before goToTab wipes it.
      const firmId = sessionStorage.getItem(FIRM_SELECTED_KEY)
      goToTab('coi')
      setCoiSection('firm_search')
      sessionStorage.setItem(COI_SECTION_KEY, 'firm_search')
      if (firmId) sessionStorage.setItem(FIRM_SELECTED_KEY, firmId)
    } else if (returnTo === 'liaison' || returnTo === 'liaison_client') {
      // The liaison the COI or client was opened from, read before goToTab wipes it.
      const liaisonId = sessionStorage.getItem(LIAISON_SELECTED_KEY)
      goToTab('coi')
      setCoiSection('liaison_search')
      sessionStorage.setItem(COI_SECTION_KEY, 'liaison_search')
      if (liaisonId) sessionStorage.setItem(LIAISON_SELECTED_KEY, liaisonId)
      // A client was opened from the liaison's Clients tab, so it returns there.
      if (returnTo === 'liaison_client') sessionStorage.setItem(LIAISON_TAB_KEY, 'clients')
    } else if (returnTo === 'coi_overview' || returnTo === 'client_overview') {
      goToTab(returnTo)
    } else if (returnTo === 'tax_strategies') {
      // Same shape as the mothership above: the screen the visit began on is
      // read before goToTab clears it and written back after.
      const strategyScreen = sessionStorage.getItem(STRATEGY_SCREEN_KEY)
      goToTab('tax_strategies')
      if (strategyScreen) sessionStorage.setItem(STRATEGY_SCREEN_KEY, strategyScreen)
    } else if (returnTo === 'accounting') {
      selectAccountingSection('payments')
    } else if (returnTo === 'accounting_payouts') {
      selectAccountingSection('payouts')
    } else if (returnTo === 'accounting_by_hand') {
      selectAccountingSection('by_hand')
    }
    window.scrollTo(0, 0)
  }

  function selectAutomationSection(key) {
    goToTab('automation')
    setAutomationSection(key)
    sessionStorage.setItem(AUTOMATION_SECTION_KEY, key)
  }

  // A team member's profile, opened from a Payouts line (superadmins only: team
  // lines reach nobody else). goToTab clears the sub-state, so the person is
  // written after it, the order every drill-in uses.
  function openTeamMember(id) {
    selectAutomationSection('team')
    sessionStorage.setItem(TEAM_SELECTED_KEY, id)
    sessionStorage.setItem(TEAM_TAB_KEY, 'profile_details')
    window.scrollTo(0, 0)
  }

  function selectAccountingSection(key) {
    goToTab('accounting')
    setAccountingSection(key)
    sessionStorage.setItem(ACCOUNTING_SECTION_KEY, key)
  }

  // One inter-company request, from its bell. goToTab clears the sub-state, so the
  // request is written after it, the order every drill-in uses.
  function openIntercompany(id) {
    selectAccountingSection('intercompany')
    if (id) sessionStorage.setItem(INTERCOMPANY_SELECTED_KEY, id)
    window.scrollTo(0, 0)
  }

  const automationItems = withSuperadminItems(AUTOMATION_DROPDOWN_ITEMS, [{ key: 'payroll_report', label: 'Payroll Report' }], !!session?.is_superadmin)
  const accountingItems = withSuperadminItems(ACCOUNTING_DROPDOWN_ITEMS, [{ key: 'needs_attention', label: 'Needs Attention' }, { key: 'team_payroll', label: 'Team Payroll' }, { key: 'intercompany', label: 'VFOS IAG Inter-Company Transfer' }], !!session?.is_superadmin)

  // The narrow-window More menu flattens the whole secondary group into one
  // list, so its option keys are prefixed to say which handler they belong to.
  const moreDropdownItems = [
    ...(canSeeTab('coi_overview') ? [{ key: 'more_coi_overview', options: [{ key: '__coi_overview', label: 'COI Overview' }] }] : []),
    ...(canSeeTab('client_overview') ? [{ key: 'more_client_overview', options: [{ key: '__client_overview', label: 'Client Overview' }] }] : []),
    ...(canSeeTab('tax_strategies') ? [{ key: 'more_tax_strategies', options: [{ key: '__tax_strategies', label: 'Tax Strategies' }] }] : []),
    ...(canSeeTab('automation') ? [
      { key: 'more_auto_h', header: 'Automation & Config' },
      { key: 'more_auto', options: automationItems[0].options.map(o => ({ ...o, key: 'auto:' + o.key })) },
    ] : []),
    ...(canSeeTab('accounting') ? [
      { key: 'more_acct_h', header: 'Accounting' },
      { key: 'more_acct', options: accountingItems[0].options.map(o => ({ ...o, key: 'acct:' + o.key })) },
    ] : []),
  ]

  function selectMoreOption(key) {
    if (key === '__coi_overview') return goToTab('coi_overview')
    if (key === '__client_overview') return goToTab('client_overview')
    if (key === '__tax_strategies') return goToTab('tax_strategies')
    if (key.startsWith('auto:')) return selectAutomationSection(key.slice(5))
    if (key.startsWith('acct:')) return selectAccountingSection(key.slice(5))
  }

  if (!session) return null

  const headerStyle = {
    background: 'linear-gradient(90deg, #0F355A 0%, #1D64A8 100%)',
    padding: '0 24px 0 14px', display: 'flex', alignItems: 'center',
    justifyContent: 'space-between', height: '58px', position: 'sticky', top: 0, zIndex: 100,
    boxShadow: '0 2px 12px rgba(15,53,90,0.25)'
  }

  const anySecondary = SECONDARY_TABS.some(canSeeTab)
  const secondaryGroupStyle = { display: 'flex', alignItems: 'center', marginLeft: '10px', paddingLeft: '12px', borderLeft: '1px solid var(--wig-tint)' }
  const mutedTabStyle = (key) => ({
    padding: '14px 14px', background: 'transparent', border: 'none',
    borderBottom: activeTab === key ? '2px solid #1D64A8' : '2px solid transparent',
    color: activeTab === key ? '#1D64A8' : '#97a3ba', fontSize: '13px',
    fontWeight: activeTab === key ? '600' : '500', cursor: 'pointer',
    fontFamily: 'Inter, sans-serif', whiteSpace: 'nowrap'
  })

  // Rows do not carry status / coi_type yet — a missing status reads as Active.
  const isActive = m => (m.status || 'Active') !== 'Lost'

  return (
    <div style={{ minHeight: '100vh', background: 'var(--wig-page)', color: 'var(--wig-ink)', fontFamily: 'Inter, sans-serif' }}>
      <div style={headerStyle}>
        <WigLogo light height={30} onClick={backToWelcome} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* Every notification carries the three ids its target needs, so a
              click is the same drill-in the overview panels perform — the COI,
              then the client's Payments pane, then that payment. No returnTo:
              the bell is reachable from every screen, so there is no origin to
              go back to, and the payment's back link behaves like any other
              in-panel open. */}
          <NotificationBell
            onOpenPayment={n => openClientProfile(n.member_number, n.client_id, {
              clientTab: 'client_payments',
              paymentId: n.payment_id || undefined,
            })}
            onOpenCoi={memberNumber => openCoiProfile(memberNumber)}
            onOpenCoiOverview={() => goToTab('coi_overview')}
            onOpenCuratorReview={session.is_superadmin ? () => selectAutomationSection('payroll_report') : undefined}
            onOpenNeedsAttention={session.is_superadmin ? () => selectAccountingSection('needs_attention') : undefined}
            onOpenTeamMember={session.is_superadmin ? openTeamMember : undefined}
            onOpenIntercompany={session.is_superadmin ? openIntercompany : undefined}
          />
          <span style={{ fontSize: '14px', color: 'rgba(255,255,255,0.88)', fontWeight: 500, whiteSpace: 'nowrap', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{session.name}</span>
          <button onClick={() => { setShowSettings(true); setActiveTab(null) }}
            style={{ padding: '6px 16px', borderRadius: '99px', border: '1px solid rgba(255,255,255,0.32)', background: 'transparent', color: '#fff', fontSize: '13px', cursor: 'pointer' }}>
            Settings
          </button>
          <button onClick={signOut}
            style={{ padding: '6px 16px', borderRadius: '99px', border: '1px solid rgba(255,255,255,0.32)', background: 'transparent', color: '#fff', fontSize: '13px', cursor: 'pointer' }}>
            Sign Out
          </button>
        </div>
      </div>

      {showSettings && <AdminSettings session={session} />}

      {!showSettings && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid var(--wig-border)', padding: '0 24px', background: 'var(--wig-card)', boxShadow: '0 2px 8px rgba(20,45,95,0.04)' }}>
            <NavDropdown
              label="COI"
              items={navNarrow ? COI_DROPDOWN_ITEMS_FLAT : COI_DROPDOWN_ITEMS}
              onSelect={selectCoiSection}
              isActive={activeTab === 'coi'}
            />

            {/* Secondary tabs — muted, access-gated, behind a faint divider. On
                narrow screens they collapse into one More menu so nothing falls
                off the side. */}
            {anySecondary && navNarrow && (
              <div style={secondaryGroupStyle}>
                <NavDropdown
                  label="More" muted
                  items={moreDropdownItems}
                  onSelect={selectMoreOption}
                  isActive={SECONDARY_TABS.includes(activeTab)}
                />
              </div>
            )}
            {anySecondary && !navNarrow && (
              <div style={secondaryGroupStyle}>
                {canSeeTab('coi_overview') && (
                  <button onClick={() => goToTab('coi_overview')} style={mutedTabStyle('coi_overview')}>COI Overview</button>
                )}
                {canSeeTab('client_overview') && (
                  <button onClick={() => goToTab('client_overview')} style={mutedTabStyle('client_overview')}>Client Overview</button>
                )}
                {canSeeTab('tax_strategies') && (
                  <button onClick={() => goToTab('tax_strategies')} style={mutedTabStyle('tax_strategies')}>Tax Strategies</button>
                )}
                {canSeeTab('automation') && (
                  <NavDropdown
                    label="Automation & Config" muted
                    items={automationItems}
                    onSelect={selectAutomationSection}
                    isActive={activeTab === 'automation'}
                  />
                )}
                {canSeeTab('accounting') && (
                  <NavDropdown
                    label="Accounting" muted
                    items={accountingItems}
                    onSelect={selectAccountingSection}
                    isActive={activeTab === 'accounting'}
                  />
                )}
              </div>
            )}
          </div>

          <div style={{ flex: 1 }}>
            {loadError && (
              <div style={{ maxWidth: '980px', margin: '20px auto 0', padding: '0 24px' }}>
                <div style={{ background: 'rgba(217,48,37,0.10)', border: '1px solid rgba(217,48,37,0.32)', borderRadius: '12px', padding: '14px 16px' }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#d93025', marginBottom: '6px' }}>We couldn't load your portal</div>
                  <div style={{ fontSize: '13px', color: 'var(--wig-ink)', wordBreak: 'break-word' }}>{loadError}</div>
                  <div style={{ fontSize: '13px', color: 'var(--wig-muted)', marginTop: '6px' }}>Please refresh the page — if this keeps happening, contact your IAG team.</div>
                </div>
              </div>
            )}

            {!activeTab && (
              <div style={{ textAlign: 'center', padding: '60px 24px 0' }}>
                <p style={{ fontSize: '12px', color: '#EE6A33', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '2.5px', marginBottom: '10px' }}>Welcome back</p>
                <p style={{ fontFamily: 'Inter, sans-serif', fontWeight: 800, letterSpacing: '-0.02em', fontSize: '38px', color: 'var(--wig-heading)', margin: 0 }}>{session.name}</p>
                <div style={{ width: '46px', height: '4px', borderRadius: '99px', background: '#EE6A33', margin: '18px auto 0' }} />
                {!loading && (() => {
                  const cards = [
                    { label: 'Active COIs', value: members.filter(isActive).length },
                    { label: 'Active Advisors', value: members.filter(m => m.coi_type === 'Advisor' && isActive(m)).length },
                    { label: 'Active Accountants', value: members.filter(m => m.coi_type === 'Accountant' && isActive(m)).length },
                  ]
                  return (
                    <div style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '40px' }}>
                      {cards.map(c => (
                        <button key={c.label} onClick={() => selectCoiSection('coi_search')} style={{ width: '170px', padding: '20px 14px 16px', background: 'var(--wig-card)', border: '1px solid var(--wig-border-soft)', borderRadius: '16px', boxShadow: 'var(--wig-shadow-card)', cursor: 'pointer', fontFamily: 'Inter, sans-serif' }}>
                          <div style={{ fontSize: '30px', fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--wig-heading)', lineHeight: 1 }}>{c.value}</div>
                          <div style={{ fontSize: '10.5px', fontWeight: 700, letterSpacing: '0.9px', color: 'var(--wig-muted)', textTransform: 'uppercase', marginTop: '9px' }}>{c.label}</div>
                        </button>
                      ))}
                    </div>
                  )
                })()}
              </div>
            )}

            {activeTab === 'coi' && (
              // The KPI page runs wider than the list + form so its breakdown
              // and donut sit side by side.
              <div style={{ maxWidth: coiSection === 'coi_kpis' || coiSection === 'mothership_kpis' ? '1180px' : '900px', margin: '0 auto', padding: '24px' }}>
                {/* The roster feeds every section under this tab, and the COI
                    list is the one it opens on — so the wait is drawn as that
                    list, toolbar included. */}
                {loading ? (
                  <DirectoryListSkeleton />
                ) : (
                  <>
                    {coiSection === 'coi_search' && <CoiSearch key={`coi_search-${navClickCount}`} members={members} onDataChange={reload} onReturnToOrigin={returnToOrigin} onOpenReceipt={canSeeTab('tax_strategies') ? openReceipt : undefined} onOpenFirm={(firmId, memberNumber) => openFirm(firmId, { fromCoi: memberNumber })} onOpenLiaison={openLiaison} onOpenClient={(memberNumber, clientId) => openClientProfile(memberNumber, clientId)} />}
                    {coiSection === 'liaison_search' && <LiaisonsPanel key={`liaison_search-${navClickCount}`} members={members} onOpenCoi={(mn, liaisonId) => openCoiProfile(mn, { returnTo: 'liaison', liaisonId })} onOpenClient={(mn, clientId, liaisonId) => openClientProfile(mn, clientId, { returnTo: 'liaison_client', liaisonId })} onReturn={returnFromLiaison} />}
                    {coiSection === 'firm_search' && <FirmsPanel key={`firm_search-${navClickCount}`} onDataChange={reload} onOpenCoi={(mn, firmId) => openCoiProfile(mn, { returnTo: 'firm', firmId })} onReturnToCoi={(mn) => openCoiProfile(mn)} />}
                    {coiSection === 'coi_kpis' && <CoiKpis members={members} />}
                    {coiSection === 'add_coi' && <AddCoi members={members} onDataChange={reload} />}
                    {coiSection === 'add_mothership' && <AddMothership />}
                    {coiSection === 'mothership_search' && <MothershipSearch key={`mothership_search-${navClickCount}`} members={members} onOpenCoi={openCoiProfile} onOpenFirm={firmId => openFirm(firmId)} />}
                    {coiSection === 'mothership_kpis' && <MothershipKpis />}
                  </>
                )}
              </div>
            )}

            {SECONDARY_TABS.includes(activeTab) && canSeeTab(activeTab) && (
              // The three grid panels run wider than the editors beside them,
              // the same way the COI tab widens for its KPI pages.
              <div style={{ maxWidth: WIDE_TABS.includes(activeTab) ? '1180px' : '1000px', margin: '0 auto', padding: '24px' }}>
                {activeTab === 'coi_overview' && (
                  <CoiOverviewPanel
                    onOpenCoi={(n, opts) => openCoiProfile(n, opts)}
                    onOpenClient={(n, id, opts) => openClientProfile(n, id, opts)}
                  />
                )}
                {activeTab === 'client_overview' && (
                  <ClientOverviewPanel
                    onOpenCoi={(n, opts) => openCoiProfile(n, opts)}
                    onOpenClient={(n, id, opts) => openClientProfile(n, id, opts)}
                  />
                )}
                {/* Remounted on every nav click, like the COI panels, so it
                    re-reads its screen key rather than staying on whatever was
                    open last. */}
                {activeTab === 'tax_strategies' && (
                  <TaxStrategiesPanel
                    key={`tax_strategies-${navClickCount}`}
                    members={members}
                    onOpenCoi={(n, opts) => openCoiProfile(n, opts)}
                    onOpenClient={(n, id, opts) => openClientProfile(n, id, opts)}
                  />
                )}
                {activeTab === 'automation' && automationSection === 'email_templates' && <EmailTemplatesPanel />}
                {activeTab === 'automation' && automationSection === 'notification_editor' && <NotificationEditorPanel />}
                {activeTab === 'automation' && automationSection === 'payment_methods' && <PaymentMethodsPanel key={`payment_methods-${navClickCount}`} />}
                {activeTab === 'automation' && automationSection === 'payees' && <PayeesPanel key={`payees-${navClickCount}`} />}
                {activeTab === 'automation' && automationSection === 'team' && <TeamPanel key={`team-${navClickCount}`} canEdit={!!session.is_superadmin} />}
                {activeTab === 'automation' && automationSection === 'team_rates' && <TeamRatesPanel key={`team_rates-${navClickCount}`} canEdit={!!session.is_superadmin} />}
                {activeTab === 'automation' && automationSection === 'payout_schedule' && <PayoutSchedulePanel key={`payout_schedule-${navClickCount}`} />}
                {activeTab === 'automation' && automationSection === 'payroll_report' && session.is_superadmin && <PayrollReportPanel key={`payroll_report-${navClickCount}`} onOpenCoi={memberNumber => openCoiProfile(memberNumber)} />}
                {activeTab === 'accounting' && accountingSection === 'team_payroll' && session.is_superadmin && (
                  <TeamPayrollPanel key={`team_payroll-${navClickCount}`} onSelectSection={selectAccountingSection} />
                )}
                {activeTab === 'accounting' && accountingSection === 'needs_attention' && session.is_superadmin && (
                  <NeedsAttentionPanel key={`needs_attention-${navClickCount}`} onSelectSection={selectAccountingSection} onOpenTeamMember={openTeamMember} />
                )}
                {activeTab === 'accounting' && accountingSection === 'intercompany' && session.is_superadmin && (
                  <IntercompanyPanel key={`intercompany-${navClickCount}`} onSelectSection={selectAccountingSection} />
                )}
                {activeTab === 'accounting' && accountingSection === 'payouts' && (
                  <PayoutsPanel
                    key={`payouts-${navClickCount}`}
                    onSelectSection={selectAccountingSection}
                    onOpenCoi={(n, opts) => openCoiProfile(n, opts)}
                    onOpenClient={(n, id, opts) => openClientProfile(n, id, opts)}
                    onOpenReceipt={canSeeTab('tax_strategies') ? openReceipt : undefined}
                    onOpenTeamMember={session.is_superadmin ? openTeamMember : undefined}
                  />
                )}
                {activeTab === 'accounting' && accountingSection === 'by_hand' && (
                  <PaidByHandPanel
                    key={`by_hand-${navClickCount}`}
                    onSelectSection={selectAccountingSection}
                    onOpenCoi={(n, opts) => openCoiProfile(n, opts)}
                    onOpenClient={(n, id, opts) => openClientProfile(n, id, opts)}
                    onOpenReceipt={canSeeTab('tax_strategies') ? openReceipt : undefined}
                  />
                )}
                {activeTab === 'accounting' && !['payouts', 'by_hand'].includes(accountingSection) && !(['team_payroll', 'needs_attention', 'intercompany'].includes(accountingSection) && session.is_superadmin) && (
                  <AccountingPaymentsPanel
                    key={`payments-${navClickCount}`}
                    onSelectSection={selectAccountingSection}
                    onOpenCoi={(n, opts) => openCoiProfile(n, opts)}
                    onOpenClient={(n, id, opts) => openClientProfile(n, id, opts)}
                    onOpenReceipt={canSeeTab('tax_strategies') ? openReceipt : undefined}
                  />
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
