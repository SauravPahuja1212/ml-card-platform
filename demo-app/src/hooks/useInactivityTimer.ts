import { useRef, useCallback, useEffect } from 'react'

const INACTIVITY_TIMEOUT_MS = 5000

export function useInactivityTimer(_fieldId: string, onFire: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onFireRef = useRef(onFire)
  onFireRef.current = onFire

  const cancelTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const startTimer = useCallback(() => {
    cancelTimer()
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      onFireRef.current()
    }, INACTIVITY_TIMEOUT_MS)
  }, [cancelTimer])

  useEffect(() => {
    return () => {
      cancelTimer()
    }
  }, [cancelTimer])

  return { startTimer, cancelTimer }
}
