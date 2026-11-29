import { CheckCircle2, Save } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import { CHECKLIST, requirementsMissing, sectionProgress, type ChecklistItem } from '../../lib/checklist'
import { isStepDone, isStepOpen, requirementsFromSales } from '../../lib/rules'
import { formatDate } from '../../lib/utils'
import { architectureService } from '../../services/architectureService'
import type { Project } from '../../types'
import { Missing } from '../arch'
import { Badge, Button, Card } from '../ui'

/** Stage 2: the "Architecture Team – Customer Requirement Checklist", sections A–I. */
export function RequirementsTab({ project, readOnly }: { project: Project; readOnly: boolean }) {
  const { user } = useAuth()
  const { run } = useData()
  const [answers, setAnswers] = useState<Record<string, string>>(() => ({ ...project.requirements }))
  if (!user) return null
  const done = isStepDone(project, 's2')
  const editable = !readOnly && isStepOpen(project, 's2')
  const fromSales = requirementsFromSales(project)
  const missing = requirementsMissing(answers)
  const answeredTotal = Object.values(answers).filter(value => value?.trim()).length
  const set = (key: string, value: string) => setAnswers(current => ({ ...current, [key]: value }))

  return <div className="space-y-5">
    <Card className="p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Customer requirement checklist</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">Stage 2: budget, land documents, lifestyle and design preferences. What Sales already recorded is filled in; items marked <b className="text-red-600">*</b> are needed to finish stage 2. {answeredTotal} answered.</p>
        </div>
        {done ? <Badge tone="green">Done {formatDate(project.steps.s2?.completedAt, false)}</Badge> : !editable && <Badge tone="slate">Opens at stage 2</Badge>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">{CHECKLIST.map(section => {
        const progress = sectionProgress(section, answers)
        return <a key={section.id} href={`#section-${section.id}`} className={`badge ${progress.requiredMissing ? 'badge-amber' : progress.answered ? 'badge-teal' : 'badge-slate'}`}>{section.id} · {progress.answered}/{progress.total}</a>
      })}</div>
      {editable && <div className="mt-4 space-y-3">
        <Missing items={missing}/>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => run(() => architectureService.saveRequirements(project.journeyId, answers, user), 'Requirements saved')}><Save size={15}/> Save</Button>
          <Button onClick={() => run(() => architectureService.completeRequirements(project.journeyId, answers, user), 'Stage 2 done')}><CheckCircle2 size={15}/> Mark stage 2 done</Button>
        </div>
      </div>}
    </Card>

    {CHECKLIST.map(section => <Card key={section.id} id={`section-${section.id}`} className="scroll-mt-24">
      <div className="section-title"><div><h2>{section.id}. {section.title}</h2>{section.note && <p>{section.note}</p>}</div><span className="text-[11px] font-semibold text-slate-500">{sectionProgress(section, answers).answered}/{section.items.length}</span></div>
      <div className="px-5 py-2">{section.items.map(item => <div key={item.key} className="checklist-row">
        <label htmlFor={`req-${item.key}`} className="text-xs font-semibold text-slate-700">
          <span className="mr-1.5 text-slate-400">{item.key.slice(1)}.</span>{item.label}{item.required && <b className="text-red-600" aria-hidden="true"> *</b>}
          {fromSales[item.key] && <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-blue-700">From Sales</span>}
        </label>
        <Answer item={item} value={answers[item.key] ?? ''} onChange={value => set(item.key, value)} disabled={!editable}/>
      </div>)}</div>
    </Card>)}
  </div>
}

function Answer({ item, value, onChange, disabled }: { item: ChecklistItem; value: string; onChange: (value: string) => void; disabled: boolean }) {
  const id = `req-${item.key}`
  if (item.kind === 'yesno' || (item.kind === 'choice' && item.options!.length <= 4)) {
    return <div role="radiogroup" aria-labelledby={id} className="choice-group">
      {item.options!.map(option => <label key={option} className="choice"><input id={option === item.options![0] ? id : undefined} type="radio" name={id} checked={value === option} disabled={disabled} onChange={() => onChange(option)}/>{option}</label>)}
    </div>
  }
  if (item.kind === 'choice') return <select id={id} className="input" value={value} disabled={disabled} onChange={event => onChange(event.target.value)}><option value="">Choose…</option>{item.options!.map(option => <option key={option}>{option}</option>)}</select>
  if (item.kind === 'long') return <textarea id={id} className="input min-h-16" value={value} disabled={disabled} placeholder={item.example} onChange={event => onChange(event.target.value)}/>
  return <input id={id} className="input" value={value} disabled={disabled} placeholder={item.example} onChange={event => onChange(event.target.value)}/>
}
