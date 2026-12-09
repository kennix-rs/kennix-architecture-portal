import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState, previewUsers, SALES_DEMO_JOURNEYS } from '../data/fixtures'
import { CHECKLIST, CHECKLIST_ITEMS, formatDateAnswer, isoDate, requirementsMissing } from '../lib/checklist'
import {
  canSignOff, currentPhase, customerApprovalCompletes, estimateStatus, openRejection, paymentSummary, PHASES, quotationVariance, readinessChecks, rejectedCases, signOffBy, stageLabel, stepMissing, STEPS, visibleWork,
} from '../lib/rules'
import { canDecideDiscount, priceOf } from '../lib/pricing'
import { ArchitectureError, LocalArchitectureService, STORAGE_KEY } from '../services/architectureService'
import type { Project } from '../types'

const [nikhil, shreya, farhan, leena] = previewUsers
const service = new LocalArchitectureService()
const project = async (journeyId: string) => (await service.getState()).projects.find(item => item.journeyId === journeyId)!
const estimate = async (journeyId: string) => (await service.getState()).estimates.find(item => item.journeyId === journeyId)!
const refused = async (work: Promise<unknown>, message: RegExp) => {
  await expect(work).rejects.toBeInstanceOf(ArchitectureError)
  await expect(work).rejects.toThrow(message)
}

beforeEach(() => localStorage.clear())

describe('the master process flow', () => {
  it('has the 14 stages and 4 approval checkpoints of the Architecture CRM page, in order', () => {
    expect(PHASES.map(phase => phase.label)).toEqual([
      'Stage 1', 'Stage 2', 'Stage 3', 'Stage 4', 'Stage 5', 'Stage 6', 'Checkpoint 1', 'Stage 7', 'Stage 8', 'Checkpoint 2',
      'Stage 9', 'Stage 10', 'Checkpoint 3', 'Stage 11', 'Stage 12', 'Stage 13', 'Checkpoint 4', 'Stage 14',
    ])
    expect(STEPS.map(step => step.code)).toEqual(['1', '2', '3A', '3B', '4', '5', '6', '7A', '7B', '8', '9', '10', '11', '12', '13', '14'])
    expect(PHASES.find(phase => phase.id === 'p3')!.team).toBe('Legal Team · Contractor / Technical Consultants')
  })

  it('keeps every requirement checklist item from the document (sections A–I)', () => {
    expect(CHECKLIST.map(section => [section.id, section.items.length])).toEqual([
      ['A', 8], ['B', 14], ['C', 10], ['D', 24], ['E', 12], ['F', 9], ['G', 13], ['H', 17], ['I', 12],
    ])
    expect(new Set(CHECKLIST_ITEMS.map(item => item.key)).size).toBe(CHECKLIST_ITEMS.length)
  })
})

describe('Architecture demo data', () => {
  const state = createInitialState()

  it('continues the Sales demo journeys from Interested on', () => {
    const ids = [...state.estimates.map(item => item.journeyId), ...state.projects.map(item => item.journeyId)]
    for (const journeyId of SALES_DEMO_JOURNEYS) expect(ids).toContain(journeyId)
    const byId = Object.fromEntries(state.estimates.map(item => [item.journeyId, item]))
    expect(estimateStatus(byId['KX-2026-000212'])).toBe('Client requirement')
    expect(estimateStatus(byId['KX-2026-000215'])).toBe('Client requirement')
    expect(byId['KX-2026-000205'].quotation).toMatchObject({ number: 'QT-000205', amount: 1_85_00_000 })
    expect(estimateStatus(byId['KX-2026-000209'])).toBe('Under negotiation')
    expect(estimateStatus(byId['KX-2026-000201'])).toBe('Token awaited')
    const gurleen = state.projects.find(item => item.journeyId === 'KX-2026-000196')!
    expect(gurleen.handover).toMatchObject({ reference: 'KX-SH-2026-000196', owner: 'Ishaan Bhatia', quotation: { number: 'QT-000196', amount: 2_45_00_000 }, token: { amount: 2_00_000 } })
    // The website's Client Portal shows Gurleen's project KX-PR-2026-000196 in design, after the soil test.
    expect(gurleen.reference).toBe('KX-PR-2026-000196')
    expect(currentPhase(gurleen)!.id).toBe('p5')
    expect(gurleen.steps.s3b!.data.soilReport).toBe('Soil_Test_Report.pdf')
  })

  it('has a project at every part of the flow, with consistent dates', () => {
    const at = Object.fromEntries(state.projects.map(item => [item.journeyId, currentPhase(item)?.id ?? 'handed']))
    expect(at).toMatchObject({
      'KX-2026-000190': 'p1', 'KX-2026-000184': 'p2', 'KX-2026-000178': 'p3', 'KX-2026-000196': 'p5', 'KX-2026-000171': 'p7', 'KX-2026-000165': 'p7',
      'KX-2026-000161': 'cp2', 'KX-2026-000158': 'cp3', 'KX-2026-000152': 'p12', 'KX-2026-000147': 'p14', 'KX-2026-000139': 'handed',
    })
    for (const item of state.projects) {
      const done = PHASES.flatMap(phase => phase.checkpoint ? [item.checkpoints[phase.checkpoint]?.signedOff?.at] : phase.steps.map(step => item.steps[step]?.completedAt)).filter(Boolean) as string[]
      expect(done).toEqual([...done].sort())
      expect(done.every(time => time >= item.receivedAt && time <= '2026-11-16T04:30:00.000Z')).toBe(true)
      expect(item.reference).toMatch(/^KX-PR-2026-\d{6}$/)
    }
  })
})

