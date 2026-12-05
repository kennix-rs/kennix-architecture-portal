/**
 * Architecture demo data. It continues the Sales demo (kennix-sales-portal fixtures):
 * - **Estimates** are the Sales journeys from Interested on, with the same customers, Sales owners,
 *   packages and quotations: Shalini Verma (212) and Harsh Vardhan (215) are Interested with the
 *   requirement call fixed, Ritu Bansal (205) and Kunal Ahuja (209) Under Negotiation, Manav Sethi (201)
 *   Closed and waiting for the token.
 * - **Projects** start with Gurleen Kaur (196), the Sales demo's Payment Received journey (token ₹2 L,
 *   quotation QT-000196, now in design as the website's Client Portal shows). Ten earlier journeys,
 *   handed over from July to November, exist only in this demo to show every later stage.
 * The demo clock starts Monday 16 Nov 2026, 10:00 IST.
 */
import { CHECKLIST_ITEMS } from '../lib/checklist'
import { customerApprovalCompletes, PHASES, requirementsFromSales, signOffBy } from '../lib/rules'
import { teamReference } from '../lib/utils'
import type {
  Activity, ArchitectureState, CheckpointId, Comment, Customer, Estimate, PackageType, PhaseId, Project, SalesBrief,
  SalesPropertyType, StepId, User,
} from '../types'

export const PASSWORD = 'Preview@123'

/** The Project Management team's project managers (kennix-project-management-portal demo), for stage 14. */
export const PROJECT_MANAGERS = ['Rajat Khurana', 'Sahil Grover']

export const previewUsers: User[] = [
  { id: 'a-nikhil', name: 'Nikhil Bose', email: 'nikhil.bose@kennix.in', role: 'architect', title: 'Architect', initials: 'NB', managerId: 'a-farhan' },
  { id: 'a-shreya', name: 'Shreya Kulkarni', email: 'shreya.kulkarni@kennix.in', role: 'architect', title: 'Architect', initials: 'SK', managerId: 'a-farhan' },
  { id: 'a-farhan', name: 'Farhan Siddiqui', email: 'farhan.siddiqui@kennix.in', role: 'team_lead', title: 'Architecture Team Lead', initials: 'FS', managerId: 'a-leena' },
  { id: 'a-leena', name: 'Leena Desai', email: 'leena.desai@kennix.in', role: 'head', title: 'Head of Architecture', initials: 'LD' },
]

const userName = (id: string) => previewUsers.find(user => user.id === id)?.name ?? id
const ist = (date: string, time = '10:00') => new Date(`${date}T${time}:00+05:30`).toISOString()
const shift = (iso: string, hours: number) => new Date(new Date(iso).getTime() + hours * 3600_000).toISOString()
const STATES: Record<string, string> = {
  Mohali: 'Punjab', Zirakpur: 'Punjab', Ludhiana: 'Punjab', Kharar: 'Punjab', 'New Chandigarh': 'Punjab',
  Panchkula: 'Haryana', Gurugram: 'Haryana', Chandigarh: 'Chandigarh', Noida: 'Uttar Pradesh',
}

let counter = 0
const id = (prefix: string) => `${prefix}-${String(++counter).padStart(4, '0')}`

interface Base {
  journeyId: string
  name: string
  city: string
  pincode: string
  locality: string
  architect: string
  salesOwner: string
  budget: string
  size: string
  propertyType: SalesPropertyType
  group?: boolean
}

/** The package Sales chose at the site visit, from the budget (as in the Sales demo). */
function packageFor(budget: string): PackageType {
  if (budget.includes('4 Cr')) return 'Ultra Luxury'
  if (budget.includes('3–4')) return 'Luxury'
  if (budget.includes('Below') || budget.includes('1–1.5')) return 'Basic'
  return 'Standard'
}

