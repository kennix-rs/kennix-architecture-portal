import { AlertTriangle, BellRing, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PHASES, REJECTION_REMINDER_HOURS, type RejectedCase } from '../lib/rules'
import { formatDate } from '../lib/utils'
import { Badge } from './ui'

const phaseOf = (item: RejectedCase) => PHASES.find(phase => phase.checkpoint === item.checkpoint)!

/** How long a rejected case has been open, red once past the reminder interval. */
export function OpenFor({ item }: { item: RejectedCase }) {
  return <Badge tone={item.overdue ? 'red' : 'amber'}>{item.hours < 1 ? 'Under an hour' : `${item.hours} h open`}{item.overdue ? ' · overdue' : ''}</Badge>
}

/** The rejected cases as rows: customer, checkpoint, what they asked, how long it's been open. */
export function RejectedCaseRows({ cases, ownerName }: { cases: RejectedCase[]; ownerName: (id: string) => string }) {
  return <div className="divide-y divide-red-100">{cases.map(item => {
    const phase = phaseOf(item)
    return <Link key={item.project.journeyId} to={`/projects/${item.project.journeyId}?tab=stages#rejected-case`} className="flex items-center gap-3 px-4 py-3 hover:bg-red-50/60">
      <div className="min-w-0 flex-1">
        <strong className="block text-sm text-slate-900">{item.project.customer.name} <span className="text-[11px] font-medium text-slate-500">· {item.project.reference}</span></strong>
        <span className="mt-0.5 block text-xs text-slate-600">{phase.label}: {phase.title} · {ownerName(item.project.architectId)}</span>
        <span className="mt-1 block text-xs text-red-800">“{item.rejection.reason}” <span className="text-slate-500">({item.rejection.mode}, {formatDate(item.rejection.at)}{item.rejection.ticket ? `, ${item.rejection.ticket}` : ''})</span></span>
      </div>
      <OpenFor item={item}/>
      <ChevronRight size={16} className="shrink-0 text-slate-400"/>
    </Link>
  })}</div>
}

/**
 * On every page while a case is open (CRM corrections 2, item 15). There is no close button: it goes
 * away only when the architect re-submits the revised version.
 */
export function RejectedCasesBanner({ cases }: { cases: RejectedCase[] }) {
  if (!cases.length) return null
  const overdue = cases.filter(item => item.overdue).length
  const first = cases[0]
  return <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-900 sm:px-6">
    <AlertTriangle size={16} className="shrink-0 text-red-600"/>
    <strong>{cases.length === 1 ? `${first.project.customer.name} asked for changes` : `${cases.length} customers asked for changes`}{overdue ? ` · ${overdue} overdue` : ''}</strong>
    <span className="flex items-center gap-1 text-red-800"><BellRing size={13}/>Re-submit the revised version; reminders every {REJECTION_REMINDER_HOURS} working hours until then.</span>
    <Link to={cases.length === 1 ? `/projects/${first.project.journeyId}?tab=stages#rejected-case` : '/approvals?view=rejected'} className="ml-auto font-bold text-red-700 underline underline-offset-2">{cases.length === 1 ? 'Open the project' : 'See rejected cases'}</Link>
  </div>
}
