'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Command } from 'cmdk'
import { ArrowRight, Loader2, Search } from 'lucide-react'
import { GroupIcon } from '@/components/group-badge'
import { groupDef } from '@/lib/groups'
import { suggest } from '@/lib/suggest'
import { displayName } from '@/lib/names'
import { pageHref } from '@/lib/href'
import { cn } from '@/lib/utils'
import type { Suggestion } from '../../worker/src/api/types'

const EXAMPLES = ['F83004', 'University College', 'N19 3NU', 'Z9B2Z', 'Boots']

export function CommandSearch({ variant = 'header', scope }: { variant?: 'header' | 'hero'; scope?: string }) {
  const inline = variant === 'hero'
  const router = useRouter()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<{ q: string; items: Suggestion[] | null }>()
  const [selected, setSelected] = useState('')
  const q = query.trim()
  const loading = q.length >= 2 && result?.q !== q
  const failed = result?.q === q && result.items === null
  const shown = result?.q === q ? result.items ?? [] : []
  const resultsHref = pageHref('/explore', {}, { q, status: 'all', scope })

  useEffect(() => {
    if (variant !== 'header') return
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [variant])

  useEffect(() => {
    if (q.length < 2) return
    let cancelled = false
    const t = setTimeout(async () => {
      const items = await suggest(q, undefined, scope).catch(() => null)
      if (cancelled) return
      setResult({ q, items })
      setSelected(items?.[0]?.code ?? `__all__${q}`)
    }, 180)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [q, scope])

  const changeOpen = useCallback((next: boolean) => {
    setOpen(next)
    if (!next) setTimeout(() => triggerRef.current?.focus(), 0)
  }, [])

  function go(href: string) {
    setOpen(false)
    setQuery('')
    router.push(href)
  }

  const expanded = open && q.length >= 2
  const options = { shouldFilter: false, value: loading ? `__all__${q}` : selected, onValueChange: setSelected }
  const list = (
    <Command.List
      hidden={inline && !expanded}
      onMouseDown={inline ? (event) => event.preventDefault() : undefined}
      className={cn('max-h-[55dvh] overflow-y-auto p-2', inline && 'absolute inset-x-0 top-full z-30 mt-2 rounded-xl border bg-popover shadow-xl')}
    >
      {!inline && q.length < 2 ? (
        <div className="px-2 py-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">Try</p>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setQuery(ex)}
                className="min-h-8 rounded-full border bg-card px-3 py-1 text-xs hover:border-primary/40 hover:bg-accent"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {failed ? (
        <p role="status" className="px-2 py-3 text-sm text-muted-foreground">Suggestions unavailable. Search the directory below.</p>
      ) : q.length >= 2 && !loading && !shown.length ? (
        <p role="status" className="px-2 py-3 text-sm text-muted-foreground">No organisations match &quot;{q}&quot;{scope ? ' in this area' : ''}.</p>
      ) : null}
      {shown.length > 0 ? (
        <Command.Group heading="Organisations" className="**:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-muted-foreground">
          {shown.map((s) => (
            <Command.Item
              key={s.code}
              value={s.code}
              onSelect={() => go(`/org/${s.code}`)}
              className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 aria-selected:bg-accent"
            >
              <GroupIcon group={s.group} />
              <div className="min-w-0 flex-1">
                <p className={cn('truncate text-sm font-medium', s.status !== 'Active' && 'text-muted-foreground')}>
                  {displayName(s.name)}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {groupDef(s.group).singular}
                  {s.town ? ` · ${displayName(s.town)}` : ''}
                  {s.postcode ? ` · ${s.postcode}` : ''}
                  {s.status !== 'Active' ? ' · Closed' : ''}
                </p>
              </div>
              <span className="font-mono text-xs text-muted-foreground">{s.code}</span>
            </Command.Item>
          ))}
        </Command.Group>
      ) : null}
      {q.length >= 2 ? (
        <Command.Item
          value={`__all__${q}`}
          onSelect={() => go(resultsHref)}
          className="mt-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-primary aria-selected:bg-accent"
        >
          <ArrowRight aria-hidden className="h-4 w-4" />
          <span className="truncate">See all results for &quot;{q}&quot;</span>
        </Command.Item>
      ) : null}
    </Command.List>
  )

  if (inline) {
    return (
      <form role="search" method="get" action="/explore">
        {scope ? <input type="hidden" name="scope" value={scope} /> : null}
        <input type="hidden" name="status" value="all" />
        <Command
          {...options}
          label={scope ? 'Search organisations in this area' : 'Search organisations'}
          className="relative rounded-xl bg-white text-foreground shadow-lg focus-within:ring-4 focus-within:ring-sky-300/60"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false)
            if (e.key === 'ArrowDown') setOpen(true)
          }}
        >
          <div className="flex items-center gap-2 p-1.5 pl-4 sm:gap-3">
            {loading ? <Loader2 aria-hidden className="size-5 animate-spin text-primary" /> : <Search aria-hidden className="size-5 text-primary" />}
            <Command.Input
              name="q"
              required
              minLength={2}
              maxLength={100}
              value={query}
              onFocus={() => setOpen(true)}
              onValueChange={(v) => {
                setQuery(v)
                setOpen(true)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !expanded) e.stopPropagation()
              }}
              asChild
              placeholder="Name, code or postcode"
              className="h-11 min-w-0 flex-1 text-base outline-hidden placeholder:text-muted-foreground"
            >
              {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props -- cmdk supplies role="combobox" and aria-controls. */}
              <input aria-expanded={expanded} />
            </Command.Input>
            <button type="submit" aria-label="Search directory" onKeyDown={(e) => e.stopPropagation()} className="flex h-11 items-center rounded-lg bg-primary px-3 font-medium text-white hover:bg-primary/90 sm:px-5">
              <span className="hidden sm:inline">Search</span>
              <ArrowRight aria-hidden className="size-5 sm:hidden" />
            </button>
          </div>
          {list}
        </Command>
      </form>
    )
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search organisations"
        className="flex h-9 w-full items-center gap-2 rounded-lg bg-white/10 px-2.5 text-left text-sm text-white/70 ring-1 ring-inset ring-white/15 transition hover:bg-white/15 hover:text-white focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80 sm:px-3"
      >
        <Search aria-hidden className="h-4 w-4 shrink-0" />
        <span className="hidden flex-1 truncate sm:block">Search</span>
        <kbd className="hidden rounded border border-white/20 px-1.5 font-mono text-[11px] sm:inline">Ctrl K</kbd>
      </button>
      <Command.Dialog
        {...options}
        open={open}
        onOpenChange={changeOpen}
        label="Search organisations"
        overlayClassName="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]"
        contentClassName="fixed left-1/2 top-[8vh] z-50 w-[min(40rem,calc(100vw-1.5rem))] -translate-x-1/2 overflow-hidden rounded-2xl border bg-popover shadow-2xl sm:top-[12vh]"
      >
        <div className="flex items-center gap-2 border-b px-4">
          <Search aria-hidden className="h-4 w-4 text-muted-foreground" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            maxLength={100}
            placeholder="Name, ODS code or postcode"
            className="h-12 min-w-0 flex-1 bg-transparent text-base outline-hidden placeholder:text-muted-foreground"
          />
          {loading ? <Loader2 aria-hidden className="h-4 w-4 animate-spin text-muted-foreground" /> : null}
        </div>
        {list}
        <div className="flex items-center justify-between border-t bg-muted/50 px-4 py-2 text-[11px] text-muted-foreground">
          <span>Every ODS organisation type, open and closed. A full postcode also finds nearby organisations.</span>
          <span className="hidden shrink-0 pl-3 sm:inline">↑↓ move · Enter open · Esc close</span>
        </div>
      </Command.Dialog>
    </>
  )
}
