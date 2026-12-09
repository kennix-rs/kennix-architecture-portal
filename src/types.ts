/**
 * Architecture & CRM domain ("Architecture CRM page", 2026-11-29). The Architecture team works on a
 * journey twice:
 * - **Estimates:** once Sales marks a customer Interested, the architect takes the requirements on a
 *   call and uploads the rough quotation (actual price may vary ±20%); Sales shares it and negotiates.
 * - **Projects:** once the customer pays the token (Sales "Payment Received"), the journey is handed
 *   over and follows the KENNIX master process flow: 14 stages with 4 approval checkpoints, ending in
 *   the handover to the Project Management team.
 */

export type Role = 'architect' | 'team_lead' | 'head'

export interface User {
  id: string
  name: string
  email: string
  role: Role
  title: string
  initials: string
  managerId?: string
}

export type PackageType = 'Basic' | 'Standard' | 'Luxury' | 'Ultra Luxury'
export type SalesPropertyType = 'Independent House' | 'Duplex Villa' | 'Standalone Apartment' | 'Commercial'

export interface Customer {
  name: string
  mobile: string
  email: string
  location: string
  city: string
  state: string
  pincode: string
}

/** What Sales recorded at the meeting and the site visit (Sales portal, DOMAIN.md §9). */
export interface SalesBrief {
  customerType: 'Individual' | 'Group of People'
  propertyType: SalesPropertyType
  landStatus: 'Own Land' | 'Need to Source Land'
  budget: string
  paymentPlan: 'Self' | 'Loan' | '50:50'
  plotSize: string
  dimensions: string
  approxBuiltArea: string
  packageType: PackageType
  decisionMaker: 'Self' | 'Dependent'
  roadWidth: string
  roadFacingWidth: string
  soilTest: 'OK' | 'Not OK'
  borewell: 'Yes' | 'No'
  sitePhotos: string[]
}

export interface Activity {
  id: string
  type: string
  description: string
  actor: string
  createdAt: string
}

export interface Comment {
  id: string
  text: string
  author: string
  createdAt: string
}

// --- Estimates (Interested → Under Negotiation → Closed, before the token) ---------------------

/** Where the journey is in Sales while the architect prepares the rough quotation. */
export type SalesStage = 'Interested' | 'Under Negotiation' | 'Closed'

export interface RoughQuotation {
  number: string
  amount: number
  fileName: string
  notes: string
  uploadedBy: string
  uploadedAt: string
}

/**
 * A discount on the project price (CRM corrections 2, item 16): on the package (a percentage or an
 * amount) or on KENNIX's 9.2% commission (a percentage). One record with Sales; it applies once the
 * requester's Team Lead (or the Head), or the Super Admin, approves it.
 */
export interface Discount {
  id: string
  kind: 'package' | 'commission'
  type: 'percent' | 'amount'
  value: number
  reason: string
  team: 'Sales' | 'Architecture'
  requestedById: string
  requestedBy: string
  requestedAt: string
  status: 'Pending' | 'Approved' | 'Rejected'
  decidedBy?: string
  decidedAt?: string
  note?: string
}

export interface Estimate {
  journeyId: string
  /** Sales handoff reference, KX-SH-<year>-<number>. */
  salesReference: string
  architectId: string
  salesOwner: string
  salesStage: SalesStage
  interestedAt: string
  customer: Customer
  sales: SalesBrief
  /** Discount requests (from Sales and the architect) and decisions; the price is worked out from the package. */
  pricing?: { discounts: Discount[] }
  /**
   * The call with the customer, the architect and Sales that takes the requirements. It is done when
   * the architect submits the Client Requirement form (`done` is when and by whom).
   */
  requirementCall: { at: string; done?: { at: string; by: string } }
  /**
   * The Client Requirement form: the requirement checklist (sections A–I), item key → answer. Starts
   * with what Sales recorded; a draft can be saved until it is submitted. Once the token is paid it
   * becomes the project's stage 2 answers.
   */
  requirements: Record<string, string>
  requirementsSavedAt?: string
  quotation?: RoughQuotation
  /** When Sales shared the quotation with the customer on WhatsApp (moves Sales to Under Negotiation). */
  shared?: { at: string; by: string }
  /** Sales "Closed": the customer accepted the quotation; the token payment is still to come. */
  dealClosedAt?: string
  activities: Activity[]
}

