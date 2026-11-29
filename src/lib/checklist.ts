/**
 * "Architecture Team – Customer Requirement Checklist" (Architecture CRM page, sections A–I), taken at
 * stage 2 (detailed customer requirement gathering). Every item from the document is here, in its order.
 * Items marked `required` must be answered before stage 2 can be marked done (preview default, to confirm);
 * the rest can be left blank or answered later in the customer discussions.
 */

export type ItemKind = 'text' | 'long' | 'choice' | 'yesno'

export interface ChecklistItem {
  key: string
  label: string
  kind: ItemKind
  options?: readonly string[]
  required?: boolean
  /** Placeholder, also used by the demo data as a sample answer. */
  example?: string
}

export interface ChecklistSection {
  id: string
  title: string
  note?: string
  items: ChecklistItem[]
}

const YES_NO = ['Yes', 'No'] as const
const text = (key: string, label: string, example: string, required = false): ChecklistItem => ({ key, label, kind: 'text', example, required })
const long = (key: string, label: string, example: string, required = false): ChecklistItem => ({ key, label, kind: 'long', example, required })
const choice = (key: string, label: string, options: readonly string[], required = false): ChecklistItem => ({ key, label, kind: 'choice', options, required })
const yesNo = (key: string, label: string, required = false): ChecklistItem => ({ key, label, kind: 'yesno', options: YES_NO, required })

export const ARCHITECTURAL_STYLES = ['Modern', 'Traditional', 'Classical', 'Minimalist', 'Luxury', 'Tropical'] as const

