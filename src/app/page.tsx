import { Suspense } from 'react'
import { ArrowRight, CalendarDays, ChevronDown, Download, Network } from 'lucide-react'
import Link from '@/components/link'
import { ActivityChart } from '@/components/activity-chart'
import { ChangeList } from '@/components/change-list'
import { CommandSearch } from '@/components/command-search'
import { EmptyState, Panel, fieldClass } from '@/components/field'
import { GroupIcon } from '@/components/group-badge'
import { MonthlyActivity } from '@/components/monthly-activity'
import { fetchActivity, fetchChanges, fetchFacets, fetchMeta, fetchOrg, fetchScopes, optional } from '@/lib/api'
import { formatNumber, formatRelative } from '@/lib/format'
import { isStale } from '@/lib/freshness'
import { GROUPS, groupDef, type GroupKey } from '@/lib/groups'
import { pageHref, type Query } from '@/lib/href'
import { presetKinds } from '@/lib/kinds'
import { codeParam } from '@/lib/params'
import { EMPTY_SCOPES, isLiveArea, scopeLabel, shortName } from '@/lib/scopes'
import type { ActivityPoint } from '../../worker/src/api/types'

const CORE_GROUPS = 'gp,pcn,branch,pharmacy,dental,optical,trust,commissioner'
const POPULAR: GroupKey[] = ['gp', 'pcn', 'pharmacy', 'trust']
const EXAMPLES = [
  { label: 'Archway Medical Centre', href: '/org/F83004' },
  { label: 'RRV', href: '/org/RRV' },
  { label: 'N19 3NU', href: '/explore?q=N19+3NU&status=all' },
]

type Area = { scope?: string }
type Activity = { data: Promise<{ months: ActivityPoint[] } | null> }

async function Openings({ data, scope }: Activity & Area) {
  const activity = await data
  if (!activity?.months.length) return (
    <p className="text-sm text-sky-100">Monthly figures are unavailable. <Link className="underline" href={pageHref('/changes', { scope })}>View changes</Link></p>
  )
  return (
    <MonthlyActivity
      key={scope}
      months={activity.months.slice(-12)}
      href={pageHref('/changes', { scope, kinds: 'lifecycle', period: '1y' })}
    />
  )
}

async function Trends({ data }: Activity) {
  const activity = await data
  if (!activity?.months.length) return null
  return (
    <details className="group rounded-xl border bg-card p-4 shadow-xs">
      <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold">
        All changes over 24 months <ChevronDown aria-hidden className="size-4 group-open:rotate-180" />
      </summary>
      <div className="mt-4"><ActivityChart data={activity.months} height={190} /></div>
    </details>
  )
}

async function RecentChanges({ scope }: Area) {
  const changes = await optional(fetchChanges({ scope, kinds: presetKinds('notable')!.join(','), group: CORE_GROUPS, limit: 6 }))
  return changes ? <ChangeList items={changes.items} /> : (
    <EmptyState>Recent changes could not be loaded just now. Refresh to try again.</EmptyState>
  )
}

async function Directory({ scope }: Area) {
  const facets = await optional(fetchFacets({ scope, status: 'active' }))
  const counts = new Map(facets?.groups.map((g) => [g.group, g.count]))
  const available = GROUPS.map((g) => g.key).filter((key) => !facets || counts.get(key))
  const featured = POPULAR.filter((key) => available.includes(key))
  const more = available.filter((key) => !featured.includes(key))
  const tile = (key: GroupKey) => (
    <Link
      key={key}
      href={pageHref('/explore', { group: key, scope })}
      className="group flex items-center gap-3 rounded-xl border bg-card p-3 shadow-xs transition hover:border-primary/40 hover:bg-accent sm:p-4"
    >
      <GroupIcon group={key} size="md" className="hidden sm:inline-flex" />
      <div className="flex-1">
        <p className="text-sm leading-tight text-muted-foreground group-hover:text-primary">{groupDef(key).label}</p>
        {facets ? <p className="mt-1 text-xl font-semibold tracking-tight tabular sm:text-2xl">{formatNumber(counts.get(key))}</p> : null}
      </div>
      <ArrowRight aria-hidden className="hidden size-4 text-muted-foreground group-hover:text-primary sm:block" />
    </Link>
  )
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">
          {facets ? `${formatNumber(facets.total)} active organisations` : 'Browse by type'}
        </h2>
        <Link href={pageHref('/explore', { scope })} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Explore all <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{featured.map(tile)}</div>
      {more.length ? (
        <details className="group mt-3">
          <summary className="flex w-fit cursor-pointer items-center gap-1 text-sm font-medium text-primary hover:underline">
            <ChevronDown aria-hidden className="size-4 group-open:rotate-180" />
            <span className="group-open:hidden">Show {more.length} more organisation types</span>
            <span className="hidden group-open:inline">Show fewer types</span>
          </summary>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">{more.map(tile)}</div>
        </details>
      ) : null}
    </section>
  )
}

