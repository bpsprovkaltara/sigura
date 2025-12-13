"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPin, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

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
        setError(result.error);
      } else {
        router.push("/");
        router.refresh();
      }
    } catch (error) {
      setError("Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="antialiased bg-body text-body font-body h-screen flex flex-col">
      <section className="relative pb-64 md:pb-32 pt-32 sm:pt-52 overflow-hidden flex-1 flex flex-col justify-center">
        <img className="absolute bottom-0 left-0 w-48 lg:w-64 xl:w-auto" src="/quantam-assets/sign-in/image-place1.png" alt="" />
        <img className="absolute top-0 left-0 ml-24 md:ml-64 w-40 sm:w-48 lg:w-64 xl:w-auto" src="/quantam-assets/sign-in/image-place2.png" alt="" />
        <img className="hidden sm:block absolute top-0 right-0 mt-20 w-48 lg:w-64 xl:w-auto" src="/quantam-assets/sign-in/image-place3.png" alt="" />
        <img className="hidden md:block absolute bottom-0 right-0 mr-12 xl:mr-20 w-44 lg:w-64 xl:w-auto" src="/quantam-assets/sign-in/image-place4.png" alt="" />

        <div className="container mx-auto px-4 relative">
          <div className="max-w-sm mx-auto bg-white/80 backdrop-blur-sm p-8 rounded-3xl shadow-xl border border-white/50">
            <div className="text-center mb-10">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-teal-900 text-lime-500 mb-4">
                <MapPin className="w-8 h-8" />
              </div>
              <h3 className="text-4xl text-teal-900 font-medium mb-2">Login</h3>
              <p className="text-gray-600">Sensus Ekonomi 2026</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="email" className="pl-4 text-sm font-medium text-gray-700">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-full h-12 px-4 border-gray-100 bg-white focus:ring-2 focus:ring-lime-500 shadow-sm"
                  placeholder="nama@email.com"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="pl-4 text-sm font-medium text-gray-700">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={passwordVisible ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="rounded-full h-12 px-4 pr-12 border-gray-100 bg-white focus:ring-2 focus:ring-lime-500 shadow-sm"
                    placeholder="••••••••"
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setPasswordVisible(!passwordVisible)}
                    className="absolute top-1/2 right-2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 hover:bg-transparent"
                  >
                    {passwordVisible ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </Button>
                </div>
              </div>

              {error && (
                <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm text-red-600 flex items-center gap-2 border border-red-100">
                  <div className="h-1.5 w-1.5 rounded-full bg-red-500" />
                  {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-12 text-lg font-medium text-white hover:text-teal-900 bg-teal-900 hover:bg-lime-500 rounded-full transition duration-200"
              >
                {isLoading ? "Memproses..." : "Masuk Aplikasi"}
              </Button>
            </form>
          </div>
        </div>
      </section>

      <div className="py-8 text-center text-sm text-gray-500">
        &copy; 2026 Badan Pusat Statistik Provinsi Kalimantan Utara
      </div>
    </div>
  );
}
