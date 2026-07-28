import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { homeForRole } from "@/lib/role-home";

export default async function LegacyAdminPage() {
  const session = await getServerSession(authOptions);
  redirect(homeForRole(session?.user?.role));
}
