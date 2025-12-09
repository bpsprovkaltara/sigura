import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { MOCK_USERS, DEMO_PASSWORD } from "@/lib/mock-data";

// Check if in demo mode
const isDemoMode = process.env.DEMO_MODE === "true";

export const authOptions: NextAuthOptions = {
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
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email dan password harus diisi");
        }

        // Demo mode - use mock data
        if (isDemoMode) {
          const mockUser = MOCK_USERS.find(
            (u) => u.email === credentials.email
          );

          if (!mockUser) {
            throw new Error("Email atau password salah");
          }

          // Simple password check for demo (admin123, enumerator123, supervisor123)
          const validPasswords = ["admin123", "enumerator123", "supervisor123"];
          if (!validPasswords.includes(credentials.password)) {
            throw new Error("Email atau password salah");
          }

          return {
            id: mockUser.id,
            email: mockUser.email,
            name: mockUser.name,
            role: mockUser.role,
          };
        }

        // Production mode - use database
        const { prisma } = await import("@/lib/prisma");

        const user = await prisma.user.findUnique({
          where: {
            email: credentials.email,
          },
        });

        if (!user) {
          throw new Error("Email atau password salah");
        }

        if (!user.isActive) {
          throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
        }

        const isPasswordValid = await compare(
          credentials.password,
          user.password
        );

        if (!isPasswordValid) {
          throw new Error("Email atau password salah");
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        return {
          ...token,
          id: user.id,
          role: (user as any).role,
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
          role: token.role as any,
        },
      };
    },
  },
};