export const CHECKLIST: ChecklistSection[] = [
  { id: 'A', title: 'Basic customer & project details', items: [
    text('A1', 'Customer name and contact details', 'Name, mobile, email', true),
    text('A2', 'Project location and site address', 'Plot address with pincode', true),
    choice('A3', 'Type of construction', ['Independent house', 'Villa', 'Duplex', 'Apartment', 'Farmhouse'], true),
    choice('A4', 'Purpose', ['Self-occupation', 'Rental', 'Investment', 'Commercial use'], true),
    text('A5', 'Total construction budget', '₹2.5 Cr', true),
    text('A6', 'Expected construction start date', 'Apr 2027', true),
    text('A7', 'Expected completion date', 'Mar 2028', true),
    text('A8', 'Primary decision-maker and authorized approver', 'Customer and spouse', true),
  ] },
  { id: 'B', title: 'Land & property details', items: [
    choice('B1', 'Land ownership documents', ['Received', 'Pending'], true),
    choice('B2', 'Registered sale deed', ['Received', 'Pending', 'Not registered yet'], true),
    text('B3', 'Plot number and survey number', 'Plot 214, Khasra 56/2', true),
    text('B4', 'Total plot area', '2,500 sq ft', true),
    text('B5', 'Plot dimensions – length and width', '40 ft × 60 ft', true),
    choice('B6', 'Plot facing', ['East', 'West', 'North', 'South'], true),
    choice('B7', 'Approved layout documents, where applicable', ['Received', 'Pending', 'Not applicable']),
    choice('B8', 'Existing land survey report, if available', ['Received', 'Not available']),
    text('B9', 'Road width and accessibility', '30 ft road, good access', true),
    choice('B10', 'Corner plot or regular plot', ['Corner plot', 'Regular plot'], true),
    text('B11', 'Existing structures on the land', 'None'),
    text('B12', 'Electricity, water and drainage availability', 'All three at the plot boundary'),
    text('B13', 'Existing building permissions, if any', 'None'),
    long('B14', 'Known easements, disputes or land restrictions', 'None known'),
  ] },
  { id: 'C', title: 'Family & lifestyle requirements', items: [
    text('C1', 'Number of family members', '5', true),
    text('C2', 'Number of adults and children', '3 adults, 2 children'),
    text('C3', 'Senior citizens in the family', '1'),
    text('C4', 'Accessibility or special mobility requirements', 'Ground-floor bedroom for the parent'),
    choice('C5', 'Frequency of guest visits', ['Rarely', 'Monthly', 'Weekly', 'Often']),
    choice('C6', 'Joint family or nuclear family', ['Joint family', 'Nuclear family']),
    yesNo('C7', 'Work-from-home requirements'),
    text('C8', 'Pets and their space requirements', 'None'),
    text('C9', 'Future family expansion requirements', 'One more room later'),
    choice('C10', 'Privacy requirements', ['Standard', 'High']),
  ] },
  { id: 'D', title: 'Building & floor requirements', items: [
    choice('D1', 'Number of floors', ['G', 'G+1', 'G+2', 'G+3', 'G+4'], true),
    text('D2', 'Expected built-up area', '2,800 sq ft', true),
    text('D3', 'Number of bedrooms', '4', true),
    text('D4', 'Number of master bedrooms', '2'),
    text('D5', 'Number of bathrooms', '5'),
    choice('D6', 'Attached or common bathrooms', ['All attached', 'Attached and common']),
    text('D7', 'Living room requirements', 'Large living facing the garden'),
    yesNo('D8', 'Separate formal and family living rooms'),
    text('D9', 'Dining area', '8-seater, next to the kitchen'),
    choice('D10', 'Kitchen', ['Open', 'Closed', 'Modular']),
    yesNo('D11', 'Utility and washing area'),
    yesNo('D12', 'Pooja room'),
    yesNo('D13', 'Guest bedroom'),
    yesNo('D14', 'Study room or home office'),
    yesNo('D15', 'Walk-in wardrobe or dressing room'),
    yesNo('D16', 'Storeroom'),
    text('D17', 'Balcony requirements', 'Balcony off each first-floor bedroom'),
    yesNo('D18', 'Servant room'),
    yesNo('D19', 'Basement requirements'),
    yesNo('D20', 'Home theatre or entertainment room'),
    yesNo('D21', 'Gym or recreational room'),
    text('D22', 'Terrace utilization', 'Terrace garden and sit-out'),
    yesNo('D23', 'Future floor expansion'),
    yesNo('D24', 'Separate entrance for rental portions'),
  ] },
  { id: 'E', title: 'Architectural design & elevation preferences', note: 'Styles: Modern · Traditional · Classical · Minimalist · Luxury · Tropical', items: [
    choice('E1', 'Preferred architectural style', ARCHITECTURAL_STYLES, true),
    text('E2', 'Reference images or sample house designs', 'Shared on WhatsApp (3 images)'),
    text('E3', 'Exterior colour preferences', 'White and wood tones'),
    text('E4', 'Front elevation preferences', 'Clean lines, louvres'),
    text('E5', 'Ceiling height preferences', '10 ft 6 in'),
    choice('E6', 'Natural lighting requirements', ['Standard', 'High']),
    choice('E7', 'Ventilation requirements', ['Standard', 'Cross-ventilation in every room']),
    yesNo('E8', 'Large windows or glass doors'),
    yesNo('E9', 'Double-height living area'),
    yesNo('E10', 'Open spaces and courtyards'),
    text('E11', 'Interior design theme', 'Contemporary'),
    text('E12', 'Privacy and security preferences', 'Screened front, CCTV'),
  ] },
  { id: 'F', title: 'Vastu requirements', items: [
    yesNo('F1', 'Whether Vastu compliance is required', true),
    choice('F2', 'Strict or flexible Vastu compliance', ['Strict', 'Flexible', 'Not needed']),
    choice('F3', 'Main entrance direction', ['East', 'North', 'North-east', 'West', 'South', 'No preference']),
    choice('F4', 'Kitchen direction', ['South-east', 'North-west', 'No preference']),
    choice('F5', 'Master bedroom direction', ['South-west', 'South', 'West', 'No preference']),
    choice('F6', 'Pooja room direction', ['North-east', 'East', 'North', 'No preference']),
    text('F7', 'Staircase placement preferences', 'South or west side'),
    text('F8', 'Water tank and sump placement preferences', 'Sump north-east, tank south-west'),
    text('F9', 'Customer-appointed Vastu consultant, if any', 'None'),
  ] },
  { id: 'G', title: 'Parking & external development', items: [
    text('G1', 'Number of cars', '2', true),
    text('G2', 'Two-wheeler parking', '2'),
    choice('G3', 'Covered or open parking', ['Covered', 'Open', 'Both']),
    yesNo('G4', 'Electric vehicle charging provision'),
    yesNo('G5', 'Garden and landscaping'),
    yesNo('G6', 'Children’s play area'),
    yesNo('G7', 'Swimming pool'),
    yesNo('G8', 'Outdoor seating area'),
    yesNo('G9', 'Compound wall'),
    text('G10', 'Main gate preferences', 'Sliding gate, MS with wood panels'),
    yesNo('G11', 'Terrace garden'),
    yesNo('G12', 'Outdoor kitchen or barbecue area'),
    yesNo('G13', 'Pet area'),
  ] },
  { id: 'H', title: 'Electrical, plumbing & smart home requirements', note: 'Generally coordinated by the architect with the MEP (mechanical, electrical and plumbing) team.', items: [
    text('H1', 'Air-conditioning requirements', 'Split ACs in bedrooms and living'),
    yesNo('H2', 'Solar panel installation'),
    yesNo('H3', 'Solar water heater'),
    choice('H4', 'Power backup', ['Inverter', 'Generator', 'Both', 'None']),
    yesNo('H5', 'CCTV surveillance'),
    yesNo('H6', 'Smart home automation'),
    text('H7', 'Internet and networking', 'Fibre with Wi-Fi on every floor'),
    yesNo('H8', 'Lift requirements'),
    yesNo('H9', 'Borewell requirements'),
    yesNo('H10', 'Underground water sump'),
    yesNo('H11', 'Overhead water tank'),
    yesNo('H12', 'Rainwater harvesting'),
    yesNo('H13', 'Water softener and filtration system'),
    text('H14', 'Sewage and drainage requirements', 'Municipal sewer connection'),
    text('H15', 'Electrical appliance requirements', 'Standard appliances, EV charger'),
    text('H16', 'Fire and safety requirements', 'Smoke detectors, extinguishers'),
    choice('H17', 'Centralized or individual water heating', ['Centralized', 'Individual']),
  ] },
  { id: 'I', title: 'Budget & material preferences', items: [
    text('I1', 'Overall project budget', '₹2.8 Cr', true),
    text('I2', 'Construction budget excluding interiors', '₹2.45 Cr'),
    text('I3', 'Interior design budget', '₹35 L'),
    choice('I4', 'Standard, premium or luxury specifications', ['Standard', 'Premium', 'Luxury'], true),
    choice('I5', 'Flooring preferences', ['Marble', 'Granite', 'Tiles', 'Wood', 'Mixed']),
    text('I6', 'Door and window material preferences', 'Teak doors, UPVC windows'),
    text('I7', 'Kitchen material preferences', 'Quartz counter, acrylic shutters'),
    text('I8', 'Bathroom fittings preferences', 'Jaquar or equivalent'),
    text('I9', 'Preferred material brands, if any', 'None'),
    yesNo('I10', 'Energy-efficient and sustainable materials'),
    choice('I11', 'Budget flexibility', ['Fixed', 'Up to 10%', 'Up to 20%']),
    yesNo('I12', 'Phase-wise construction requirements'),
  ] },
]

export const CHECKLIST_ITEMS = CHECKLIST.flatMap(section => section.items)

/** Answered items per section, for the progress shown on the Requirements tab. */
export function sectionProgress(section: ChecklistSection, answers: Record<string, string>) {
  const answered = section.items.filter(item => (answers[item.key] ?? '').trim()).length
  const required = section.items.filter(item => item.required)
  const requiredMissing = required.filter(item => !(answers[item.key] ?? '').trim()).length
  return { answered, total: section.items.length, requiredMissing }
}

/** Required checklist items still blank, as "A5 Total construction budget". */
export function requirementsMissing(answers: Record<string, string>) {
  return CHECKLIST_ITEMS.filter(item => item.required && !(answers[item.key] ?? '').trim()).map(item => `${item.key} ${item.label}`)
}
