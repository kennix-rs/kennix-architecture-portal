import { AlertTriangle, BadgeIndianRupee, BadgePercent, ChevronRight, ClipboardCheck, FileSpreadsheet, Handshake, PencilRuler } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EstimateBadge, StageBadge } from '../components/arch'
import { Card, EmptyState, PageHeader, StatCard } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { awaitingSignOff, canSignOff, currentPhase, needsQuotation, paymentSummary, phaseOpenedAt, PIPELINE_GROUPS, REJECTION_REMINDER_HOURS, rejectedCases } from '../lib/rules'
import { RejectedCaseRows } from '../components/RejectedCases'
import { canDecideDiscount, describeDiscount } from '../lib/pricing'
import { daysBetween, formatDate, formatINR, now } from '../lib/utils'

export function HomePage() {
  const { user } = useAuth()
  const { estimates, projects, users } = useData()
  if (!user) return null
  const active = projects.filter(project => !project.handedOver)
  const toQuote = estimates.filter(needsQuotation)
  const awaiting = active.filter(project => {
    const checkpoint = awaitingSignOff(project)
    return checkpoint && (user.role === 'architect' ? project.architectId === user.id : canSignOff(user, project, checkpoint, users))
  })
  const rejected = rejectedCases(projects, user)
  // Discounts this Team Lead or the Head decides (CRM corrections 2, item 16).
  const toApprove = estimates.flatMap(estimate => (estimate.pricing?.discounts ?? []).filter(item => canDecideDiscount(user, item, users)).map(discount => ({ estimate, discount })))
  const paymentsDue = active.filter(project => currentPhase(project)?.id === 'p12')
  const handedOver = projects.filter(project => project.handedOver)
  const byGroup = PIPELINE_GROUPS.map(group => ({ group, count: active.filter(project => currentPhase(project)?.group === group).length }))
  const max = Math.max(1, ...byGroup.map(item => item.count))
  const attention = [...active].sort((a, b) => phaseOpenedAt(a).localeCompare(phaseOpenedAt(b))).slice(0, 8)
  const ownerName = (id: string) => users.find(item => item.id === id)?.name ?? id
  const greeting = now().getHours() < 12 ? 'Good morning' : now().getHours() < 17 ? 'Good afternoon' : 'Good evening'

  return <>
    <PageHeader eyebrow={`${greeting}, ${user.name.split(' ')[0]}`} title={user.role === 'architect' ? 'Your design desk' : 'Architecture overview'}
      description={`${active.length} active projects · ${estimates.length} estimates · ${formatDate(now().toISOString(), false)}`}
      actions={<Link className="btn btn-primary" to="/projects"><PencilRuler size={16}/> Open projects</Link>}/>

    {rejected.length > 0 && <Card className="mb-5 overflow-hidden border-red-300 ring-1 ring-red-200">
      <div className="flex flex-wrap items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-3">
        <AlertTriangle size={18} className="text-red-600"/>
        <div className="flex-1"><h2 className="text-sm font-bold text-red-900">Rejected by the customer: act now</h2><p className="text-xs text-red-800">Make the changes and re-submit for approval. Reminders every {REJECTION_REMINDER_HOURS} working hours until then.</p></div>
        <Link to="/approvals?view=rejected" className="text-xs font-bold text-red-700">All rejected cases</Link>
      </div>
      <RejectedCaseRows cases={rejected} ownerName={ownerName}/>
    </Card>}

    {toApprove.length > 0 && <Card className="mb-5 overflow-hidden border-amber-300">
      <div className="section-title bg-amber-50"><div><h2 className="flex items-center gap-2"><BadgePercent size={16} className="text-amber-700"/> Discounts to approve</h2><p>The price shows without them until you decide</p></div></div>
      {toApprove.map(({ estimate, discount }) => <Link key={discount.id} to={`/estimates/${estimate.journeyId}`} className="metric-row hover:bg-slate-50">
        <div><strong className="block text-sm text-slate-900">{estimate.customer.name} · {describeDiscount(discount)}</strong><span className="mt-0.5 block text-xs text-slate-500">{discount.requestedBy}, {formatDate(discount.requestedAt)}: {discount.reason}</span></div>
        <ChevronRight size={16} className="shrink-0 text-slate-400"/>
      </Link>)}
    </Card>}

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Link className="stat-link" to="/estimates?view=to-quote"><StatCard label="Quotations to upload" value={toQuote.length} detail="Interested customers for Sales" icon={<FileSpreadsheet size={20}/>} tone="gold"/></Link>
      <Link className="stat-link" to="/projects"><StatCard label="Active projects" value={active.length} detail="From handover to PM handover" icon={<PencilRuler size={20}/>} tone="teal"/></Link>
      <Link className="stat-link" to="/approvals"><StatCard label={user.role === 'architect' ? 'Waiting for sign-off' : 'To sign off'} value={awaiting.length} detail="Approval checkpoints" icon={<ClipboardCheck size={20}/>} tone="navy"/></Link>
      <Link className="stat-link" to="/projects?phase=p12"><StatCard label="Initial payment due" value={paymentsDue.length} detail={paymentsDue.length ? `${formatINR(paymentsDue.reduce((total, project) => total + paymentSummary(project).balance, 0))} to collect` : '20% after the agreement'} icon={<BadgeIndianRupee size={20}/>} tone="red"/></Link>
      <Link className="stat-link" to="/projects?view=handed-over"><StatCard label="Handed over to PM" value={handedOver.length} detail="Read-only here" icon={<Handshake size={20}/>} tone="teal"/></Link>
    </div>

    <div className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
      <Card>
        <div className="section-title"><div><h2>Longest in their stage</h2><p>Active projects, oldest stage first</p></div><Link to="/projects" className="text-xs font-bold text-teal-700">All projects</Link></div>
        {attention.length === 0 ? <EmptyState title="No active projects" description="Projects arrive from Sales once the customer pays the token."/> : attention.map(project => {
          const phase = currentPhase(project)
          return <Link key={project.journeyId} to={`/projects/${project.journeyId}`} className="metric-row hover:bg-slate-50">
            <div><strong className="block text-sm text-slate-900">{project.customer.name}</strong><span className="mt-0.5 block text-xs text-slate-500">{phase?.label}: {phase?.title} · {ownerName(project.architectId)}</span></div>
            <span className="hidden text-right text-xs font-semibold text-slate-500 sm:block">{daysBetween(phaseOpenedAt(project))} days</span>
            <StageBadge project={project}/>
            <ChevronRight size={16} className="shrink-0 text-slate-400"/>
          </Link>
        })}
      </Card>
      <Card>
        <div className="section-title"><div><h2>Projects by stage</h2><p>{active.length} active</p></div><Link to="/pipeline" className="text-xs font-bold text-teal-700">Open pipeline</Link></div>
        <div className="space-y-2.5 p-4">
          {byGroup.map(({ group, count }) => <Link key={group} to={`/projects?group=${encodeURIComponent(group)}`} className="block rounded-md px-1 py-0.5 hover:bg-slate-50">
            <div className="flex justify-between text-xs"><span className="font-semibold text-slate-700">{group}</span><span className="font-bold text-slate-900">{count}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-teal-500" style={{ width: `${(count / max) * 100}%` }}/></div>
          </Link>)}
          <Link to="/projects?view=handed-over" className="mt-1 flex justify-between rounded-md border-t border-slate-100 px-1 pt-2.5 text-xs hover:bg-slate-50"><span className="font-semibold text-green-700">Handed over to Project Management</span><span className="font-bold text-slate-900">{handedOver.length}</span></Link>
        </div>
      </Card>
    </div>

    <Card className="mt-5">
      <div className="section-title"><div><h2>Estimates for Sales</h2><p>Interested customers: the client requirement on the call, then the rough quotation (±20%)</p></div><Link to="/estimates" className="text-xs font-bold text-teal-700">All estimates</Link></div>
      {estimates.length === 0 ? <EmptyState title="No estimates" description="Sales sends customers here once they are interested."/> : <div className="table-wrap"><table className="data-table">
        <thead><tr><th>Customer</th><th>Package</th><th>Requirement call</th><th>Status</th><th>Sales</th><th/></tr></thead>
        <tbody>{estimates.map(estimate => <tr key={estimate.journeyId}>
          <td><strong className="block text-slate-800">{estimate.customer.name}</strong><span className="text-[10px] text-slate-500">{estimate.journeyId} · {estimate.customer.city}</span></td>
          <td>{estimate.sales.packageType} · {estimate.sales.approxBuiltArea}</td>
          <td>{estimate.requirementCall.done ? `Done ${formatDate(estimate.requirementCall.done.at, false)}` : formatDate(estimate.requirementCall.at)}</td>
          <td><EstimateBadge estimate={estimate}/></td>
          <td>{estimate.salesOwner}</td>
          <td><Link to={`/estimates/${estimate.journeyId}`}>Open</Link></td>
        </tr>)}</tbody>
      </table></div>}
    </Card>
  </>
}
