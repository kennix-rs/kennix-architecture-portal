import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { Role } from '../types'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

/**
 * The preview runs on a demo clock so the sample data always looks current: it starts at
 * Monday 16 Nov 2026, 10:00 IST (the same as the Sales preview) and moves forward with real time.
 * On the backend (VITE_DATA_MODE=api) it is the real time, which the backend checks dates against.
 */
export const REFERENCE_NOW = new Date('2026-11-16T10:00:00+05:30')
const pageLoadedAt = Date.now()
const REAL_TIME = import.meta.env.VITE_DATA_MODE === 'api'
export function now() {
  return REAL_TIME ? new Date() : new Date(REFERENCE_NOW.getTime() + (Date.now() - pageLoadedAt))
}

export function formatDate(value?: string, includeTime = true) {
  if (!value) return 'Not set'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(includeTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(date)
}

export function formatINR(amount: number) {
  if (amount >= 1_00_00_000) return `₹${(amount / 1_00_00_000).toFixed(2).replace(/\.?0+$/, '')} Cr`
  if (amount >= 1_00_000) return `₹${(amount / 1_00_000).toFixed(2).replace(/\.?0+$/, '')} L`
  return `₹${amount.toLocaleString('en-IN')}`
}

/** Whole rupees from what was typed ("2,45,00,000", "₹ 2450000"). */
export function parseAmount(value: string | undefined) {
  const amount = Number((value ?? '').replace(/[^\d.]/g, ''))
  return Number.isFinite(amount) ? Math.round(amount) : 0
}

/** `datetime-local` / `date` input value ↔ ISO string. */
export function toLocalInput(value?: string, withTime = true) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return withTime ? `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}` : day
}
export function fromLocalInput(value: string) {
  return value ? new Date(value).toISOString() : ''
}

export function daysBetween(from: string, to: Date = now()) {
  return Math.max(0, Math.floor((to.getTime() - new Date(from).getTime()) / 86_400_000))
}

export function roleLabel(role: Role) {
  return ({ architect: 'Architect', team_lead: 'Architecture Team Lead', head: 'Head of Architecture' } as const)[role]
}

export function canManage(role: Role) {
  return role === 'team_lead' || role === 'head'
}

/** KX-2026-000196 → KX-PR-2026-000196 (DOMAIN.md §3: the journey ID with the team code inserted). */
export function teamReference(teamCode: 'SH' | 'PR', journeyId: string) {
  return journeyId.replace(/^KX-/, `KX-${teamCode}-`)
}

let sequence = 0
/** Unique enough IDs for the preview's local data. */
export function makeId(prefix: string) {
  sequence += 1
  return `${prefix}-${Date.now().toString(36)}${sequence.toString(36)}`
}
