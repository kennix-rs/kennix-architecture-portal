import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { visibleWork } from '../lib/rules'
import { ArchitectureError, architectureService } from '../services/architectureService'
import type { ArchitectureState, Estimate, Project, User } from '../types'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

interface DataValue {
  state: ArchitectureState | null
  users: User[]
  /** The estimates and projects the signed-in user may see. */
  estimates: Estimate[]
  projects: Project[]
  refresh: () => Promise<void>
  /** Runs one action, shows its success message or the reason it was refused, then reloads. */
  run: (action: () => Promise<unknown>, success: string) => Promise<boolean>
}
const DataContext = createContext<DataValue | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [state, setState] = useState<ArchitectureState | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const refresh = useCallback(async () => {
    const [snapshot, accounts] = await Promise.all([architectureService.getState(), architectureService.listUsers()])
    setState(snapshot)
    setUsers(accounts)
  }, [])
  useEffect(() => { if (user) void refresh() }, [user, refresh])
  const run = useCallback(async (action: () => Promise<unknown>, success: string) => {
    try {
      await action()
      toast(success)
      return true
    } catch (error) {
      const missing = error instanceof ArchitectureError ? error.missing : undefined
      toast(error instanceof Error ? error.message : 'Something went wrong', missing?.join(' · '), 'error')
      return false
    } finally {
      await refresh()
    }
  }, [refresh, toast])
  const work = useMemo(() => (state && user ? visibleWork(state, user, users) : { estimates: [], projects: [] }), [state, user, users])
  const value = useMemo(() => ({ state, users, ...work, refresh, run }), [state, users, work, refresh, run])
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData must be used within DataProvider')
  return value
}