describe('visibility', () => {
  const state = createInitialState()
  it('shows architects their own work, the Team Lead the team and the Head everything', () => {
    const count = (user: typeof nikhil) => { const work = visibleWork(state, user, previewUsers); return [work.estimates.length, work.projects.length] }
    expect(count(nikhil)).toEqual([5, 5])
    expect(count(shreya)).toEqual([0, 4])
    expect(count(farhan)).toEqual([5, 11])
    expect(count(leena)).toEqual([5, 11])
  })

  it('refuses a project outside the user’s scope', async () => {
    await refused(service.addComment('KX-2026-000190', 'Hello there', nikhil), /Project not found/)
  })
})

describe('estimates', () => {
  it('needs the client requirement (checklist A–I) before the quotation, then the number, amount and attachment', async () => {
    await refused(service.uploadQuotation('KX-2026-000212', { number: 'QT-000212', amount: 2_30_00_000, fileName: 'QT.pdf', notes: '' }, nikhil), /more details/)
    const shalini = await estimate('KX-2026-000212')
    // What Sales recorded is there from the start; the rest of the required items are blank.
    expect(shalini.requirements.A5).toBe('₹2–3 Cr')
    const missing = requirementsMissing(shalini.requirements)
    expect(missing).toContain('A4 Purpose')
    expect(missing).not.toContain('A1 Customer name and contact details')
    await refused(service.submitClientRequirement('KX-2026-000212', shalini.requirements, nikhil), /client requirement needs a few more details/)

    // A draft keeps the answers without marking the call done.
    await service.saveClientRequirement('KX-2026-000212', { ...shalini.requirements, C1: ' 4 ', Z9: 'not a checklist item' }, nikhil)
    const draft = await estimate('KX-2026-000212')
    expect(draft.requirements.C1).toBe('4')
    expect(draft.requirements.Z9).toBeUndefined()
    expect(draft.requirementCall.done).toBeUndefined()
    expect(estimateStatus(draft)).toBe('Client requirement')

    const answers = { ...draft.requirements }
    for (const item of CHECKLIST_ITEMS.filter(entry => entry.required)) answers[item.key] ||= item.example ?? item.options![0]
    await service.submitClientRequirement('KX-2026-000212', answers, nikhil)
    const submitted = await estimate('KX-2026-000212')
    expect(submitted.requirementCall.done?.by).toBe('Nikhil Bose')
    expect(submitted.activities[0].type).toBe('Client requirement submitted')
    expect(estimateStatus(submitted)).toBe('Quotation to upload')
    // Once submitted, changes are submitted again (still with every required item).
    await refused(service.saveClientRequirement('KX-2026-000212', answers, nikhil), /already submitted/)
    await refused(service.submitClientRequirement('KX-2026-000212', { ...answers, A5: '' }, nikhil), /more details/)
    await service.submitClientRequirement('KX-2026-000212', { ...answers, G7: 'Yes' }, nikhil)
    expect((await estimate('KX-2026-000212')).activities[0].type).toBe('Client requirement updated')
    expect((await estimate('KX-2026-000212')).requirementCall.done!.at).toBe(submitted.requirementCall.done!.at)

    await refused(service.uploadQuotation('KX-2026-000212', { number: 'QT-000212', amount: 0, fileName: '', notes: '' }, nikhil), /more details/)
    await service.uploadQuotation('KX-2026-000212', { number: 'QT-000212', amount: 2_30_00_000, fileName: 'QT-000212.pdf', notes: 'Standard package' }, nikhil)
    expect(estimateStatus(await estimate('KX-2026-000212'))).toBe('With Sales to share')
    await refused(service.uploadQuotation('KX-2026-000212', { number: 'QT-2', amount: 1, fileName: 'x.pdf', notes: '' }, nikhil), /already uploaded/)
  })

  it('keeps a complete client requirement on every estimate that was quoted', async () => {
    const state = await service.getState()
    for (const item of state.estimates.filter(entry => entry.quotation)) {
      expect(item.requirementCall.done).toBeDefined()
      expect(requirementsMissing(item.requirements)).toEqual([])
      expect(Object.keys(item.requirements)).toHaveLength(CHECKLIST_ITEMS.length)
    }
  })
})

