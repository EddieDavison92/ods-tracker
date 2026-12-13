'use client'

import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import Link from '@/components/link'
import { formatMonth, formatNumber } from '@/lib/format'
import type { ActivityPoint } from '../../worker/src/api/types'

export function MonthlyActivity({ months, href }: { months: ActivityPoint[]; href: string }) {
  const [index, setIndex] = useState<number | null>(null)
  const last = months.length - 1
  const current = index ?? last
  const point = months[current]
  const max = Math.max(1, ...months.flatMap((m) => [m.opened, m.closed]))

  return (
    <section aria-label="Openings and closures" className="min-w-0 rounded-2xl border border-white/15 bg-white/5 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <h2 className="font-medium">{formatMonth(point.month)}{current === last ? ' so far' : ''}</h2>
        <Link href={href} className="inline-flex items-center gap-1 text-xs text-sky-200 hover:underline">
          See changes <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      </div>
      <div className="my-4 flex gap-6 tabular">
        {(['opened', 'closed'] as const).map((key) => (
          <div key={key} className="flex items-baseline gap-1.5">
            <span className={`size-2.5 rounded-sm ${key === 'opened' ? 'bg-teal-300' : 'bg-orange-300'}`} />
            <span className="text-2xl font-semibold tracking-tight">{formatNumber(point[key])}</span>
            <span className="text-sm text-white/80">{key}</span>
          </div>
        ))}
      </div>
      <div
        role="slider"
        aria-label="Month recorded"
        aria-valuemin={1}
        aria-valuemax={months.length}
        aria-valuenow={current + 1}
        aria-valuetext={`${formatMonth(point.month)}, ${point.opened} opened, ${point.closed} closed`}
        tabIndex={0}
        onKeyDown={(e) => {
          const keys: Record<string, number> = {
            ArrowLeft: current - 1, ArrowDown: current - 1, ArrowRight: current + 1, ArrowUp: current + 1, Home: 0, End: last,
          }
          if (!Object.hasOwn(keys, e.key)) return
          e.preventDefault()
          setIndex(Math.max(0, Math.min(last, keys[e.key])))
        }}
        onMouseLeave={() => setIndex(null)}
        onBlur={() => setIndex(null)}
        className="flex rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300"
      >
        {months.map((m, i) => (
          <div
            key={m.month}
            onPointerEnter={() => setIndex(i)}
            onClick={() => setIndex(i)}
            className={`min-w-0 flex-1 cursor-pointer text-center text-[10px] sm:text-xs ${i === current ? 'text-white' : 'text-white/70'}`}
          >
            <div className={`flex h-24 items-end justify-center gap-0.5 border-b border-white/30 pb-px ${i === current ? 'bg-white/10' : 'opacity-65'}`}>
              <span className="w-1/4 max-w-3 rounded-t-sm bg-teal-300" style={{ height: `${100 * m.opened / max}%` }} />
              <span className="w-1/4 max-w-3 rounded-t-sm bg-orange-300" style={{ height: `${100 * m.closed / max}%` }} />
            </div>
            <span className="mt-2 block">{formatMonth(m.month).slice(0, 3)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
