import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { parse } from "cookie";

const publicPaths = [
  "/login",
  "/registration",
  "/password-reset",
  "/",
  "/auth/google/callback",
  "/not-found",
  "/finanzberater",
  "/finanzthemen",
  "/agb",
  "/datenschutz",
  "/impressum",
  "/av-vertrag",
];

const loginPath = "/login";

const adminOnlyRoutes = [
  "/admin/categories",
  "/admin/company",
  "/admin/support",
  "/admin/support-categories",
  "/admin/support-question-answer",
  "/admin/welcome-message",
  "/admin/roles",
  "/admin/users",
  "/admin/free-advisors",
  "/admin/advisors-manager",
  "/admin/lead",
  "/admin/forms",
  "/admin/leadpool-pipeline",
  "/admin/agency",
  "/admin/user-report",
  "/admin/agency-advisor",
  "/admin/active-meta-campaigns",
  "/admin/agency-pipeline",
  "/admin/co-admin",
  "/admin/co-admin-appoinment",
];

// Financial advisor routes shared by all advisor types
const financialAdvisorRoutes = [
  "/admin",
  "/admin/manage-profile",
  "/admin/consultations",
  "/admin/active-orders",
  "/admin/orders",
  "/admin/management",
  "/admin/calender",
  "/admin/email-templates",
  "/admin/signatures",
  "/admin/meeting",
  "/admin/pipelines",
  "/admin/my-contacts",
  "/admin/overview",
  "/admin/pipeline",
  "/admin/package-marketing",
  "/admin/external-leads",
  "/admin/contracts",
  "/admin/advisor-contracts",
  "/admin/ratings",
  "/admin/settings",
  "/admin/admin-chat",
];

const roleRouteMap: Record<string, string[]> = {
  user: ["/"], // Home page access for regular users
  ceo: ["/"],  // CEO users share the same dashboard routes as regular users
  "financial-advisor": financialAdvisorRoutes,
  "premium-financial-advisor": financialAdvisorRoutes,
  "free-financial-advisor": financialAdvisorRoutes,
  "agency-financial-advisor": financialAdvisorRoutes,
  "manager": financialAdvisorRoutes,
  "co-admin": ["*"],
  admin: ["*"],
};

// Helper function to check if JWT is expired
function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return false; // Invalid format, let backend handle it
    }
    
    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
    
    if (!payload.exp) {
      return false; // No expiration, let backend handle it
    }
    
    const currentTime = Math.floor(Date.now() / 1000);
    return payload.exp < currentTime;
  } catch (error) {
    console.error('Token validation error:', error);
    return false; // Don't block on decode errors
  }
}

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  const cookies = parse(request.headers.get("cookie") || "");
  const token = cookies["token"];
  const userDataStr = cookies["userData"];
  
  // Don't check token expiration here - let backend handle it

  if (path === loginPath || path.startsWith(`${loginPath}/`)) {
    if (token && userDataStr) {
      try {
        const userData = JSON.parse(userDataStr);
        const userRole = userData?.role;

        // Redirect all advisor types and admin to /admin dashboard
        if (
          userRole === "admin" || 
          userRole === "financial-advisor" || 
          userRole === "premium-financial-advisor" || 
          userRole === "free-financial-advisor" || 
          userRole === "agency-financial-advisor" ||
          userRole === "manager" ||
          userRole === "co-admin"
        ) {
          return NextResponse.redirect(new URL("/admin", request.url));
        } else if (userRole === "user" || userRole === "ceo") {
          return NextResponse.redirect(
            new URL("/", request.url)  // Redirect to home page
          );
        }
      } catch (error) {
        console.error("Error in middleware:", error);
        return NextResponse.next();
      }
    }
    return NextResponse.next();
  }

  if (publicPaths.some((p) => path === p || path.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    const originalPath = request.nextUrl.pathname + request.nextUrl.search;
    loginUrl.searchParams.set("redirect", originalPath);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const userData = userDataStr ? JSON.parse(userDataStr) : null;
    const userRole = userData?.role;

    if (!userData || !userRole) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Check if user is any type of financial advisor
    const isFinancialAdvisor = [
      "financial-advisor",
      "premium-financial-advisor",
      "free-financial-advisor",
      "agency-financial-advisor"
    ].includes(userRole);
    
    if (isFinancialAdvisor) {
      const isAdminOnlyRoute = adminOnlyRoutes.some(
        (route) => path === route || path.startsWith(`${route}/`)
      );

      if (isAdminOnlyRoute) {
        return NextResponse.redirect(new URL("/not-found", request.url));
      }
    }

    const allowedRoutes = roleRouteMap[userRole] || [];

    if (userRole === "admin") {
      return NextResponse.next();
    }

    const hasAccess = allowedRoutes.some(
      (route) => route === "*" || path === route || path.startsWith(`${route}/`)
    );

    if (!hasAccess) {
      return NextResponse.redirect(new URL("/not-found", request.url));
    }
  } catch (error) {
    console.error("Error in middleware:", error);
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|images).*)"],
};