describe('stages', () => {
  it('opens a stage only after the ones before it, and freezes it once done', async () => {
    // Simran Dhillon (178): stage 3 with 3A done, 3B open.
    await refused(service.completeStep('KX-2026-000178', 's4', {}, nikhil), /opens after Stage 3/)
    await refused(service.saveStep('KX-2026-000178', 's3a', {}, nikhil), /done and frozen/)
    await refused(service.completeStep('KX-2026-000178', 's3b', { consultant: 'Geo-Tech Labs' }, nikhil), /needs a few more details/)
    const report = { consultant: 'Geo-Tech Labs', soilReport: 'soil.pdf', survey: 'survey.pdf', result: 'Issues found' }
    await refused(service.completeStep('KX-2026-000178', 's3b', report, nikhil), /found issues/)
    await service.completeStep('KX-2026-000178', 's3b', { ...report, result: 'Clear' }, nikhil)
    expect(currentPhase(await project('KX-2026-000178'))!.id).toBe('p4')
  })

  it('needs the required checklist items for stage 2', async () => {
    const tarun = await project('KX-2026-000184')
    expect(requirementsMissing(tarun.requirements).length).toBeGreaterThan(0)
    await refused(service.completeStep('KX-2026-000184', 's2', {}, shreya), /Stage 2 needs/)
    const answers = { ...tarun.requirements }
    for (const item of CHECKLIST_ITEMS.filter(entry => entry.required)) answers[item.key] ||= item.example ?? item.options![0]
    await service.completeRequirements('KX-2026-000184', answers, shreya)
    expect(currentPhase(await project('KX-2026-000184'))!.id).toBe('p3')
  })

  it('needs a customer discussion at stage 6', async () => {
    const state = createInitialState()
    const p = state.projects.find(item => item.journeyId === 'KX-2026-000196')!
    p.steps.s5 = { data: p.steps.s5!.data, completedAt: '2026-11-15T10:00:00.000Z', completedBy: 'Nikhil Bose' }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    const data = { chosen: 'Design A', revision: 'rev1.pdf', agreed: 'Bigger kitchen' }
    await refused(service.completeStep('KX-2026-000196', 's6', data, nikhil), /needs a few more details/)
    await service.addDiscussion('KX-2026-000196', { preferred: 'Design A', changes: 'Prefers the courtyard plan with a bigger kitchen.' }, nikhil)
    await service.completeStep('KX-2026-000196', 's6', data, nikhil)
    expect(currentPhase(await project('KX-2026-000196'))!.id).toBe('cp1')
  })
})