// --- Projects (the master process flow) -------------------------------------------------------

/** A stage's own work. Stages 3 and 7 have two parallel parts (3A/3B and 7A/7B). */
export type StepId = 's1' | 's2' | 's3a' | 's3b' | 's4' | 's5' | 's6' | 's7a' | 's7b' | 's8' | 's9' | 's10' | 's11' | 's12' | 's13' | 's14'
export type CheckpointId = 'cp1' | 'cp2' | 'cp3' | 'cp4'
export type PhaseId = 'p1' | 'p2' | 'p3' | 'p4' | 'p5' | 'p6' | 'cp1' | 'p7' | 'p8' | 'cp2' | 'p9' | 'p10' | 'cp3' | 'p11' | 'p12' | 'p13' | 'cp4' | 'p14'

/** One stage's answers. Values are kept as text (file fields hold the file names); the rules check them. */
export interface StepRecord {
  data: Record<string, string>
  savedAt?: string
  completedAt?: string
  completedBy?: string
}

export type ApprovalMode = 'In person' | 'Video call' | 'WhatsApp' | 'Email'

/**
 * An approval checkpoint. Checkpoints 1 and 3 also need the customer's approval. The architect asks
 * for sign-off; a Team Lead or the Head of Architecture (never the project's own architect) signs off
 * or sends it back.
 */
/**
 * The customer asked for changes instead of approving (CRM corrections 2, item 14): recorded by the
 * architect, or by the customer in their account ("Customer Portal", with the support ticket). It is a
 * rejected case, with reminders every 3 working hours, until the architect re-submits the revised version.
 */
export interface CustomerRejection {
  at: string
  mode: ApprovalMode | 'Customer Portal'
  reason: string
  /** The customer's name. */
  by: string
  recordedBy: string
  ticket?: string
  /** When the architect and their Team Lead were emailed (the first one at once). */
  reminders?: string[]
  resubmitted?: { at: string; by: string; note: string; files: string }
}

export interface CheckpointRecord {
  customerApproval?: { at: string; mode: ApprovalMode | 'Customer Portal'; notes: string; recordedBy: string }
  rejections?: CustomerRejection[]
  requested?: { at: string; by: string; note: string }
  /** `byCustomer`: completed by the customer's approval, with no internal sign-off (checkpoints 1 and 3). */
  signedOff?: { at: string; by: string; note: string; byCustomer?: boolean }
  returns: { at: string; by: string; reason: string }[]
}

/** Stage 6: each discussion with the customer about the two designs. */
export interface Discussion {
  id: string
  at: string
  preferred: 'Design A' | 'Design B' | 'Undecided'
  changes: string
  recordedBy: string
}

/** Stage 12: money received towards the 20% initial payment (recorded with Finance & Accounts). */
/** A payment towards the 20%, recorded by Finance. The API sends no amount or reference (CRM corrections 2: money is Finance's). */
export interface Payment {
  id: string
  amount?: number
  reference?: string
  paidAt: string
  recordedBy: string
}

/** What Sales handed over with the token payment. */
export interface SalesHandover {
  reference: string
  owner: string
  quotation: { number: string; amount: number; fileName: string }
  token: { amount: number; paidAt: string; reference: string }
  handoverCallAt: string
}

export interface Project {
  journeyId: string
  /** Project reference, KX-PR-<year>-<number>: the same one the customer sees in the Client Portal. */
  reference: string
  architectId: string
  receivedAt: string
  customer: Customer
  sales: SalesBrief
  handover: SalesHandover
  /** Stage 2 checklist (sections A–I): item key → answer. */
  requirements: Record<string, string>
  steps: Partial<Record<StepId, StepRecord>>
  checkpoints: Partial<Record<CheckpointId, CheckpointRecord>>
  discussions: Discussion[]
  payments: Payment[]
  /** Finance has confirmed the full 20% initial payment (stage 12). */
  initialPaid?: boolean
  /** Set by stage 14: the project now belongs to the Project Management team and is read-only here. */
  handedOver?: { at: string; projectManager: string; by: string }
  comments: Comment[]
  activities: Activity[]
}

export interface ArchitectureState {
  estimates: Estimate[]
  projects: Project[]
}
