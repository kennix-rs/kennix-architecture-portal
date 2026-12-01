import { ChevronRight } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { EstimateBadge } from '../components/arch'
import { Card, EmptyState, PageHeader } from '../components/ui'
import { useData } from '../contexts/DataContext'
import { needsQuotation } from '../lib/rules'
import { formatDate, formatINR } from '../lib/utils'
import type { Estimate } from '../types'

const VIEWS = [
  { key: 'all', label: 'All estimates', test: () => true },
  { key: 'to-quote', label: 'Quotation to upload', test: needsQuotation },
  { key: 'with-sales', label: 'With Sales', test: (estimate: Estimate) => !!estimate.quotation },
] as const

/** Interested customers from Sales: the architect takes the requirements and uploads the rough quotation. */
export function EstimatesPage() {
  const { estimates, users } = useData()
  const [params, setParams] = useSearchParams()
  const view = VIEWS.find(item => item.key === params.get('view')) ?? VIEWS[0]
  const rows = estimates.filter(view.test)
  const ownerName = (id: string) => users.find(item => item.id === id)?.name ?? id
  return <>
    <PageHeader eyebrow="Before the token" title="Estimates" description="Customers Sales marked interested. On the requirement call with the customer and Sales, fill in the Client Requirement (checklist A–I), then upload the rough quotation: the actual price may vary ±20%. Sales shares it and negotiates; once the token is paid the journey becomes a project here."/>
    <div className="tabs-list mb-4" role="tablist" aria-label="Estimate views">
      {VIEWS.map(item => <button key={item.key} role="tab" aria-selected={item.key === view.key} data-state={item.key === view.key ? 'active' : 'inactive'} className="tab-trigger" onClick={() => setParams(item.key === 'all' ? {} : { view: item.key }, { replace: true })}>
        {item.label} <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-600">{estimates.filter(item.test).length}</span>
      </button>)}
    </div>
    <Card>
      <div className="table-wrap"><table className="data-table">
        <thead><tr><th>Customer</th><th>Journey</th><th>Package</th><th>Requirement call</th><th>Quotation</th><th>Status</th><th>Architect</th><th/></tr></thead>
        <tbody>{rows.map(estimate => <tr key={estimate.journeyId}>
          <td><strong className="block text-slate-800">{estimate.customer.name}</strong><span className="text-[10px] text-slate-500">{estimate.customer.city} · Sales: {estimate.salesOwner}</span></td>
          <td><Link to={`/estimates/${estimate.journeyId}`}>{estimate.journeyId}</Link><span className="mt-0.5 block text-[10px] text-slate-500">{estimate.salesReference}</span></td>
          <td>{estimate.sales.packageType}<span className="block text-[10px] text-slate-500">{estimate.sales.propertyType} · {estimate.sales.approxBuiltArea}</span></td>
          <td>{estimate.requirementCall.done ? <span className="text-green-700">Done {formatDate(estimate.requirementCall.done.at, false)}</span> : formatDate(estimate.requirementCall.at)}</td>
          <td>{estimate.quotation ? <><strong className="block text-slate-800">{formatINR(estimate.quotation.amount)}</strong><span className="text-[10px] text-slate-500">{estimate.quotation.number}</span></> : <span className="text-slate-400">—</span>}</td>
          <td><EstimateBadge estimate={estimate}/></td>
          <td>{ownerName(estimate.architectId)}</td>
          <td><Link to={`/estimates/${estimate.journeyId}`} className="btn btn-ghost btn-icon" aria-label={`Open ${estimate.customer.name}`}><ChevronRight size={16}/></Link></td>
        </tr>)}</tbody>
      </table></div>
      {rows.length === 0 && <EmptyState title="Nothing here" description="Change the tab to see more estimates."/>}
    </Card>
  </>
}
