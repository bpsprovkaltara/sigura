import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { compare } from "bcrypt";
import { prisma } from "@/lib/prisma";

const isDev = process.env.NODE_ENV === "development";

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

        // Production mode - use database
        try {
          const user = await prisma.user.findUnique({
            where: {
              email: credentials.email,
            },
          });

          if (!user) {
            authLog("warn", "Login failed: user not found in database", { email: credentials.email });
            throw new Error("Email tidak ditemukan");
          }

          if (!user.isActive) {
            authLog("warn", "Login failed: account inactive", { email: credentials.email, userId: user.id });
            throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
          }

          const isPasswordValid = await compare(
            credentials.password,
            user.password
          );

          if (!isPasswordValid) {
            authLog("warn", "Login failed: invalid password", { email: credentials.email, userId: user.id });
            throw new Error("Password salah");
          }

          authLog("info", "Login success", { email: user.email, role: user.role, userId: user.id });
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
          };
        } catch (error) {
          // Re-throw auth errors (from the checks above)
          if (error instanceof Error && (
            error.message.includes("tidak ditemukan") ||
            error.message.includes("tidak aktif") ||
            error.message.includes("Password salah")
          )) {
            throw error;
          }

          // Log unexpected errors (database connection, etc.)
          authLog("error", "Login failed: unexpected error", {
            email: credentials.email,
            error: error instanceof Error ? error.message : String(error),
          });
          throw new Error("Gagal terhubung ke database. Periksa koneksi server.");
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
