import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refresh the user's session cookies on every request — required for
 * Next.js App Router + Supabase SSR auth to work correctly.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  const url = request.nextUrl;
  const isAuthRoute = url.pathname.startsWith("/login") || url.pathname.startsWith("/signup");
  const isAppRoute =
    url.pathname.startsWith("/dashboard") ||
    url.pathname.startsWith("/discover") ||
    url.pathname.startsWith("/leads") ||
    url.pathname.startsWith("/crm") ||
    url.pathname.startsWith("/campaigns") ||
    url.pathname.startsWith("/outreach") ||
    url.pathname.startsWith("/reports") ||
    url.pathname.startsWith("/settings");

  if (!user && isAppRoute) {
    const redirect = url.clone();
    redirect.pathname = "/login";
    redirect.searchParams.set("redirectTo", url.pathname);
    return NextResponse.redirect(redirect);
  }
  if (user && isAuthRoute) {
    const redirect = url.clone();
    redirect.pathname = "/dashboard";
    return NextResponse.redirect(redirect);
  }

  return response;
}
