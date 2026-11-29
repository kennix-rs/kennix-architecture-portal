import { formatINR } from '../lib/utils'
import type { Customer, PackageType, SalesBrief } from '../types'
import { Fact } from './arch'
import { Card } from './ui'

/** The website's per-sq-ft package rates (as in the Sales portal and the backend `Package` table). */
export const PACKAGE_RATES: Record<PackageType, number> = { Basic: 1800, Standard: 2000, Luxury: 2200, 'Ultra Luxury': 2500 }

function packageLine(brief: SalesBrief) {
  const [area] = (brief.approxBuiltArea.match(/\d[\d,]*/g) ?? []).map(part => Number(part.replace(/,/g, '')))
  const cost = area ? ` · about ${formatINR(area * PACKAGE_RATES[brief.packageType])} for ${brief.approxBuiltArea}` : ''
  return `${brief.packageType} · ₹${PACKAGE_RATES[brief.packageType].toLocaleString('en-IN')}/sq ft${cost}`
}

/** What Sales recorded, with the package on top (Sales CRM feedback: shown above the architect). */
export function SalesBriefCard({ brief, owner }: { brief: SalesBrief; owner: string }) {
  return <Card className="p-5">
    <h2 className="text-sm font-bold text-slate-900">Sales summary</h2>
    <p className="mt-1 text-xs text-slate-500">From the meeting and site visit by {owner}</p>
    <dl className="mt-4 grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Fact label="Package" value={packageLine(brief)}/></div>
      <Fact label="Property type" value={brief.propertyType}/><Fact label="Customer" value={brief.customerType}/>
      <Fact label="Customer budget" value={brief.budget}/><Fact label="Payment plan" value={brief.paymentPlan}/>
      <Fact label="Plot size" value={brief.plotSize}/><Fact label="Dimensions (ft)" value={brief.dimensions}/>
      <Fact label="Approx. built area" value={brief.approxBuiltArea}/><Fact label="Decision maker" value={brief.decisionMaker}/>
      <Fact label="Road" value={`${brief.roadWidth} road · ${brief.roadFacingWidth} facing`}/><Fact label="Soil (verbal) · borewell" value={`${brief.soilTest} · ${brief.borewell === 'Yes' ? 'borewell' : 'no borewell'}`}/>
      <div className="sm:col-span-2"><Fact label="Site photos" value={brief.sitePhotos.join(', ')}/></div>
    </dl>
  </Card>
}

export function CustomerCard({ customer }: { customer: Customer }) {
  return <Card className="p-5">
    <h2 className="text-sm font-bold text-slate-900">Customer</h2>
    <dl className="mt-4 grid gap-4 sm:grid-cols-2">
      <Fact label="Mobile" value={customer.mobile}/><Fact label="Email" value={customer.email}/>
      <div className="sm:col-span-2"><Fact label="Site address" value={`${customer.location}, ${customer.city}, ${customer.state} ${customer.pincode}`}/></div>
    </dl>
  </Card>
}