describe('approval checkpoints', () => {
  it('lets a Team Lead sign off an architect’s checkpoint, never the architect', async () => {
    // Arvind Saini (161, Nikhil): checkpoint 2 requested.
    await refused(service.signOff('KX-2026-000161', 'cp2', '', nikhil), /can’t sign off your own/)
    await service.signOff('KX-2026-000161', 'cp2', 'Looks right', farhan)
    expect(currentPhase(await project('KX-2026-000161'))!.id).toBe('p9')
  })

  it('needs the Head for a Team Lead’s own project', async () => {
    // Ankit Mittal (171) is Farhan's own project: checkpoints 2 and 4 go to the Head.
    const ankit = await project('KX-2026-000171')
    expect(signOffBy(ankit, 'cp2', previewUsers)).toBe('head')
    expect(canSignOff(farhan, ankit, 'cp2', previewUsers)).toBe(false)
    expect(canSignOff(leena, ankit, 'cp2', previewUsers)).toBe(true)
  })

  it('needs the Head when the final quotation is more than 20% from the rough one', async () => {
    // Rohit Bhalla (158): final quotation 23.9% above the rough quotation, so the customer's approval
    // alone isn't enough at checkpoint 3.
    const rohit = await project('KX-2026-000158')
    expect(quotationVariance(rohit)).toMatchObject({ outside: true, percent: 23.9 })
    expect(customerApprovalCompletes(rohit, 'cp3')).toBe(false)
    await refused(service.signOff('KX-2026-000158', 'cp3', '', farhan), /Only the Head of Architecture/)
    await service.sendBack('KX-2026-000158', 'cp3', 'Show the customer the basement cost separately.', leena)
    const back = await project('KX-2026-000158')
    expect(back.checkpoints.cp3!.requested).toBeUndefined()
    expect(stageLabel(back)).toBe('Checkpoint 3 · to request')
    await service.requestSignOff('KX-2026-000158', 'cp3', 'Basement shown separately', shreya)
    await service.signOff('KX-2026-000158', 'cp3', 'Approved with the basement', leena)
    expect(currentPhase(await project('KX-2026-000158'))!.id).toBe('p11')
  })

  it('opens the next stage once the customer approves checkpoint 1 or 3, with no sign-off (CRM corrections, item 9)', async () => {
    const state = createInitialState()
    const p = state.projects.find(item => item.journeyId === 'KX-2026-000171')!
    p.checkpoints.cp1 = { returns: [] }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    expect(currentPhase(await project('KX-2026-000171'))!.id).toBe('cp1')
    await refused(service.requestSignOff('KX-2026-000171', 'cp1', '', farhan), /Not ready/)
    await service.recordCustomerApproval('KX-2026-000171', 'cp1', { at: '2026-11-15T06:00:00.000Z', mode: 'In person', notes: 'Design B rev 3' }, farhan)
    const approved = await project('KX-2026-000171')
    expect(approved.checkpoints.cp1!.signedOff).toMatchObject({ by: 'Farhan Siddiqui', byCustomer: true })
    expect(currentPhase(approved)!.id).toBe('p7')
    expect(approved.activities[0]).toMatchObject({ type: 'Checkpoint complete' })
    // Stage 7 (structural & MEP) is open for the architect straight away.
    await service.saveStep('KX-2026-000171', 's7a', { engineer: 'Sharma Structural' }, farhan)
  })

  it('makes a customer’s request for changes a rejected case until the revised version is re-submitted (CRM corrections 2, items 14 and 15)', async () => {
    const state = createInitialState()
    const p = state.projects.find(item => item.journeyId === 'KX-2026-000171')!
    p.checkpoints.cp1 = { returns: [] }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    await refused(service.resubmitToCustomer('KX-2026-000171', 'cp1', { note: 'x', files: 'x' }, farhan), /hasn’t asked for changes/)
    await refused(service.recordCustomerRejection('KX-2026-000171', 'cp1', { at: '2026-11-15T06:00:00.000Z', mode: 'Video call', reason: '' }, farhan), /Say what the customer wants changed/)
    await service.recordCustomerRejection('KX-2026-000171', 'cp1', { at: '2026-11-15T06:00:00.000Z', mode: 'Video call', reason: 'Bigger kitchen, smaller study' }, farhan)
    const rejected = await project('KX-2026-000171')
    expect(openRejection(rejected.checkpoints.cp1)).toMatchObject({ reason: 'Bigger kitchen, smaller study', by: 'Ankit Mittal' })
    expect(rejected.activities[0]).toMatchObject({ type: 'Customer asked for changes' })
    // On Home, in Approvals and in the banner for the architect (Farhan) and the Head; not for Nikhil.
    const cases = rejectedCases([rejected], farhan, new Date('2026-11-16T10:00:00+05:30'))
    expect(cases).toHaveLength(1)
    expect(cases[0]).toMatchObject({ checkpoint: 'cp1', overdue: true })
    expect(rejectedCases([rejected], leena)).toHaveLength(1)
    expect(rejectedCases([rejected], nikhil)).toHaveLength(0)
    await refused(service.recordCustomerApproval('KX-2026-000171', 'cp1', { at: '2026-11-15T07:00:00.000Z', mode: 'In person', notes: '' }, farhan), /re-submit the revised version first/)
    await refused(service.recordCustomerRejection('KX-2026-000171', 'cp1', { at: '2026-11-15T06:00:00.000Z', mode: 'Email', reason: 'Again please' }, farhan), /already recorded/)
    try {
      await service.resubmitToCustomer('KX-2026-000171', 'cp1', { note: '', files: '' }, farhan)
      throw new Error('expected a refusal')
    } catch (error) {
      expect((error as ArchitectureError).missing).toEqual(['The revised drawings or documents', 'What changed, for the customer (at least 10 characters)'])
    }
    await service.resubmitToCustomer('KX-2026-000171', 'cp1', { note: 'Kitchen now 14 × 12 ft', files: 'Plan rev 4.pdf' }, farhan)
    const revised = await project('KX-2026-000171')
    expect(openRejection(revised.checkpoints.cp1)).toBeNull()
    expect(rejectedCases([revised], farhan)).toHaveLength(0)
    await service.recordCustomerApproval('KX-2026-000171', 'cp1', { at: '2026-11-15T09:00:00.000Z', mode: 'WhatsApp', notes: 'Rev 4' }, farhan)
    expect(currentPhase(await project('KX-2026-000171'))!.id).toBe('p7')
  })
})