function customerOf(row: Base): Customer {
  return {
    name: row.name, mobile: `+91 98765${row.journeyId.slice(-5)}`, email: `${row.name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
    location: row.locality, city: row.city, state: STATES[row.city] ?? 'Punjab', pincode: row.pincode,
  }
}

/** The meeting and site-visit details Sales recorded (same rules as the Sales demo). */
function salesBriefOf(row: Base): SalesBrief {
  const plot = Number(row.size.split('–')[0].replace(/\D/g, ''))
  return {
    customerType: row.group ? 'Group of People' : 'Individual', propertyType: row.propertyType, landStatus: 'Own Land',
    budget: row.budget, paymentPlan: row.budget.includes('4 Cr') ? 'Self' : row.budget.includes('Below') ? 'Loan' : '50:50',
    plotSize: `${plot.toLocaleString('en-IN')} Sqft`, dimensions: '40 ft × 60 ft', approxBuiltArea: row.size, packageType: packageFor(row.budget),
    decisionMaker: row.group ? 'Dependent' : 'Self', roadWidth: '30 ft', roadFacingWidth: '40 ft', soilTest: 'OK',
    borewell: row.journeyId.endsWith('5') ? 'No' : 'Yes', sitePhotos: ['plot-front.jpg', 'road-facing.jpg'],
  }
}

// --- Estimates (the Sales demo's Interested, Under Negotiation and Closed journeys) --------------

interface EstimateRow extends Base {
  siteVisitAt: string
  stage: Estimate['salesStage']
  quotation?: number
}

const estimateRows: EstimateRow[] = [
  { journeyId: 'KX-2026-000212', name: 'Shalini Verma', city: 'Chandigarh', pincode: '160036', locality: 'Sector 36', architect: 'a-nikhil', salesOwner: 'Tanvi Arora', budget: '₹2–3 Cr', size: '2,500–3,000 sq ft', propertyType: 'Independent House', siteVisitAt: ist('2026-10-27', '11:30'), stage: 'Interested' },
  { journeyId: 'KX-2026-000215', name: 'Harsh Vardhan', city: 'Noida', pincode: '201301', locality: 'Sector 150', architect: 'a-nikhil', salesOwner: 'Manish Kohli', budget: '₹4 Cr+', size: '3,500+ sq ft', propertyType: 'Standalone Apartment', group: true, siteVisitAt: ist('2026-10-29', '11:00'), stage: 'Interested' },
  { journeyId: 'KX-2026-000205', name: 'Ritu Bansal', city: 'Zirakpur', pincode: '140603', locality: 'Dhakoli', architect: 'a-nikhil', salesOwner: 'Ishaan Bhatia', budget: '₹1.5–2 Cr', size: '2,000–2,500 sq ft', propertyType: 'Independent House', siteVisitAt: ist('2026-10-20', '11:00'), stage: 'Under Negotiation', quotation: 1_85_00_000 },
  { journeyId: 'KX-2026-000209', name: 'Kunal Ahuja', city: 'Gurugram', pincode: '122002', locality: 'DLF Phase 4', architect: 'a-nikhil', salesOwner: 'Manish Kohli', budget: '₹4 Cr+', size: '3,500+ sq ft', propertyType: 'Duplex Villa', siteVisitAt: ist('2026-10-22', '12:00'), stage: 'Under Negotiation', quotation: 4_60_00_000 },
  { journeyId: 'KX-2026-000201', name: 'Manav Sethi', city: 'Panchkula', pincode: '134112', locality: 'Sector 21', architect: 'a-nikhil', salesOwner: 'Tanvi Arora', budget: '₹3–4 Cr', size: '3,000–3,500 sq ft', propertyType: 'Duplex Villa', siteVisitAt: ist('2026-10-14', '10:30'), stage: 'Closed', quotation: 3_40_00_000 },
]

function buildEstimate(row: EstimateRow): Estimate {
  const architect = userName(row.architect)
  const negotiating = row.stage !== 'Interested'
  // Sales demo: the requirement call is 4 days after the site visit once quoted, otherwise 3 weeks later.
  const callAt = shift(row.siteVisitAt, negotiating ? 96 : 24 * 21)
  const interestedAt = shift(row.siteVisitAt, 48)
  const activities: Activity[] = [{ id: id('ACT'), type: 'Received from Sales', description: `${row.salesOwner} marked the customer interested; requirement call fixed for ${new Date(callAt).toLocaleDateString('en-IN')}.`, actor: row.salesOwner, createdAt: interestedAt }]
  const customer = customerOf(row)
  const sales = salesBriefOf(row)
  const estimate: Estimate = {
    journeyId: row.journeyId, salesReference: teamReference('SH', row.journeyId), architectId: row.architect, salesOwner: row.salesOwner,
    salesStage: row.stage, interestedAt, customer, sales, requirementCall: { at: callAt }, requirements: requirementsFromSales({ customer, sales }), activities,
  }
  if (negotiating && row.quotation) {
    const number = `QT-${row.journeyId.slice(-6)}`
    // The client requirement was filled in on the call: every checklist item answered.
    for (const item of CHECKLIST_ITEMS) estimate.requirements[item.key] ||= sampleAnswer(item.key)
    estimate.requirements.D1 = row.size.startsWith('3') ? 'G+2' : 'G+1'
    estimate.requirementsSavedAt = callAt
    estimate.requirementCall.done = { at: callAt, by: architect }
    estimate.quotation = { number, amount: row.quotation, fileName: `${number}.pdf`, notes: `${estimate.sales.packageType} package on ${row.size}.`, uploadedBy: architect, uploadedAt: shift(row.siteVisitAt, 24 * 6) }
    estimate.shared = { at: shift(row.siteVisitAt, 24 * 7), by: row.salesOwner }
    activities.unshift(
      { id: id('ACT'), type: 'Client requirement submitted', description: `${CHECKLIST_ITEMS.length} of ${CHECKLIST_ITEMS.length} checklist items answered (sections A–I). Requirement call done.`, actor: architect, createdAt: callAt },
      { id: id('ACT'), type: 'Quotation uploaded', description: `${number} for ₹${row.quotation.toLocaleString('en-IN')} (actual price may vary ±20%).`, actor: architect, createdAt: estimate.quotation.uploadedAt },
      { id: id('ACT'), type: 'Shared by Sales', description: `${row.salesOwner} shared the quotation on WhatsApp; Under Negotiation.`, actor: row.salesOwner, createdAt: estimate.shared.at },
    )
  }
  if (row.stage === 'Closed' && estimate.shared) {
    estimate.dealClosedAt = shift(estimate.shared.at, 24 * 4)
    activities.unshift({ id: id('ACT'), type: 'Deal closed in Sales', description: 'Customer accepted the quotation; Sales is collecting the token payment.', actor: row.salesOwner, createdAt: estimate.dealClosedAt })
  }
  activities.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return estimate
}

// --- Projects ------------------------------------------------------------------------------------

interface ProjectRow extends Base {
  /** When the token was paid and the journey reached Architecture. */
  receivedAt: string
  handoverCallAt: string
  quotation: number
  token: number
  /** The phase the project is at now; 'handed' = handed over to Project Management. */
  at: PhaseId | 'handed'
  /** Final quotation against the rough one, in percent. */
  variance?: number
  /** Latest completion date (defaults to 14 Nov). */
  lastDoneAt?: string
  partial?: (project: Project) => void
}

const projectRows: ProjectRow[] = [
  // The Sales demo's Payment Received journey: token ₹2 L on 24 Oct, handover call 26 Oct (Sales demo dates).
  { journeyId: 'KX-2026-000196', name: 'Gurleen Kaur', city: 'Mohali', pincode: '160062', locality: 'Sector 70', architect: 'a-nikhil', salesOwner: 'Ishaan Bhatia', budget: '₹2–3 Cr', size: '2,500–3,000 sq ft', propertyType: 'Independent House', receivedAt: ist('2026-10-24', '11:00'), handoverCallAt: ist('2026-10-26', '11:00'), quotation: 2_45_00_000, token: 2_00_000, at: 'p5', lastDoneAt: ist('2026-11-09', '17:00'),
    partial: project => { project.steps.s5 = { data: { aTitle: 'Courtyard plan', aArea: '2,780 sq ft', aPlan: 'Design-A-floor-plans.pdf', aElevation: 'Design-A-elevation.jpg' }, savedAt: ist('2026-11-14', '18:30') } } },
  { journeyId: 'KX-2026-000190', name: 'Harpreet Sandhu', city: 'Mohali', pincode: '140308', locality: 'Sector 88', architect: 'a-shreya', salesOwner: 'Tanvi Arora', budget: '₹1.5–2 Cr', size: '2,000–2,500 sq ft', propertyType: 'Independent House', receivedAt: ist('2026-11-13', '15:00'), handoverCallAt: ist('2026-11-18', '12:00'), quotation: 1_72_00_000, token: 2_00_000, at: 'p1' },
  { journeyId: 'KX-2026-000184', name: 'Tarun Malik', city: 'Panchkula', pincode: '134109', locality: 'Sector 9', architect: 'a-shreya', salesOwner: 'Manish Kohli', budget: '₹3–4 Cr', size: '3,000–3,500 sq ft', propertyType: 'Duplex Villa', receivedAt: ist('2026-11-02', '12:00'), handoverCallAt: ist('2026-11-04', '11:00'), quotation: 3_10_00_000, token: 3_00_000, at: 'p2', lastDoneAt: ist('2026-11-04', '12:30'),
    partial: project => {
      for (const key of ['A4', 'A6', 'A7', 'B1', 'B2', 'B3', 'B6', 'B10', 'C1', 'C2', 'C3', 'D1', 'D3', 'D4', 'E1', 'F1', 'F2']) project.requirements[key] = sampleAnswer(key)
      project.requirements.D1 = 'G+2'
    } },
  { journeyId: 'KX-2026-000178', name: 'Simran Dhillon', city: 'Zirakpur', pincode: '140603', locality: 'Dhakoli', architect: 'a-nikhil', salesOwner: 'Ishaan Bhatia', budget: '₹1–1.5 Cr', size: '1,500–2,000 sq ft', propertyType: 'Independent House', receivedAt: ist('2026-10-20', '16:00'), handoverCallAt: ist('2026-10-22', '11:00'), quotation: 1_18_00_000, token: 2_00_000, at: 'p3', lastDoneAt: ist('2026-11-06', '17:00'),
    partial: project => complete(project, 's3a', ist('2026-11-12', '15:00'), project.architectId) },
  { journeyId: 'KX-2026-000171', name: 'Ankit Mittal', city: 'Chandigarh', pincode: '160020', locality: 'Sector 33', architect: 'a-farhan', salesOwner: 'Manish Kohli', budget: '₹2–3 Cr', size: '2,500–3,000 sq ft', propertyType: 'Independent House', receivedAt: ist('2026-09-25', '12:00'), handoverCallAt: ist('2026-09-27', '11:00'), quotation: 2_60_00_000, token: 2_00_000, at: 'cp1', lastDoneAt: ist('2026-11-12', '17:00'),
    partial: project => approveByCustomer(project, 'cp1', ist('2026-11-14', '16:00'), 'Customer approved Design B (rev 3) at our office.') },
  { journeyId: 'KX-2026-000165', name: 'Meenakshi Iyer', city: 'Gurugram', pincode: '122011', locality: 'Sector 57', architect: 'a-nikhil', salesOwner: 'Manish Kohli', budget: '₹4 Cr+', size: '3,500+ sq ft', propertyType: 'Duplex Villa', receivedAt: ist('2026-09-10', '12:00'), handoverCallAt: ist('2026-09-12', '11:00'), quotation: 4_40_00_000, token: 3_00_000, at: 'p7', lastDoneAt: ist('2026-11-08', '17:00'),
    partial: project => {
      complete(project, 's7a', ist('2026-11-11', '17:00'), project.architectId)
      project.steps.s7b = { data: { consultant: 'Voltline MEP Consultants', electrical: 'Electrical-layout-v1.pdf' }, savedAt: ist('2026-11-13', '18:00') }
    } },
  { journeyId: 'KX-2026-000161', name: 'Arvind Saini', city: 'Mohali', pincode: '160062', locality: 'Sector 66', architect: 'a-nikhil', salesOwner: 'Ishaan Bhatia', budget: '₹2–3 Cr', size: '2,500–3,000 sq ft', propertyType: 'Independent House', receivedAt: ist('2026-09-01', '12:00'), handoverCallAt: ist('2026-09-03', '11:00'), quotation: 2_30_00_000, token: 2_00_000, at: 'cp2',
    partial: project => askSignOff(project, 'cp2', ist('2026-11-15', '12:00'), 'Coordinated set checked; no open clashes.') },
  { journeyId: 'KX-2026-000158', name: 'Rohit Bhalla', city: 'Ludhiana', pincode: '141002', locality: 'Model Town', architect: 'a-shreya', salesOwner: 'Tanvi Arora', budget: '₹1.5–2 Cr', size: '2,000–2,500 sq ft', propertyType: 'Independent House', receivedAt: ist('2026-08-20', '12:00'), handoverCallAt: ist('2026-08-22', '11:00'), quotation: 1_90_00_000, token: 2_00_000, at: 'cp3', lastDoneAt: ist('2026-11-12', '12:00'), variance: 24,
    partial: project => askSignOff(project, 'cp3', ist('2026-11-13', '15:30'), 'Customer accepts the final quotation with the added basement; it is about 24% above the rough quotation.') },
  { journeyId: 'KX-2026-000152', name: 'Kavita Chawla', city: 'Kharar', pincode: '140301', locality: 'Sunny Enclave', architect: 'a-nikhil', salesOwner: 'Ishaan Bhatia', budget: '₹2–3 Cr', size: '2,000–2,500 sq ft', propertyType: 'Independent House', receivedAt: ist('2026-08-05', '12:00'), handoverCallAt: ist('2026-08-07', '11:00'), quotation: 2_20_00_000, token: 2_00_000, at: 'p12', lastDoneAt: ist('2026-11-10', '17:00'), variance: 5,
    partial: project => { project.payments.push({ id: id('PAY'), amount: 20_00_000, reference: 'NEFT-HDFC-88214', paidAt: ist('2026-11-12', '14:00'), recordedBy: userName(project.architectId) }) } },
  { journeyId: 'KX-2026-000147', name: 'Devinder Grewal', city: 'New Chandigarh', pincode: '140901', locality: 'Mullanpur', architect: 'a-farhan', salesOwner: 'Tanvi Arora', budget: '₹3–4 Cr', size: '3,000–3,500 sq ft', propertyType: 'Duplex Villa', receivedAt: ist('2026-07-20', '12:00'), handoverCallAt: ist('2026-07-22', '11:00'), quotation: 3_30_00_000, token: 3_00_000, at: 'p14', variance: 3.5 },
  { journeyId: 'KX-2026-000139', name: 'Sunita Rana', city: 'Panchkula', pincode: '134113', locality: 'Sector 15', architect: 'a-shreya', salesOwner: 'Manish Kohli', budget: '₹1–1.5 Cr', size: '1,500–2,000 sq ft', propertyType: 'Independent House', receivedAt: ist('2026-07-01', '12:00'), handoverCallAt: ist('2026-07-03', '11:00'), quotation: 1_25_00_000, token: 2_00_000, at: 'handed', variance: 3, lastDoneAt: ist('2026-11-10', '12:00') },
]

/** A sample answer for a checklist item: the item's example, or its first option. */
function sampleAnswer(key: string) {
  const item = CHECKLIST_ITEMS.find(entry => entry.key === key)!
  if (item.kind === 'yesno') return ['D12', 'D13', 'D16', 'D11', 'E8', 'G5', 'G9', 'H5', 'H10', 'H11', 'H12', 'F1', 'C7', 'G4', 'H3'].includes(key) ? 'Yes' : 'No'
  return item.example ?? item.options?.[0] ?? ''
}

const roundTo = (amount: number, step: number) => Math.round(amount / step) * step

/** Sample answers for a done stage, consistent with the project. */
function sampleData(project: Project, step: StepId, variance: number): Record<string, string> {
  const rough = project.handover.quotation.amount
  const final = roundTo(rough * (1 + variance / 100), 50_000)
  const suffix = project.journeyId.slice(-6)
  const contractor = project.customer.city === 'Gurugram' ? 'Aravali Infra Builders' : 'Shivalik Builders'
  switch (step) {
    case 's1': return { callAt: project.handover.handoverCallAt, attendees: 'Customer, architect and Sales', commitments: `${project.sales.packageType} package as quoted in ${project.handover.quotation.number}; two design options within three weeks of the requirements.`, profile: `${project.sales.decisionMaker === 'Self' ? 'Customer decides' : 'Family decides together'}; prefers WhatsApp updates.` }
    case 's3a': return { verifiedBy: 'Adv. Ritika Sood (KENNIX Legal)', documents: 'Sale-deed.pdf, Title-search.pdf', result: 'Clear', remarks: 'Title clear for 30 years; layout approved.' }
    case 's3b': return { consultant: 'Geo-Tech Labs, Mohali', soilReport: 'Soil_Test_Report.pdf', survey: 'Plot_Survey_Drawing.pdf', bearing: '18 t/m²', result: 'Clear', remarks: '' }
    case 's4': return { fsi: '1.75', setbacks: 'Front 3 m · Rear 2 m · Sides 1.5 m', maxFloors: 'G+2', regulations: 'Local building bye-laws: height up to 11 m, ground coverage 60%, two car parks on the plot.', limitations: 'Plot is 0.4 m below road level.', feasible: 'Feasible' }
    case 's5': return { aTitle: 'Courtyard plan', aArea: project.sales.approxBuiltArea.split('–')[0] + ' sq ft', aPlan: 'Design-A-floor-plans.pdf', aElevation: 'Design-A-elevation.jpg', bTitle: 'Linear plan', bArea: project.sales.approxBuiltArea.split('–')[0] + ' sq ft', bPlan: 'Design-B-floor-plans.pdf', bElevation: 'Design-B-elevation.jpg', notes: '' }
    case 's6': return { chosen: 'Design A', revision: 'Design-A-rev2.pdf', agreed: 'Bigger kitchen with a utility, pooja room moved to the north-east, staircase on the west side.' }
    case 's7a': return { engineer: 'Er. Gaurav Talwar', foundation: 'Isolated footings at 1.8 m', drawings: 'Structural-drawings.pdf', notes: '' }
    case 's7b': return { consultant: 'Voltline MEP Consultants', electrical: 'Electrical-layout.pdf', plumbing: 'Plumbing-layout.pdf', mechanical: '', notes: '' }
    case 's8': return { meetingAt: '', clashes: 'Two beam–duct clashes on the first floor; ducts rerouted through the false ceiling.', drawingSet: 'Coordinated-set-R1.pdf' }
    case 's9': return { contractor, boq: `BOQ-${suffix}.xlsx`, amount: String(roundTo(final * 0.97, 10_000)), notes: '' }
    case 's10': return { number: `FQ-${suffix}`, amount: String(final), specification: project.sales.packageType, file: `FQ-${suffix}.pdf`, discussedAt: '', response: 'Customer agrees to the final quotation and the specifications.' }
    case 's11': return { number: `TPA-${suffix}`, contractor, customerSigned: '', contractorSigned: '', kennixSigned: '', file: `TPA-${suffix}-signed.pdf` }
    case 's13': return { authority: project.customer.city === 'Panchkula' ? 'MC Panchkula' : project.customer.city === 'Gurugram' ? 'DTCP Haryana' : 'GMADA', permit: `BP/${suffix}/2026`, approvedOn: '', gfc: 'GFC-drawings.pdf', gfcIssuedOn: '', other: 'Electricity and water connections applied for.' }
    case 's14': return { meetingAt: '', projectManager: 'Rajat Khurana', contractor, notes: 'Site handed over with GFC set and BOQ.' }
    default: return {}
  }
}

function complete(project: Project, step: StepId, at: string, actorId: string, data?: Record<string, string>) {
  project.steps[step] = { data: data ?? project.steps[step]?.data ?? {}, completedAt: at, completedBy: userName(actorId) }
}

function askSignOff(project: Project, checkpoint: CheckpointId, at: string, note: string) {
  const record = project.checkpoints[checkpoint] ?? { returns: [] }
  if (checkpoint === 'cp1' || checkpoint === 'cp3') record.customerApproval = { at: shift(at, -3), mode: 'In person', notes: note, recordedBy: userName(project.architectId) }
  record.requested = { at, by: userName(project.architectId), note }
  project.checkpoints[checkpoint] = record
  project.activities.unshift({ id: id('ACT'), type: 'Sign-off requested', description: `${PHASES.find(phase => phase.checkpoint === checkpoint)!.label}: ${note}`, actor: userName(project.architectId), createdAt: at })
}

/** The customer approved checkpoint 1 or 3, which completes it (CRM corrections, item 9). */
function approveByCustomer(project: Project, checkpoint: CheckpointId, at: string, note: string) {
  const architect = userName(project.architectId)
  const phase = PHASES.find(item => item.checkpoint === checkpoint)!
  project.checkpoints[checkpoint] = {
    returns: [],
    customerApproval: { at: shift(at, -1), mode: 'In person', notes: note, recordedBy: architect },
    signedOff: { at, by: architect, note: '', byCustomer: true },
  }
  project.activities.unshift(
    { id: id('ACT'), type: 'Customer approval', description: `${phase.label}: customer approved (In person).`, actor: architect, createdAt: shift(at, -1) },
    { id: id('ACT'), type: 'Checkpoint complete', description: `${phase.label}: ${phase.title}. The customer approved it, so the next stage is open.`, actor: architect, createdAt: at },
  )
  project.activities.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function buildProject(row: ProjectRow): Project {
  const architect = userName(row.architect)
  const customer = customerOf(row)
  const sales = salesBriefOf(row)
  const number = `QT-${row.journeyId.slice(-6)}`
  const project: Project = {
    journeyId: row.journeyId, reference: teamReference('PR', row.journeyId), architectId: row.architect, receivedAt: row.receivedAt, customer, sales,
    handover: {
      reference: teamReference('SH', row.journeyId), owner: row.salesOwner,
      quotation: { number, amount: row.quotation, fileName: `${number}.pdf` },
      token: { amount: row.token, paidAt: row.receivedAt, reference: `UTR${row.journeyId.slice(-6)}0042` },
      handoverCallAt: row.handoverCallAt,
    },
    requirements: {}, steps: {}, checkpoints: {}, discussions: [], payments: [], comments: [],
    activities: [{ id: id('ACT'), type: 'Received from Sales', description: `Token ${row.token / 1_00_000} L received by ${row.salesOwner}; handed over to ${architect}. Handover call ${new Date(row.handoverCallAt).toLocaleDateString('en-IN')}.`, actor: row.salesOwner, createdAt: row.receivedAt }],
  }
  project.requirements = requirementsFromSales(project)

  // Spread the done phases evenly between the handover call and the last completion.
  const stop = row.at === 'handed' ? PHASES.length : PHASES.findIndex(phase => phase.id === row.at)
  const start = new Date(row.handoverCallAt).getTime() + 2 * 3600_000
  const end = new Date(row.lastDoneAt ?? ist('2026-11-14', '17:00')).getTime()
  const gap = stop > 1 ? (end - start) / (stop - 1) : 0
  const users = previewUsers
  for (let index = 0; index < stop; index += 1) {
    const phase = PHASES[index]
    const at = new Date(start + gap * index).toISOString()
    if (phase.checkpoint && customerApprovalCompletes(project, phase.checkpoint)) {
      approveByCustomer(project, phase.checkpoint, at, phase.checkpoint === 'cp1' ? 'Approved the revised Design A.' : 'Accepted the final quotation and specifications.')
      continue
    }
    if (phase.checkpoint) {
      const signer = signOffBy(project, phase.checkpoint, users) === 'head' ? 'a-leena' : 'a-farhan'
      const record = { returns: [] as { at: string; by: string; reason: string }[] }
      project.checkpoints[phase.checkpoint] = {
        ...record,
        ...(phase.checkpoint === 'cp1' || phase.checkpoint === 'cp3' ? { customerApproval: { at: shift(at, -26), mode: 'In person' as const, notes: phase.checkpoint === 'cp1' ? 'Approved the revised Design A.' : 'Accepted the final quotation and specifications.', recordedBy: architect } } : {}),
        requested: { at: shift(at, -24), by: architect, note: 'Ready for sign-off.' },
        signedOff: { at, by: userName(signer), note: 'Checked and approved.' },
      }
      project.activities.unshift({ id: id('ACT'), type: 'Checkpoint signed off', description: `${phase.label}: ${phase.title}.`, actor: userName(signer), createdAt: at })
      continue
    }
    for (const step of phase.steps) {
      if (step === 's2') {
        for (const item of CHECKLIST_ITEMS) project.requirements[item.key] ||= sampleAnswer(item.key)
        project.requirements.D1 = 'G+1'
      }
      if (step === 's6') {
        project.discussions.push(
          { id: id('DIS'), at: shift(at, -24 * 6), preferred: 'Undecided', changes: 'Liked both; asked for a bigger kitchen in Design A and a front lawn in Design B.', recordedBy: architect },
          { id: id('DIS'), at: shift(at, -24), preferred: 'Design A', changes: 'Going with Design A; move the pooja room to the north-east and the staircase to the west.', recordedBy: architect },
        )
      }
      const data = sampleData(project, step, row.variance ?? 4)
      for (const key of ['meetingAt', 'discussedAt']) if (key in data) data[key] = shift(at, -48)
      for (const key of ['customerSigned', 'contractorSigned', 'kennixSigned', 'approvedOn', 'gfcIssuedOn']) if (key in data) data[key] = shift(at, -24).slice(0, 10)
      if (step === 's12') {
        const due = Math.round(Number(project.steps.s10!.data.amount) * 0.2)
        project.payments.push({ id: id('PAY'), amount: due - row.token, reference: `NEFT-ICICI-${row.journeyId.slice(-5)}`, paidAt: shift(at, -4), recordedBy: architect })
      }
      complete(project, step, at, row.architect, data)
      project.activities.unshift({ id: id('ACT'), type: 'Stage done', description: `Stage ${STEP_CODES[step]}: ${STEP_TITLES[step]}.`, actor: architect, createdAt: at })
    }
  }
  if (row.at === 'handed') {
    const done = project.steps.s14!
    project.handedOver = { at: done.completedAt!, projectManager: done.data.projectManager, by: architect }
    project.activities.unshift({ id: id('ACT'), type: 'Handed over to Project Management', description: `Joint handover meeting held; ${done.data.projectManager} (Project Manager) takes the project forward.`, actor: architect, createdAt: done.completedAt! })
  }
  row.partial?.(project)
  project.comments = sampleComments(project, row)
  project.activities.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return project
}

const STEP_CODES: Record<StepId, string> = { s1: '1', s2: '2', s3a: '3A', s3b: '3B', s4: '4', s5: '5', s6: '6', s7a: '7A', s7b: '7B', s8: '8', s9: '9', s10: '10', s11: '11', s12: '12', s13: '13', s14: '14' }
const STEP_TITLES: Record<StepId, string> = {
  s1: 'Sales to Architecture & CRM handover', s2: 'Detailed customer requirement gathering', s3a: 'Land document verification', s3b: 'Soil testing & land survey',
  s4: 'Technical feasibility assessment', s5: 'Two architectural designs', s6: 'Customer discussion & design modifications', s7a: 'Structural design', s7b: 'MEP design',
  s8: 'Integrated design coordination', s9: 'BOQ & final construction cost estimation', s10: 'Final quotation discussion', s11: 'Tri-party agreement',
  s12: 'Initial payment collection', s13: 'Statutory approvals & GFC drawings', s14: 'Handover to Project Management team',
}

function sampleComments(project: Project, row: ProjectRow): Comment[] {
  const architect = userName(row.architect)
  return [
    { id: id('CMT'), text: `Handover call with ${row.salesOwner}: customer wants the ${project.sales.packageType} package on ${project.sales.plotSize.toLowerCase()} (${project.sales.dimensions}).`, author: architect, createdAt: shift(row.handoverCallAt, 1) },
  ]
}

export function createInitialState(): ArchitectureState {
  counter = 0
  return {
    estimates: estimateRows.map(buildEstimate),
    projects: projectRows.map(buildProject).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)),
  }
}

/** The Sales demo journeys this demo continues (Interested and later). */
export const SALES_DEMO_JOURNEYS = ['KX-2026-000196', 'KX-2026-000201', 'KX-2026-000205', 'KX-2026-000209', 'KX-2026-000212', 'KX-2026-000215']
