import { revalidateTag } from 'next/cache'
import { NextResponse } from 'next/server'

// The Sanity webhook calls this when content changes. All it can do is refresh public pages, so it
// takes no secret, but it only accepts the content types src/lib/sanity.ts actually caches.
const TYPES = new Set(['member', 'person', 'meeting', 'libraryDocument'])

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  if (!TYPES.has(body._type)) return NextResponse.json({ revalidated: false })
  revalidateTag(body._type, 'default')
  return NextResponse.json({ revalidated: true })
}
