import createMiddleware from "next-intl/middleware"
import { createServerClient } from "@supabase/ssr"
import { locales } from "./config"
import { NextRequest, NextResponse } from "next/server"

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale: "en",
  localePrefix: "as-needed",
})

// Same config, but never auto-redirects based on cookie / Accept-Language
const blogIntlMiddleware = createMiddleware({
  locales,
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeDetection: false,
})

function isBlogPath(pathname: string) {
  return pathname === "/blog" || pathname.startsWith("/blog/")
}

// Tracking parameters to strip for canonical URL
const TRACKING_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "msclkid",
  "ref",
  "source",
  "mc_cid",
  "mc_eid",
  "_ga",
  "_gl",
]

function stripTrackingParams(url: URL): URL {
  const cleanUrl = new URL(url)
  for (const param of TRACKING_PARAMS) {
    cleanUrl.searchParams.delete(param)
  }
  // Remove search entirely if empty
  if (cleanUrl.searchParams.toString() === "") {
    cleanUrl.search = ""
  }
  return cleanUrl
}

// Strip one or more leading /en segments in a single 308 hop.
// Covers /en, /en/, /en/villa-bruno, and /en/en/blog/...
function handleDefaultLocaleRedirect(
  request: NextRequest,
): NextResponse | null {
  const pathname = request.nextUrl.pathname
  const segments = pathname.split("/").filter(Boolean)
  if (segments[0] !== "en") return null

  let i = 0
  while (segments[i] === "en") i++
  const rest = segments.slice(i)
  const targetPath = rest.length === 0 ? "/" : `/${rest.join("/")}`
  const redirectUrl = new URL(targetPath, request.url)
  redirectUrl.search = request.nextUrl.search
  return NextResponse.redirect(stripTrackingParams(redirectUrl), 308)
}

// Handle tracking parameter stripping
function handleTrackingParams(request: NextRequest): NextResponse | null {
  const { searchParams } = request.nextUrl
  const hasTrackingParams = TRACKING_PARAMS.some(param =>
    searchParams.has(param),
  )

  if (hasTrackingParams) {
    const cleanUrl = stripTrackingParams(request.nextUrl)
    return NextResponse.redirect(cleanUrl, 308)
  }
  return null
}

export default async function proxy(request: NextRequest) {
  // Handle blog locale redirects BEFORE intl middleware
  const pathname = request.nextUrl.pathname

  // Handle default locale redirect (/en -> /) with 308
  const defaultLocaleRedirect = handleDefaultLocaleRedirect(request)
  if (defaultLocaleRedirect) return defaultLocaleRedirect

  // Handle tracking parameter stripping
  const trackingRedirect = handleTrackingParams(request)
  if (trackingRedirect) return trackingRedirect

  // Handle internationalization
  // Handle internationalization
  const response = isBlogPath(request.nextUrl.pathname)
    ? blogIntlMiddleware(request)
    : intlMiddleware(request)

  const locale = pathname.split("/")[1]
  const detectedLocale = locales.includes(locale) ? locale : "en"
  response.headers.set("Content-Language", detectedLocale)

  // Check if the request is for an admin route (after locale prefix)
  const isAdminRoute = pathname.match(/\/admin(\/|$)/)
  // Exclude login and unauthorized pages from admin auth check
  const isAuthPage =
    pathname.match(/\/admin\/login(\/|$)/) ||
    pathname.match(/\/unauthorized(\/|$)/)

  if (isAdminRoute && !isAuthPage) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    })

    // Get user from session
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()

    if (error || !user) {
      // Redirect to login if not authenticated
      const redirectUrl = new URL(`/${detectedLocale}/admin/login`, request.url)
      redirectUrl.searchParams.set("redirectTo", request.nextUrl.pathname)
      const redirectResponse = NextResponse.redirect(redirectUrl)
      // Copy cookies from Supabase response to redirect response
      response.cookies.getAll().forEach(cookie => {
        redirectResponse.cookies.set(cookie)
      })
      return redirectResponse
    }

    // Check if user is admin using service role
    const { createClient } = await import("@supabase/supabase-js")
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    )

    const { data: userData } = await supabaseAdmin
      .from("users")
      .select("is_admin")
      .eq("id", user.id)
      .single()

    if (!userData?.is_admin) {
      // Redirect to unauthorized page if not admin
      const redirectResponse = NextResponse.redirect(
        new URL(`/${detectedLocale}/unauthorized`, request.url),
      )
      // Copy cookies from Supabase response to redirect response
      response.cookies.getAll().forEach(cookie => {
        redirectResponse.cookies.set(cookie)
      })
      return redirectResponse
    }

    return response
  }

  return response
}

export const config = {
  matcher: [
    // Match all paths including admin routes
    "/((?!api|_next/static|_next/image|images|studio|favicon|assets|robots|_redirects|llms|sitemap).*)",
  ],
}
