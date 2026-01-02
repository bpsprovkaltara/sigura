"use client";

/**
 * ProfilePage Component
 * 
 * Halaman Profil dengan Rangkuman Eksekutif hasil geotagging.
 * Menampilkan:
 * - Informasi akun pengguna
 * - Statistik geotagging (total, synced, active)
 * - Grafik batang aktivitas 7 hari terakhir
 * - Breakdown kategori KBLI
 * - Cakupan wilayah SLS
 * - (SUPERVISOR) Toggle untuk melihat statistik tim
 * 
 * @page
 */

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Building2,
  CheckCircle2,
  Clock,
  TrendingUp,
  MapPin,
  Users,
  Loader2,
  BarChart3,
  LogOut
} from "lucide-react";
import { handleSignOut } from "@/lib/auth-utils";
import { toast } from "sonner";

/** Interface untuk statistik profil dari API */
interface ProfileStats {
  totalBusinesses: number;
  syncedBusinesses: number;
  activeBusinesses: number;
  closedBusinesses: number;
  categoryBreakdown: { category: string; count: number }[];
  dailyActivity: { date: string; count: number }[];
  slsCoverage: { slsCode: string; slsName: string; desa: string; count: number }[];
  teamStats?: { memberId: string; memberName: string; totalBusinesses: number }[];
}

/** Label kategori KBLI */
const KBLI_LABELS: Record<string, string> = {
  A: "Pertanian",
  B: "Pertambangan",
  C: "Industri",
  D: "Listrik/Gas",
  E: "Air/Limbah",
  F: "Konstruksi",
  G: "Perdagangan",
  H: "Transportasi",
  I: "Akomodasi",
  J: "Informasi",
  K: "Keuangan",
  L: "Real Estat",
  M: "Profesional",
  N: "Penyewaan",
  O: "Pemerintahan",
  P: "Pendidikan",
  Q: "Kesehatan",
  R: "Hiburan",
  S: "Jasa Lainnya",
  T: "Rumah Tangga",
  U: "Internasional",
};

/**
 * Komponen Grafik Batang Sederhana
 * Menampilkan aktivitas 7 hari terakhir
 */
