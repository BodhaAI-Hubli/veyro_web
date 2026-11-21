import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import type { NextRequest } from 'next/server'

const isProtectedRoute = createRouteMatcher([
  '/studio(.*)',
  '/library(.*)',
  '/subscriptions(.*)',
  '/upload(.*)',
  '/onboarding(.*)',
])

// clerkMiddleware returns a NextMiddleware handler.
// Next.js 16 requires a named export `proxy` (default export is also accepted per docs).
// We expose both so the runtime can pick up either form.
const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect()
  }
})

export function proxy(request: NextRequest, event: Parameters<typeof clerkHandler>[1]) {
  return clerkHandler(request, event)
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/(.*)',
  ],
}
