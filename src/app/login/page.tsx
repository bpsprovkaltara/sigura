"use client";

import { getSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Image from "next/image";
import { MapPin, Eye, EyeOff, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
    <div className="min-h-screen w-full bg-background flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Decorative Background Elements - Adjusted for responsiveness */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <Image
          className="absolute -bottom-10 -left-10 w-40 md:w-56 lg:w-72 opacity-80"
          src="/images/login/image-place1.png"
          alt=""
          width={288}
          height={288}
        />
        <Image
          className="absolute -top-10 -left-10 w-32 md:w-48 lg:w-64 opacity-80"
          src="/images/login/image-place2.png"
          alt=""
          width={256}
          height={256}
        />
        <Image
          className="absolute top-0 right-0 w-40 md:w-64 lg:w-80 hidden sm:block opacity-80"
          src="/images/login/image-place3.png"
          alt=""
          width={320}
          height={320}
        />
        <Image
          className="absolute bottom-0 right-0 w-36 md:w-56 lg:w-72 hidden md:block opacity-80"
          src="/images/login/image-place4.png"
          alt=""
          width={288}
          height={288}
        />
      </div>

      {/* Main Card Container */}
      <div className="w-full max-w-md relative z-10">
        <div className="bg-card/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-border/50 p-6 sm:p-8 md:p-10">

          {/* Header Section */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 text-primary mb-4 shadow-inner">
              <MapPin className="w-8 h-8 drop-shadow-sm" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground mb-1 tracking-tight">SIGURA</h1>
            <p className="text-muted-foreground text-sm sm:text-base font-semibold mb-2">Platform Pengumpulan Data Spasial</p>
            <div className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
              Kalimantan Utara
            </div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="pl-1 text-sm font-semibold text-foreground">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl h-12 px-4 border-input bg-background/50 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary transition-[color,background-color,border-color,box-shadow] duration-base ease-out"
                placeholder="nama@email.com"
                required
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="pl-1 text-sm font-semibold text-foreground">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={passwordVisible ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-xl h-12 px-4 pr-12 border-input bg-background/50 focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary transition-[color,background-color,border-color,box-shadow] duration-base ease-out"
                  placeholder="••••••••"
                  required
                  disabled={isLoading}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setPasswordVisible(!passwordVisible)}
                  disabled={isLoading}
                  className="absolute top-1 right-1 h-10 w-10 text-muted-foreground hover:text-foreground hover:bg-transparent disabled:opacity-50"
                >
                  <span className="sr-only">{passwordVisible ? "Sembunyikan password" : "Tampilkan password"}</span>
                  {passwordVisible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </Button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive flex items-start gap-3 border border-destructive/20 animate-in fade-in slide-in-from-top-2 duration-base ease-out">
                <div className="h-2 w-2 mt-1.5 rounded-full bg-destructive shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 text-base font-semibold text-white shadow-lg shadow-primary/25 bg-primary hover:bg-primary/90 rounded-xl"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Memproses...
                </>
              ) : (
                "Masuk Aplikasi"
              )}
            </Button>
          </form>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-xs text-muted-foreground font-medium">
            &copy; 2026 Badan Pusat Statistik<br className="sm:hidden" /> Provinsi Kalimantan Utara
          </p>
        </div>
      </div>
    </div>
  );
}
