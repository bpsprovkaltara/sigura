"use client";

import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { SiguraMark } from "@/components/layout/SiguraMark";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { homeForRole } from "@/lib/role-home";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        // Show specific error message from server
        const errorMessage = decodeURIComponent(result.error);
        console.warn("[LOGIN]", errorMessage, { email });
        setError(errorMessage);
      } else {
        const session = await getSession();
        router.push(homeForRole(session?.user?.role));
        router.refresh();
      }
    } catch (error) {
      console.error("[LOGIN] Unexpected error:", error);
      setError("Terjadi kesalahan sistem. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-blueprint flex min-h-full flex-col items-center justify-center gap-6 p-4">
      <Card variant="surface" className="w-full max-w-md">
        <CardContent className="p-6 sm:p-10">
          <div className="mb-8 flex items-center gap-4">
            <SiguraMark className="size-16" />
            <div>
              <h1 className="mb-0 font-display text-2xl font-bold">SIGURA</h1>
              <p className="mt-0 text-sm text-muted-foreground">
                Platform Pengumpulan Data Spasial Kalimantan Utara
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11"
                placeholder="nama@email.com"
                required
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={passwordVisible ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 pr-12"
                  required
                  disabled={isLoading}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  onClick={() => setPasswordVisible(!passwordVisible)}
                  disabled={isLoading}
                  className="absolute top-1 right-1"
                >
                  <span className="sr-only">{passwordVisible ? "Sembunyikan password" : "Tampilkan password"}</span>
                  {passwordVisible ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </div>

            {error && (
              <Alert variant="danger" className="animate-in fade-in-0 duration-base ease-out">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" size="lg" loading={isLoading} className="w-full">
              {isLoading ? "Memproses..." : "Masuk Aplikasi"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground">
        &copy; 2026 Badan Pusat Statistik Provinsi Kalimantan Utara
      </p>
    </div>
  );
}
