import { CheckCircle2, Save } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import { requirementsMissing } from '../../lib/checklist'
import { isStepDone, isStepOpen, requirementsFromSales } from '../../lib/rules'
import { formatDate } from '../../lib/utils'
import { architectureService } from '../../services/architectureService'
import type { Project } from '../../types'
import { Missing } from '../arch'
import { ChecklistSections, SectionChips } from '../Checklist'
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
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">Stage 2: budget, land documents, lifestyle and design preferences. What Sales recorded and the client requirement taken on the estimate's requirement call are filled in; items marked <b className="text-red-600">*</b> are needed to finish stage 2. {answeredTotal} answered.</p>
        </div>
        {done ? <Badge tone="green">Done {formatDate(project.steps.s2?.completedAt, false)}</Badge> : !editable && <Badge tone="slate">Opens at stage 2</Badge>}
      </div>
      <div className="mt-4"><SectionChips answers={answers}/></div>
      {editable && <div className="mt-4 space-y-3">
        <Missing items={missing}/>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => run(() => architectureService.saveRequirements(project.journeyId, answers, user), 'Requirements saved')}><Save size={15}/> Save</Button>
          <Button onClick={() => run(() => architectureService.completeRequirements(project.journeyId, answers, user), 'Stage 2 done')}><CheckCircle2 size={15}/> Mark stage 2 done</Button>
        </div>
      </div>}
    </Card>

    <ChecklistSections answers={answers} onChange={set} disabled={!editable} fromSales={fromSales}/>
  </div>
}
