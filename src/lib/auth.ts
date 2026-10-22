import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { users } from "@/application/composition/users";

const isDev = process.env.NODE_ENV === "development";

// Satu pesan untuk email tidak terdaftar dan password salah: klien tidak bisa menebak email mana yang ada.
const INVALID_CREDENTIALS = "Email atau password salah";

// Auth logger - prefixed for easy filtering
function authLog(level: "info" | "warn" | "error", message: string, meta?: Record<string, unknown>) {
  const timestamp = new Date().toISOString();
  const prefix = `[AUTH ${timestamp}]`;
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : "";

  switch (level) {
    case "info":
      console.log(`${prefix} ${message}${metaStr}`);
      break;
    case "warn":
      console.warn(`${prefix} ${message}${metaStr}`);
      break;
    case "error":
      console.error(`${prefix} ${message}${metaStr}`);
      break;
  }
}

export const authOptions: NextAuthOptions = {
  // Enable debug logging in development
  debug: isDev,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        authLog("info", "Login attempt", { email: credentials?.email });

        if (!credentials?.email || !credentials?.password) {
          authLog("warn", "Login failed: missing credentials");
          throw new Error("Email dan password harus diisi");
        }

        let result;
        try {
          result = await users().authenticate(credentials.email, credentials.password);
        } catch (error) {
          // Log unexpected errors (database connection, etc.)
          authLog("error", "Login failed: unexpected error", {
            email: credentials.email,
            error: error instanceof Error ? error.message : String(error),
          });
          throw new Error("Gagal terhubung ke database. Periksa koneksi server.");
        }

        switch (result.status) {
          case "not-found":
            authLog("warn", "Login failed: user not found in database", { email: credentials.email });
            throw new Error(INVALID_CREDENTIALS);
          case "inactive":
            authLog("warn", "Login failed: account inactive", { email: credentials.email, userId: result.userId });
            throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
          case "wrong-password":
            authLog("warn", "Login failed: invalid password", { email: credentials.email, userId: result.userId });
            throw new Error(INVALID_CREDENTIALS);
          case "ok":
            authLog("info", "Login success", { email: result.user.email, role: result.user.role, userId: result.user.id });
            return result.user;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        return {
          ...token,
          id: user.id,
          role: user.role,
        };
      }
      return token;
    },
    async session({ session, token }) {
      return {
        ...session,
        user: {
          ...session.user,
          id: token.id as string,
          role: token.role as typeof session.user.role,
        },
      };
    },
  },
};
