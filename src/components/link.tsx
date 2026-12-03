import NextLink from 'next/link'
import type { ComponentProps } from 'react'

// Every route is dynamic, so each prefetch runs a function. Crawlers that execute JS prefetched
// every link in view (50+ per org page), which multiplied function invocations.
export default function Link({ prefetch = false, ...props }: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={prefetch} {...props} />
}
