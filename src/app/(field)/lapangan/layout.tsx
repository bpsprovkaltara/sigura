import type { ReactNode } from "react";
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { forms } from "@/application/composition/forms";
import { OfflinePages } from "./OfflinePages";

export default async function LapanganLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const assigned = await forms().assignedTo(session.user.id);
  const urls = ["/lapangan", ...assigned.map(({ form }) => `/lapangan/${form.project.slug}/${form.slug}`)];

  return (
    <>
      <OfflinePages userId={session.user.id} urls={urls} />
      {children}
    </>
  );
}
