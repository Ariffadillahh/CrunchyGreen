import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isLoggedIn = request.cookies.get("isLoggedIn")?.value === "true";
  const orgRole = request.cookies.get("orgRole")?.value;
  const branchRole = request.cookies.get("branchRole")?.value;

  const hasValidRole = Boolean(orgRole || branchRole);
  const isAuthenticated = isLoggedIn && hasValidRole;

  const isPublicRoute =
    pathname.startsWith("/auth") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password");

  // Jika cookie isLoggedIn ada tapi role kosong/korup, bersihkan cookie agar tidak infinite loop
  if (!isAuthenticated && (isLoggedIn || orgRole || branchRole)) {
    const response = isPublicRoute
      ? NextResponse.next()
      : NextResponse.redirect(new URL("/auth/sign-in", request.url));

    response.cookies.delete("isLoggedIn");
    response.cookies.delete("orgRole");
    response.cookies.delete("branchRole");
    return response;
  }

  if (!isAuthenticated && !isPublicRoute) {
    const loginUrl = new URL("/auth/sign-in", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthenticated && isPublicRoute) {
    return redirectByRole(orgRole, branchRole, request);
  }

  if (isAuthenticated) {
    const isOrgAdminOrOwner = orgRole === "OWNER" || orgRole === "ADMIN";
    const isBranchManager = branchRole === "BRANCH_MANAGER";
    const isCashier = branchRole === "CASHIER";

    if (pathname.startsWith("/admin")) {
      if (!isOrgAdminOrOwner) {
        return redirectByRole(orgRole, branchRole, request);
      }
    }

    if (pathname.startsWith("/manager")) {
      if (!isBranchManager) {
        return redirectByRole(orgRole, branchRole, request);
      }
    }

    if (pathname.startsWith("/cashier") || pathname.startsWith("/pos")) {
      if (!isCashier) {
        return redirectByRole(orgRole, branchRole, request);
      }
    }

    if (pathname === "/dashboard" || pathname === "/") {
      return redirectByRole(orgRole, branchRole, request);
    }
  }

  return NextResponse.next();
}

function redirectByRole(
  orgRole?: string,
  branchRole?: string,
  request?: NextRequest,
) {
  const baseUrl = request ? request.url : "http://localhost:3000";

  if (orgRole === "OWNER" || orgRole === "ADMIN") {
    return NextResponse.redirect(new URL("/admin/dashboard", baseUrl));
  }
  if (branchRole === "BRANCH_MANAGER") {
    return NextResponse.redirect(new URL("/manager/dashboard", baseUrl));
  }
  if (branchRole === "CASHIER") {
    return NextResponse.redirect(new URL("/cashier/pos", baseUrl));
  }

  const response = NextResponse.redirect(new URL("/auth/sign-in", baseUrl));
  response.cookies.delete("isLoggedIn");
  response.cookies.delete("orgRole");
  response.cookies.delete("branchRole");
  return response;
}

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/manager/:path*",
    "/cashier/:path*",
    "/pos/:path*",
    "/dashboard/:path*",
    "/auth/:path*",
    "/forgot-password",
    "/reset-password",
  ],
};