function PracticeHistory({ scope }: Area) {
  return (
    <Panel title="GP practice history" action={<CalendarDays aria-hidden className="size-4 text-primary" />}>
      <p className="text-sm text-muted-foreground">Choose a date to see which practices were open and which PCN and ICB they belonged to.</p>
      <form method="get" action="/explore" className="mt-3 flex flex-wrap gap-2">
        <input type="hidden" name="group" value="gp" />
        {scope ? <input type="hidden" name="scope" value={scope} /> : null}
        <input type="date" name="asAt" aria-label="Practice history date" required min="2013-04-01" max={new Date().toISOString().slice(0, 10)} className={`${fieldClass} min-w-0 flex-1`} />
        <button type="submit" className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white hover:bg-primary/90">View practices</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 border-t pt-4 text-sm font-medium text-primary">
        <Link href={pageHref('/changes', { scope, kinds: 'pcn' })} className="inline-flex items-center gap-2 hover:underline">
          <Network aria-hidden className="size-4" /> PCN joins and leaves
        </Link>
        <Link href={pageHref('/export', { scope })} className="inline-flex items-center gap-2 hover:underline">
          <Download aria-hidden className="size-4" /> Export data
        </Link>
      </div>
    </Panel>
  )
}

export default async function HomePage({ searchParams }: { searchParams: Promise<Query> }) {
  const scope = codeParam((await searchParams).scope)
  const activity = optional(fetchActivity({ scope, months: 24 }))
  const [meta, scopes] = await Promise.all([optional(fetchMeta()), optional(fetchScopes())])
  const area = scopeLabel(scopes ?? EMPTY_SCOPES, scope)
  // PCNs are searchable but aren't in the area tree.
  const place = scope && area === scope ? (await optional(fetchOrg(scope)))?.org.name ?? scope : area
  const regions = scopes?.regions.filter(isLiveArea) ?? []
  const stale = isStale(meta?.lastSyncAt)

  return (
    <>
      <section className="bg-header bg-[radial-gradient(ellipse_at_top_right,#164878,transparent_70%)] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 sm:py-12 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
          <div className="min-w-0">
            <p className="mb-4 text-xs text-sky-100 sm:text-sm">
              {meta ? (
                <>
                  <span className={`mr-2 inline-block size-2 rounded-full ${stale ? 'bg-amber-400' : 'bg-teal-300'}`} />
                  {stale ? 'Sync delayed' : 'Updated'} {formatRelative(meta.lastSyncAt)} ·{' '}
                </>
              ) : null}
              History since {meta?.historyFrom?.slice(0, 4) ?? '2018'}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
              {scope ? shortName(place) : 'Find an NHS organisation'}
            </h1>
            <p className="mt-3 max-w-xl text-base text-sky-50/85 sm:text-lg">
              {scope ? 'Search active and closed organisations in this area.' : 'Look up ODS codes, check which organisations work together and track changes across England.'}
            </p>
            <div className="mt-6">
              <CommandSearch key={scope} variant="hero" scope={scope} />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-sky-100">
              {scope ? (
                <Link href="/" className="underline underline-offset-4">Search all England</Link>
              ) : (
                <>
                  <span className="text-white/70">Try</span>
                  {EXAMPLES.map((e) => (
                    <Link key={e.href} href={e.href} className="underline decoration-sky-200/50 underline-offset-4 hover:decoration-white">{e.label}</Link>
                  ))}
                </>
              )}
            </div>
          </div>
          <Suspense key={scope} fallback={<div className="h-64 rounded-2xl bg-white/5" />}>
            <Openings data={activity} scope={scope} />
          </Suspense>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-8 px-4 pt-7">
        <Suspense key={scope} fallback={<div className="h-44 rounded-xl bg-muted" />}>
          <Directory scope={scope} />
        </Suspense>
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr] *:min-w-0">
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold tracking-tight">Latest notable changes</h2>
              <Link href={pageHref('/changes', { scope })} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                All changes <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
            <Suspense key={scope} fallback={<p role="status">Loading changes…</p>}>
              <RecentChanges scope={scope} />
            </Suspense>
          </section>
          <div className="space-y-5">
            <PracticeHistory scope={scope} />
            <Suspense key={scope} fallback={null}><Trends data={activity} /></Suspense>
            {!scope && regions.length ? (
              <Panel title="Regions" action={<Link href="/areas" className="text-sm font-medium text-primary hover:underline">All areas</Link>} bodyClassName="p-2">
                <ul>
                  {regions.map((r) => (
                    <li key={r.code}>
                      <Link href={`/?scope=${r.code}`} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-accent">
                        <span>{shortName(r.name)}</span>
                        <span className="tabular text-xs text-muted-foreground">{formatNumber(r.counts?.active)} active</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            ) : null}
          </div>
        </div>
      </div>
    </>
  )
}
