/**
 * IntegrationShowcase — shows how to enable AI in 3 steps.
 * Visible in Demo Mode to illustrate the SDK's plug-and-play nature.
 */
export function IntegrationShowcase() {
  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 shadow-sm">
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">
        Enable AI in 3 Steps
      </p>

      <ol className="flex flex-col gap-3">
        <Step
          num={1}
          title="Install SDK"
          code="npm install @ai-platform/sdk"
        />
        <Step
          num={2}
          title="Add config"
          code={`<AIProvider config={{\n  tenantId, journey,\n  baseUrl\n}}>`}
        />
        <Step
          num={3}
          title="Use hooks"
          code={`const { decision, trackEvent }\n  = useAIField("income")`}
        />
      </ol>

      <p className="mt-3 text-xs text-slate-500 italic">
        Zero AI logic in your components.
      </p>
    </div>
  )
}

function Step({ num, title, code }: { num: number; title: string; code: string }) {
  return (
    <li className="flex gap-2.5">
      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center mt-0.5">
        {num}
      </span>
      <div className="flex flex-col gap-1 min-w-0">
        <span className="text-xs font-medium text-slate-300">{title}</span>
        <pre className="text-xs text-green-400 bg-slate-800 rounded px-2 py-1 overflow-x-auto whitespace-pre-wrap break-all font-mono leading-relaxed">
          {code}
        </pre>
      </div>
    </li>
  )
}
