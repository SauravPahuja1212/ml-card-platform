import { useAppContext } from '../../contexts/AppContext'

export function DemoToggle() {
  const { demoMode, toggleDemoMode } = useAppContext()

  return (
    <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-md">
      <span className="text-xs font-medium text-slate-600 select-none">Demo</span>
      <button
        role="switch"
        aria-checked={demoMode}
        aria-label="Toggle Demo Mode"
        onClick={toggleDemoMode}
        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          demoMode ? 'bg-blue-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            demoMode ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  )
}
