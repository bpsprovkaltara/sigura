"use client";

import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPin } from "lucide-react";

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

            <form onSubmit={handleSubmit}>
              <label htmlFor="email" className="block pl-4 mb-1 text-sm font-medium text-gray-700">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 mb-6 outline-none ring-offset-0 focus:ring-2 focus:ring-lime-500 shadow rounded-full border border-gray-100 bg-white"
                placeholder="nama@email.com"
                required
              />

              <label htmlFor="password" className="block pl-4 mb-1 text-sm font-medium text-gray-700">Password</label>
              <div className="relative mb-6">
                <input
                  id="password"
                  type={passwordVisible ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="relative w-full px-4 py-3 outline-none ring-offset-0 focus:ring-2 focus:ring-lime-500 shadow rounded-full border border-gray-100 bg-white"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setPasswordVisible(!passwordVisible)}
                  className="absolute top-1/2 right-0 transform -translate-y-1/2 mr-4 text-gray-400 hover:text-gray-600"
                >
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M1.75 10C1.75 10 4.75 4 10 4C15.25 4 18.25 10 18.25 10C18.25 10 15.25 16 10 16C4.75 16 1.75 10 1.75 10Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M10 12.25C11.2426 12.25 12.25 11.2426 12.25 10C12.25 8.75736 11.2426 7.75 10 7.75C8.75736 7.75 7.75 8.75736 7.75 10C7.75 11.2426 8.75736 12.25 10 12.25Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>

              {error && (
                <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm text-red-600 flex items-center gap-2 border border-red-100">
                  <div className="h-1.5 w-1.5 rounded-full bg-red-500" />
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex w-full py-3 px-6 items-center justify-center text-lg font-medium text-white hover:text-teal-900 border border-teal-900 hover:border-lime-500 bg-teal-900 hover:bg-lime-500 rounded-full transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? "Memproses..." : "Masuk Aplikasi"}
              </button>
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
