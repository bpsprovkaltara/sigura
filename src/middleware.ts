import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/login",
  },
});

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/profile/:path*",
    "/api/businesses/:path*",
    "/api/users/:path*",
  ],
};
