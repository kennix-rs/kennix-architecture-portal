import { ChevronDown } from 'lucide-react'
import { answerText, CHECKLIST, CHECKLIST_ITEMS, isoDate, sectionProgress, type ChecklistItem } from '../lib/checklist'
import { Card } from './ui'

/**
 * The "Architecture Team – Customer Requirement Checklist" (sections A–I). Used by the Client
 * Requirement page of an estimate and by stage 2 of a project.
 */

/** Section chips with the answered count; amber while required items are still blank. */
export function SectionChips({ answers }: { answers: Record<string, string> }) {
  return <nav aria-label="Checklist sections" className="flex flex-wrap gap-2">{CHECKLIST.map(section => {
    const progress = sectionProgress(section, answers)
    return <a key={section.id} href={`#section-${section.id}`} className={`badge ${progress.requiredMissing ? 'badge-amber' : progress.answered ? 'badge-teal' : 'badge-slate'}`}>{section.id} · {progress.answered}/{progress.total}</a>
  })}</nav>
}

/** Every section and item, editable unless `disabled`. Items Sales already answered carry a "From Sales" tag. */
export function ChecklistSections({ answers, onChange, disabled, fromSales }: {
  answers: Record<string, string>
  onChange: (key: string, value: string) => void
  disabled: boolean
  fromSales: Record<string, string>
}) {
  return <>{CHECKLIST.map(section => <Card key={section.id} id={`section-${section.id}`} className="scroll-mt-24">
    <div className="section-title"><div><h2>{section.id}. {section.title}</h2>{section.note && <p>{section.note}</p>}</div><span className="text-[11px] font-semibold text-slate-500">{sectionProgress(section, answers).answered}/{section.items.length}</span></div>
    <div className="px-5 py-2">{section.items.map(item => <div key={item.key} className="checklist-row">
      <label htmlFor={`req-${item.key}`} className="text-xs font-semibold text-slate-700">
        <span className="mr-1.5 text-slate-400">{item.key.slice(1)}.</span>{item.label}{item.required && <b className="text-red-600" aria-hidden="true"> *</b>}
        {fromSales[item.key] && <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-blue-700">From Sales</span>}
      </label>
      <Answer item={item} value={answers[item.key] ?? ''} answers={answers} onChange={value => onChange(item.key, value)} disabled={disabled}/>
    </div>)}</div>
  </Card>)}</>
}

function Answer({ item, value, answers, onChange, disabled }: { item: ChecklistItem; value: string; answers: Record<string, string>; onChange: (value: string) => void; disabled: boolean }) {
  const id = `req-${item.key}`
  if (item.kind === 'date') {
    // A picked date, kept as YYYY-MM-DD and shown as "1 Apr 2027" everywhere else. The browser owns the
    // field while a date is typed: a controlled date field is reset by React mid-entry (half a year).
    // The max keeps the year to 4 digits (without it the browser takes 6 and typing runs on).
    const min = (item.notBefore && isoDate(answers[item.notBefore])) || '1900-01-01'
    return <input id={id} type="date" className="input max-w-56" defaultValue={isoDate(value)} min={min} max="2999-12-31" disabled={disabled} onChange={event => onChange(event.target.value)}/>
  }
  if (item.kind === 'yesno' || (item.kind === 'choice' && item.options!.length <= 4)) {
    return <div role="radiogroup" aria-labelledby={id} className="choice-group">
      {item.options!.map(option => <label key={option} className="choice"><input id={option === item.options![0] ? id : undefined} type="radio" name={id} checked={value === option} disabled={disabled} onChange={() => onChange(option)}/>{option}</label>)}
    </div>
  }
  if (item.kind === 'choice') return <select id={id} className="input" value={value} disabled={disabled} onChange={event => onChange(event.target.value)}><option value="">Choose…</option>{item.options!.map(option => <option key={option}>{option}</option>)}</select>
  if (item.kind === 'long') return <textarea id={id} className="input min-h-16" value={value} disabled={disabled} placeholder={item.example} onChange={event => onChange(event.target.value)}/>
  return <input id={id} className="input" value={value} disabled={disabled} placeholder={item.example} onChange={event => onChange(event.target.value)}/>
}

export const answeredCount = (answers: Record<string, string>) => CHECKLIST_ITEMS.filter(item => (answers[item.key] ?? '').trim()).length

/** The submitted answers, read-only, one collapsible block per section (the client page). */
export function ChecklistSummary({ answers }: { answers: Record<string, string> }) {
  return <div className="divide-y divide-slate-100">{CHECKLIST.map(section => {
    const progress = sectionProgress(section, answers)
    const answered = section.items.filter(item => (answers[item.key] ?? '').trim())
    return <details key={section.id} className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-xs font-bold text-slate-800 hover:bg-slate-50">
        <span>{section.id}. {section.title}</span>
        <span className="flex shrink-0 items-center gap-2 font-semibold text-slate-500">{progress.answered}/{progress.total}<ChevronDown size={14} className="transition group-open:rotate-180"/></span>
      </summary>
      <dl className="px-5 pb-4">
        {answered.map(item => <div key={item.key} className="grid gap-0.5 border-b border-slate-100 py-2 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:gap-4">
          <dt className="text-[11px] text-slate-500"><span className="mr-1 text-slate-400">{item.key.slice(1)}.</span>{item.label}</dt>
          <dd className="break-words text-xs font-semibold text-slate-800">{answerText(item, answers[item.key])}</dd>
        </div>)}
        {answered.length < section.items.length && <p className="pt-2 text-[11px] text-slate-400">{section.items.length - answered.length} not answered yet</p>}
      </dl>
    </details>
  })}</div>
}
