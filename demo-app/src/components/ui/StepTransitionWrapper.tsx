import { useEffect, useState } from 'react'

interface StepTransitionWrapperProps {
  stepKey: number
  children: React.ReactNode
}

export function StepTransitionWrapper({ stepKey, children }: StepTransitionWrapperProps) {
  const [visible, setVisible] = useState(false)

  // Fade in on mount / stepKey change
  useEffect(() => {
    setVisible(false)
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setVisible(true))
    })
    return () => cancelAnimationFrame(id)
  }, [stepKey])

  return (
    <div
      key={stepKey}
      className={[
        'transition-all duration-300 ease-in-out',
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      ].join(' ')}
    >
      {children}
    </div>
  )
}
