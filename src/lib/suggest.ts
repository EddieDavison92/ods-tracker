import { API_BASE } from '@/lib/api'
import type { Suggestion } from '../../worker/src/api/types'

// Browser-side search suggestions, shared by the search box and area picker. Results are kept for the
// page session (the data changes every 6 hours at most), so retyping or reopening costs no request.
const MAX_ENTRIES = 200
const cache = new Map<string, Promise<Suggestion[]>>()

export function suggest(q: string, group?: string, scope?: string): Promise<Suggestion[]> {
  const key = `${scope ?? ''}|${group ?? ''}|${q.trim().toLowerCase()}`
  const hit = cache.get(key)
  if (hit) return hit
  const params = new URLSearchParams({ q: q.trim() })
  if (group) params.set('group', group)
  // The suggestions endpoint is national. The directory supports area filters too.
  if (scope) {
    params.set('scope', scope)
    params.set('limit', '8')
    params.set('status', 'all')
  }
  const request = fetch(`${API_BASE}/api/${scope ? 'orgs' : 'suggest'}?${params}`, { signal: AbortSignal.timeout(8000) })
    .then((r) => {
      if (!r.ok) throw new Error(`suggest ${r.status}`)
      return r.json() as Promise<{ items?: Suggestion[] }>
    })
    .then((b) => b.items ?? [])
  // Failed requests are not cached, so the next keystroke retries.
  request.catch(() => cache.delete(key))
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value!)
  cache.set(key, request)
  return request
}
