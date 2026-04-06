import { createContext, useContext } from 'react'

interface ActiveFieldContextValue {
  activeField: string | null
  setActiveField: (field: string | null) => void
}

export const ActiveFieldContext = createContext<ActiveFieldContextValue>({
  activeField: null,
  setActiveField: () => {},
})

export function useActiveField() {
  return useContext(ActiveFieldContext)
}