function BarChart({ data }: { data: { date: string; count: number }[] }) {
  const maxCount = Math.max(...data.map(d => d.count), 1);
  const days = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

  return (
    <div className="flex items-end justify-between gap-2 h-32 px-2">
      {data.map((item, index) => {
        const height = (item.count / maxCount) * 100;
        const dayIndex = new Date(item.date).getDay();

        return (
          <div key={item.date} className="flex flex-col items-center flex-1">
            {/* Bar */}
            <div
              className="w-full bg-primary/20 rounded-t-md relative overflow-hidden"
              style={{ height: "100px" }}
            >
              <div
                className="absolute bottom-0 w-full bg-gradient-to-t from-primary to-primary/70 rounded-t-md transition-all duration-500"
                style={{ height: `${height}%` }}
              />
              {/* Count label */}
              {item.count > 0 && (
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10px] font-bold text-white">
                  {item.count}
                </span>
              )}
            </div>
            {/* Day label */}
            <span className="text-[10px] text-slate-500 mt-1 font-medium">
              {days[dayIndex]}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Komponen Kartu Statistik
 */
function StatCard({
  title,
  value,
  icon: Icon,
  color = "primary",
  description
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  color?: "primary" | "green" | "orange" | "blue";
  description?: string;
}) {
  const colorClasses = {
    primary: "bg-orange-50 text-primary",
    green: "bg-green-50 text-green-600",
    orange: "bg-amber-50 text-amber-600",
    blue: "bg-blue-50 text-blue-600"
  };

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className={`p-2 rounded-full ${colorClasses[color]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="text-3xl font-bold text-slate-800">{value}</p>
      {description && (
        <p className="text-xs text-slate-400 mt-1">{description}</p>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const { data: session } = useSession();
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showTeam, setShowTeam] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const isSupervisor = session?.user?.role === "SUPERVISOR";

  /**
   * Fetch statistik dari API
   */
  const fetchStats = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      if (showTeam && isSupervisor) {
        params.set("team", "true");
      }

      const response = await fetch(`/api/profile/stats?${params}`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (error) {
      console.error("Error fetching profile stats:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user?.id) {
      fetchStats();
    }
  }, [session, showTeam]);

  /**
   * Get initials dari nama
   */
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  /**
   * Get role badge variant
   */
  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "ADMIN":
        return "default";
      case "SUPERVISOR":
        return "secondary";
      default:
        return "outline";
    }
  };

  /**
   * Handle logout
   */
  const onSignOut = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await handleSignOut();
    } catch (error) {
      toast.error("Gagal logout", {
        description: "Silakan coba lagi",
      });
      setIsLoggingOut(false);
    }
  };

  if (!session) {
    return null;
  }

  const userName = session.user.name || "User";
  const userEmail = session.user.email || "";
  const userRole = session.user.role || "ENUMERATOR";

  return (
    <div className="h-full w-full overflow-y-auto container mx-auto p-6 pb-32 md:pb-24 max-w-4xl">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-primary">Profil Saya</h1>
        <p className="text-slate-500 mt-1">
          Rangkuman eksekutif hasil geotagging Anda
        </p>
      </div>

      {/* Profile Info */}
      <div className="grid gap-6 md:grid-cols-3 mb-8">
        <Card className="md:col-span-1 rounded-2xl border-slate-100">
          <CardContent className="flex flex-col items-center pt-6">
            <Avatar className="h-24 w-24 mb-4 ring-4 ring-orange-100">
              <AvatarImage src="" alt={userName} />
              <AvatarFallback className="text-2xl bg-primary text-white font-bold">
                {getInitials(userName)}
              </AvatarFallback>
            </Avatar>
            <h2 className="text-xl font-bold text-slate-800 text-center">
              {userName}
            </h2>
            <p className="text-sm text-slate-500">{userEmail}</p>
            <Badge className="mt-3" variant={getRoleBadgeVariant(userRole)}>
              {userRole}
            </Badge>
          </CardContent>
        </Card>

        <Card className="md:col-span-2 rounded-2xl border-slate-100">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg text-primary">Statistik Geotagging</CardTitle>
                <CardDescription>
                  {showTeam && isSupervisor ? "Data tim Anda" : "Data pendataan Anda"}
                </CardDescription>
              </div>

              {/* SUPERVISOR Team Toggle */}
              {isSupervisor && (
                <div className="flex items-center gap-2">
                  <Label htmlFor="team-toggle" className="text-xs text-slate-500">
                    Lihat Tim
                  </Label>
                  <Switch
                    id="team-toggle"
                    checked={showTeam}
                    onCheckedChange={setShowTeam}
                  />
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : stats ? (
              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  title="Total Usaha"
                  value={stats.totalBusinesses}
                  icon={Building2}
                  color="primary"
                />
                <StatCard
                  title="Tersinkron"
                  value={stats.syncedBusinesses}
                  icon={CheckCircle2}
                  color="green"
                />
                <StatCard
                  title="Usaha Aktif"
                  value={stats.activeBusinesses}
                  icon={TrendingUp}
                  color="blue"
                />
                <StatCard
                  title="Tutup/Nonaktif"
                  value={stats.closedBusinesses}
                  icon={Clock}
                  color="orange"
                />
              </div>
            ) : (
              <p className="text-center text-slate-500 py-4">Gagal memuat data</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      {!isLoading && stats && (
        <div className="grid gap-6 md:grid-cols-2 mb-8">
          {/* Bar Chart - Daily Activity */}
          <Card className="rounded-2xl border-slate-100">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                Aktivitas 7 Hari Terakhir
              </CardTitle>
            </CardHeader>
            <CardContent>
              {stats.dailyActivity.some(d => d.count > 0) ? (
                <BarChart data={stats.dailyActivity} />
              ) : (
                <div className="flex items-center justify-center h-32 text-slate-400 text-sm">
                  Belum ada aktivitas
                </div>
              )}
            </CardContent>
          </Card>

          {/* Category Breakdown */}
          <Card className="rounded-2xl border-slate-100">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                Kategori Usaha
              </CardTitle>
            </CardHeader>
            <CardContent>
              {stats.categoryBreakdown.length > 0 ? (
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {stats.categoryBreakdown.slice(0, 5).map((cat) => (
                    <div key={cat.category} className="flex items-center justify-between">
                      <span className="text-sm text-slate-600">
                        {KBLI_LABELS[cat.category] || cat.category}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {cat.count}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center h-32 text-slate-400 text-sm">
                  Belum ada data
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* SLS Coverage */}
      {!isLoading && stats && stats.slsCoverage.length > 0 && (
        <Card className="rounded-2xl border-slate-100 mb-8">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              Cakupan Wilayah SLS
            </CardTitle>
            <CardDescription>Top 10 SLS yang sudah di-cover</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.slsCoverage.map((sls) => (
                <div
                  key={sls.slsCode}
                  className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-700">{sls.slsName}</p>
                    <p className="text-xs text-slate-400">{sls.desa}</p>
                  </div>
                  <Badge className="bg-primary/10 text-primary border-0">
                    {sls.count} usaha
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Team Stats (SUPERVISOR only) */}
      {!isLoading && stats?.teamStats && showTeam && (
        <Card className="rounded-2xl border-slate-100 mb-8">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Statistik Tim
            </CardTitle>
            <CardDescription>Performa anggota tim</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {stats.teamStats.map((member, index) => (
                <div
                  key={member.memberId}
                  className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                      {index + 1}
                    </span>
                    <p className="text-sm font-medium text-slate-700">{member.memberName}</p>
                  </div>
                  <Badge variant="secondary">
                    {member.totalBusinesses} usaha
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Logout Button */}
      <Button
        onClick={onSignOut}
        disabled={isLoggingOut}
        variant="outline"
        className="w-full h-12 rounded-full border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
      >
        {isLoggingOut ? (
          <Loader2 className="h-5 w-5 mr-2 animate-spin" />
        ) : (
          <LogOut className="h-5 w-5 mr-2" />
        )}
        {isLoggingOut ? "Logging out..." : "Logout"}
      </Button>
    </div>
  );
}
