import { useCallback, useEffect, useState } from 'react'
import { createEmptyState, loadState, saveState, type FinanceState } from './localStore'

export function useFinanceState() {
  const [state, setState] = useState<FinanceState>(() => loadState())

  useEffect(() => {
    saveState(state)
  }, [state])

  const resetState = useCallback(() => {
    setState(createEmptyState())
  }, [])

  return {
    state,
    setState,
    resetState,
  }
}
