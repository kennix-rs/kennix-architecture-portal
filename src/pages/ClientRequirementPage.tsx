import { ArrowLeft, CheckCircle2, Save } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Missing } from '../components/arch'
import { answeredCount, ChecklistSections, SectionChips } from '../components/Checklist'
import { Badge, Button, Card } from '../components/ui'
import { useAuth } from '../contexts/AuthContext'
import { useData } from '../contexts/DataContext'
import { CHECKLIST_ITEMS, requirementsMissing } from '../lib/checklist'
import { requirementsFromSales } from '../lib/rules'
import { formatDate } from '../lib/utils'
import { architectureService } from '../services/architectureService'
import type { Estimate } from '../types'

/**
 * The Client Requirement form of an estimate: the whole requirement checklist (sections A–I), filled
 * in on the requirement call. Submitting it marks the call done and keeps it on the client page.
 */
export function ClientRequirementPage() {
  const { journeyId } = useParams()
  const { state, estimates } = useData()
  if (!state) return null
  const estimate = estimates.find(item => item.journeyId === journeyId)
  if (!estimate) return <Navigate to="/estimates" replace/>
  return <ClientRequirementForm key={estimate.journeyId} estimate={estimate}/>
}

function ClientRequirementForm({ estimate }: { estimate: Estimate }) {
  const { user } = useAuth()
  const { run } = useData()
  const navigate = useNavigate()
  const fromSales = requirementsFromSales(estimate)
  const [answers, setAnswers] = useState<Record<string, string>>(() => ({ ...fromSales, ...estimate.requirements }))
  if (!user) return null
  const submitted = estimate.requirementCall.done
  const missing = requirementsMissing(answers)
  const answered = answeredCount(answers)
  const clientPage = `/estimates/${estimate.journeyId}`
  const set = (key: string, value: string) => setAnswers(current => ({ ...current, [key]: value }))
  const submit = async () => {
    if (await run(() => architectureService.submitClientRequirement(estimate.journeyId, answers, user), submitted ? 'Client requirement updated' : 'Client requirement submitted')) navigate(clientPage)
  }

  return <>
    <Link to={clientPage} className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800"><ArrowLeft size={14}/> {estimate.customer.name}</Link>
    <Card className="mb-5 overflow-hidden">
      <div className="bg-gradient-to-r from-[#10243e] to-[#17395f] p-5 text-white sm:p-6">
        <div className="flex flex-wrap gap-2"><Badge tone="teal">{estimate.salesReference}</Badge>{submitted ? <Badge tone="green">Submitted {formatDate(submitted.at, false)}</Badge> : estimate.requirementsSavedAt ? <Badge tone="amber">Draft saved {formatDate(estimate.requirementsSavedAt)}</Badge> : <Badge tone="slate">Not started</Badge>}</div>
        <h1 className="mt-3 text-2xl font-bold">Client requirement</h1>
        <p className="mt-1 text-sm text-slate-300">{estimate.customer.name} · {estimate.journeyId} · requirement call with the customer, the architect and {estimate.salesOwner}, {formatDate(estimate.requirementCall.at)}</p>
      </div>
      <div className="space-y-3 p-5">
        <p className="text-xs leading-5 text-slate-600">The Architecture team's customer requirement checklist: A basic details, B land and property, C family and lifestyle, D building and floors, E design and elevation, F Vastu, G parking and external development, H electrical, plumbing and smart home, I budget and materials. What Sales recorded is filled in (<span className="font-bold text-blue-700">From Sales</span>). Items marked <b className="text-red-600">*</b> are needed to submit. {answered} of {CHECKLIST_ITEMS.length} answered.</p>
        <SectionChips answers={answers}/>
      </div>
    </Card>

    <div className="space-y-5">
      <ChecklistSections answers={answers} onChange={set} disabled={false} fromSales={fromSales}/>
      <Missing items={missing} title="Needed to submit"/>
    </div>

    <div className="sticky bottom-0 z-10 mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 shadow-sm backdrop-blur">
      {!submitted && <Button variant="secondary" onClick={() => run(() => architectureService.saveClientRequirement(estimate.journeyId, answers, user), 'Draft saved')}><Save size={15}/> Save draft</Button>}
      <Button onClick={() => void submit()}><CheckCircle2 size={15}/> {submitted ? 'Submit changes' : 'Submit client requirement'}</Button>
      <span className="text-[11px] text-slate-500">{answered} of {CHECKLIST_ITEMS.length} answered{missing.length ? ` · ${missing.length} required left` : ' · ready to submit'}</span>
    </div>
  </>
}
