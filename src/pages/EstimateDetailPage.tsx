import { ArrowLeft, CheckCircle2, ClipboardList, FileText, Phone, Upload, UserRoundCog } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { EstimateBadge, Fact, FileName, Missing } from '../components/arch'
import { answeredCount, ChecklistSummary } from '../components/Checklist'
import { ReassignDialog } from '../components/ReassignDialog'
import { PricingCard } from '../components/PricingCard'
import { CustomerCard, SalesBriefCard } from '../components/SalesBrief'
import { Badge, Button, Card, Field } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { CHECKLIST_ITEMS, requirementsMissing } from '../lib/checklist'
import { quotationMissing } from '../lib/rules'
import { canManage, formatDate, formatINR, parseAmount } from '../lib/utils'
import { architectureService } from '../services/architectureService'

export function EstimateDetailPage() {
  const { journeyId } = useParams()
  const { user } = useAuth()
  const { state, estimates, users, run } = useData()
  const estimate = estimates.find(item => item.journeyId === journeyId)
  const [number, setNumber] = useState(`QT-${(journeyId ?? '').slice(-6)}`)
  const [amount, setAmount] = useState('')
  const [fileName, setFileName] = useState('')
  const [notes, setNotes] = useState('')
  const [reassignOpen, setReassignOpen] = useState(false)
  if (!user || !state) return null
  if (!estimate) return <Navigate to="/estimates" replace/>
  const architect = users.find(item => item.id === estimate.architectId)?.name ?? estimate.architectId
  const quote = estimate.quotation
  const missing = quotationMissing({ number, amount: parseAmount(amount), fileName }, estimate)
  const answered = answeredCount(estimate.requirements)
  const requiredLeft = requirementsMissing(estimate.requirements).length

  return <>
    <Link to="/estimates" className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"><ArrowLeft size={14}/> Estimates</Link>
    <Card className="mb-5 overflow-hidden">
      <div className="bg-gradient-to-r from-[#10243e] to-[#17395f] p-5 text-white sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap gap-2"><Badge tone="teal">{estimate.salesReference}</Badge><EstimateBadge estimate={estimate}/><Badge tone="slate">Sales: {estimate.salesStage}</Badge></div>
            <h1 className="mt-3 text-2xl font-bold">{estimate.customer.name}</h1>
            <p className="mt-1 text-sm text-slate-300">{estimate.journeyId} · {estimate.customer.mobile} · {estimate.customer.location}, {estimate.customer.city}</p>
          </div>
          {canManage(user.role) && <Button variant="secondary" onClick={() => setReassignOpen(true)}><UserRoundCog size={15}/> Reassign</Button>}
        </div>
        <dl className="mt-5 grid gap-4 border-t border-white/10 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4 [&_dd]:text-white [&_dt]:text-slate-400">
          <Fact label="Architect" value={architect}/>
          <Fact label="Sales executive" value={estimate.salesOwner}/>
          <Fact label="Interested since" value={formatDate(estimate.interestedAt, false)}/>
          <Fact label="Package" value={`${estimate.sales.packageType} · ${estimate.sales.approxBuiltArea}`}/>
        </dl>
      </div>
    </Card>

    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Phone size={16} className="text-teal-600"/> Requirement call</h2>
          <p className="mt-1 text-xs text-slate-500">With the customer, you and {estimate.salesOwner}, fixed by Sales for {formatDate(estimate.requirementCall.at)}</p>
          {estimate.requirementCall.done
            ? <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-green-900">
              <strong className="flex items-center gap-1.5"><CheckCircle2 size={14}/> Client requirement submitted {formatDate(estimate.requirementCall.done.at)} · {estimate.requirementCall.done.by}</strong>
              <p className="mt-1 leading-5">{answered} of {CHECKLIST_ITEMS.length} checklist items answered. It is kept below on this page.</p>
            </div>
            : <p className="mt-4 text-xs leading-5 text-slate-600">On the call, fill in the client requirement: the full checklist, sections A to I (basic details, land, family and lifestyle, building and floors, design, Vastu, parking, electrical and plumbing, budget and materials). {estimate.requirementsSavedAt ? `Draft saved ${formatDate(estimate.requirementsSavedAt)}: ${answered} of ${CHECKLIST_ITEMS.length} answered, ${requiredLeft} required left.` : 'What Sales recorded is already filled in.'}</p>}
          <Link to="requirements" className={`btn mt-4 ${estimate.requirementCall.done ? 'btn-secondary' : 'btn-primary'}`}><ClipboardList size={15}/> {estimate.requirementCall.done ? 'Edit client requirement' : 'Client Requirement'}</Link>
        </Card>
        {estimate.requirementCall.done && <Card>
          <div className="section-title"><div><h2>Client requirement</h2><p>Submitted on the requirement call · {answered} of {CHECKLIST_ITEMS.length} answered</p></div></div>
          <ChecklistSummary answers={estimate.requirements}/>
        </Card>}
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><FileText size={16} className="text-teal-600"/> Rough quotation</h2>
          {quote ? <>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Fact label="Quotation" value={quote.number}/><Fact label="Amount (actual may vary ±20%)" value={formatINR(quote.amount)}/>
              <Fact label="Attachment" value={<FileName name={quote.fileName}/>}/><Fact label="Uploaded" value={`${quote.uploadedBy}, ${formatDate(quote.uploadedAt)}`}/>
              <Fact label="Shared with the customer" value={estimate.shared ? `By ${estimate.shared.by} on WhatsApp, ${formatDate(estimate.shared.at)}` : 'Not yet: Sales shares it from the Sales CRM'}/>
              <Fact label="Sales stage" value={estimate.salesStage}/>
            </dl>
            {quote.notes && <p className="mt-3 text-xs text-slate-600">{quote.notes}</p>}
            <p className="mt-4 rounded-lg bg-teal-50 p-3 text-[11px] leading-5 text-teal-900">{estimate.salesStage === 'Closed'
              ? 'The customer accepted the quotation. When Sales records the token payment, this journey becomes a project here, starting with the handover call.'
              : estimate.shared ? 'Sales is negotiating with the customer, who also sees the quotation in the KENNIX Client Portal.' : 'Sales shares it with the customer on WhatsApp; that moves the journey to Under Negotiation.'}</p>
          </> : <div className="mt-4 space-y-3">
            <p className="text-xs leading-5 text-slate-600">After the client requirement is submitted, upload the detailed quotation as an attachment. It is a rough estimate: the actual price may vary ±20%. Sales shares it with the customer.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Quotation number" required><input value={number} onChange={event => setNumber(event.target.value)}/></Field>
              <Field label="Amount (₹)" required><input inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value)} placeholder="e.g. 21500000"/></Field>
            </div>
            <Field label="Detailed quotation (attachment)" required hint={fileName || 'PDF; the preview keeps the file name only.'}><input type="file" accept="application/pdf,image/*" onChange={event => setFileName(event.target.files?.[0]?.name ?? '')}/></Field>
            <Field label="Notes for Sales"><textarea value={notes} onChange={event => setNotes(event.target.value)} placeholder="What the quotation covers and assumes"/></Field>
            <Missing items={missing}/>
            <Button onClick={() => run(() => architectureService.uploadQuotation(estimate.journeyId, { number, amount: parseAmount(amount), fileName, notes }, user), 'Quotation uploaded for Sales')}><Upload size={15}/> Upload quotation</Button>
          </div>}
        </Card>
      </div>
      <div className="space-y-5">
        <SalesBriefCard brief={estimate.sales} owner={estimate.salesOwner}/>
        <PricingCard lead={estimate} readOnly={false}/>
        <CustomerCard customer={estimate.customer}/>
        <Card><div className="section-title"><div><h2>Activity</h2></div></div><div className="timeline p-5">{estimate.activities.map(item => <div key={item.id} className="timeline-item"><strong className="text-xs text-slate-900">{item.type}</strong><p className="mt-0.5 text-xs text-slate-600">{item.description}</p><span className="text-[10px] text-slate-400">{item.actor} · {formatDate(item.createdAt)}</span></div>)}</div></Card>
      </div>
    </div>
    {reassignOpen && <ReassignDialog kind="estimate" journeyId={estimate.journeyId} architectId={estimate.architectId} open={reassignOpen} onOpenChange={setReassignOpen}/>}
  </>
}