describe('initial payment (stage 12)', () => {
  it('is 20% of the final quotation, 10% frozen and 10% construction, with the token counted', async () => {
    // Kavita Chawla (152): final ₹2.31 Cr, token ₹2 L, ₹20 L received.
    const kavita = await project('KX-2026-000152')
    const summary = paymentSummary(kavita)
    expect(summary).toMatchObject({ quotation: 2_31_00_000, due: 46_20_000, frozen: 23_10_000, construction: 23_10_000, token: 2_00_000, paid: 20_00_000, balance: 24_20_000 })
    expect(summary.frozenPaid).toBe(22_00_000)
    // Finance collects and confirms it (CRM corrections 2): the architect only sees that it is with Finance.
    expect(stepMissing(kavita, 's12', {})).toEqual(['Finance to confirm the customer’s 20% initial payment'])
    expect(readinessChecks(kavita).find(check => check.label.startsWith('20%'))!.ok).toBe(false)
    await refused(service.completeStep('KX-2026-000152', 's12', {}, nikhil), /Finance/)
    await service.previewFinance('KX-2026-000152', nikhil)
    const paid: Project = await project('KX-2026-000152')
    expect(paymentSummary(paid).balance).toBe(0)
    expect(paid.steps.s12?.completedBy).toBe('Rohini Iyer (Finance, preview)')
    expect(currentPhase(paid)!.id).toBe('p13')
    expect(readinessChecks(paid).find(check => check.label.startsWith('20%'))!.ok).toBe(true)
  })
})

describe('handover to Project Management', () => {
  it('makes the project read-only once stage 14 is done', async () => {
    await service.completeStep('KX-2026-000147', 's14', { meetingAt: '2026-11-16T05:00:00.000Z', projectManager: 'Rajat Khurana', contractor: 'Shivalik Builders' }, farhan)
    const devinder = await project('KX-2026-000147')
    expect(devinder.handedOver).toMatchObject({ projectManager: 'Rajat Khurana' })
    expect(currentPhase(devinder)).toBeNull()
    await refused(service.addComment('KX-2026-000147', 'One more thing', farhan), /read-only/)
  })
})

describe('stage 14 project manager', () => {
  it('must be one of the Project Management team’s project managers', async () => {
    const data = { meetingAt: '2026-11-16T05:00:00.000Z', projectManager: 'Somebody Else', contractor: 'Shivalik Builders' }
    await expect(service.completeStep('KX-2026-000147', 's14', data, farhan)).rejects.toMatchObject({ missing: ['Project manager (a Project Management team member)'] })
    expect(await service.listProjectManagers()).toEqual(['Rajat Khurana', 'Sahil Grover'])
  })
})

describe('requirement dates (CRM corrections, item 8)', () => {
  const complete = () => Object.fromEntries(CHECKLIST_ITEMS.filter(item => item.required).map(item => [item.key, item.example ?? 'Yes']))

  it('asks for the start and completion dates as dates', () => {
    expect(CHECKLIST_ITEMS.find(item => item.key === 'A6')?.kind).toBe('date')
    expect(CHECKLIST_ITEMS.find(item => item.key === 'A7')).toMatchObject({ kind: 'date', notBefore: 'A6' })
    expect(requirementsMissing(complete())).toEqual([])
  })

  it('reads older typed answers and shows every date one way', () => {
    expect(isoDate('2027-04-01')).toBe('2027-04-01')
    expect(isoDate('Apr 2027')).toBe('2027-04-01')
    expect(isoDate('15 March 2028')).toBe('2028-03-15')
    expect(isoDate('2027-02-30')).toBe('')
    expect(isoDate('2028-02-29')).toBe('2028-02-29')
    expect(isoDate('0002-04-01')).toBe('') // a year still being typed
    expect(isoDate('soon')).toBe('')
    expect(formatDateAnswer('2027-04-01')).toBe('1 Apr 2027')
    expect(formatDateAnswer('Mar 2028')).toBe('1 Mar 2028')
  })

  it('refuses a date that is not a date, or a completion before the start', () => {
    expect(requirementsMissing({ ...complete(), A6: 'next spring' })).toEqual(['A6 Expected construction start date (pick a date)'])
    expect(requirementsMissing({ ...complete(), A6: '2027-04-01', A7: '2027-03-31' })).toEqual(['A7 Expected completion date (not before the expected construction start date)'])
    expect(requirementsMissing({ ...complete(), A6: '2027-04-01', A7: '2027-04-01' })).toEqual([])
  })
})

describe('uploaded files (CRM corrections, item 10)', () => {
  it('keeps uploaded files as references a comma-separated value can hold', async () => {
    const { fileNames, fileRef, parseFiles } = await import('../lib/files')
    const id = '0b7c2f1e-3a4d-4e5f-8a9b-0c1d2e3f4a5b'
    const ref = fileRef(id, 'Plan, rev 3.pdf')
    expect(ref).not.toContain(',')
    expect(parseFiles(`${ref}, Design-A-elevation.jpg`, '')).toEqual([{ id, name: 'Plan, rev 3.pdf' }, { id: '', name: 'Design-A-elevation.jpg' }])
    expect(fileNames(`${ref}, Old.pdf`)).toBe('Plan, rev 3.pdf, Old.pdf')
    expect(parseFiles(undefined, '  ')).toEqual([])
  })

  it('keeps the file name in the preview, where there is nothing to open', async () => {
    const service = new LocalArchitectureService()
    expect(await service.uploadFile('KX-2026-000196', new File(['x'], 'Design-A-rev2.pdf'))).toBe('Design-A-rev2.pdf')
    await expect(service.fileLink('0b7c2f1e-3a4d-4e5f-8a9b-0c1d2e3f4a5b')).rejects.toThrow(ArchitectureError)
  })
})

describe('project price and discounts (CRM corrections 2, item 16)', () => {
  it('shows the 9.2% commission and applies an architect’s discount once their Team Lead approves', async () => {
    const ritu = await estimate('KX-2026-000205')
    expect(priceOf(ritu)).toMatchObject({ base: 4_000_000, commission: 368_000, total: 4_368_000 })
    await service.requestDiscount('KX-2026-000205', { kind: 'package', type: 'amount', value: 100000, reason: 'Simpler elevation' }, nikhil)
    const [discount] = (await estimate('KX-2026-000205')).pricing!.discounts
    expect(canDecideDiscount(farhan, discount, previewUsers)).toBe(true)
    expect(canDecideDiscount(shreya, discount, previewUsers)).toBe(false)
    await expect(service.decideDiscount('KX-2026-000205', discount.id, true, '', nikhil)).rejects.toThrow('your own discount')
    await service.decideDiscount('KX-2026-000205', discount.id, true, '', farhan)
    expect(priceOf(await estimate('KX-2026-000205'))).toMatchObject({ packageCost: 3_900_000, commission: 358_800, total: 4_258_800 })
  })
})
