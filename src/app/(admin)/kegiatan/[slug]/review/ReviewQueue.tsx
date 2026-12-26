"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ClipboardCheck, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/EmptyState";
import { SectionCard } from "@/components/patterns/section-card";
import { Badge } from "@/components/ui/badge";
import { getPhotoUrl } from "@/lib/photo-utils";
import { reviewSubmission } from "@/modules/submissions/actions";
import { formatAnswer } from "@/modules/submissions/format-answer";

interface ReviewSubmissionItem {
  id: string;
  data: Record<string, unknown>;
  latitude: number | null;
  longitude: number | null;
  areaCode: string | null;
  createdAt: string;
  formVersion: { version: number; form: { name: string } };
  attachments: { id: string; url: string }[];
}

export function ReviewQueue({ submissions }: { submissions: ReviewSubmissionItem[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function decide(id: string, decision: "APPROVED" | "REJECTED") {
    setPendingId(id);
    const res = await reviewSubmission(id, decision);
    setPendingId(null);

    if (!res.success) {
      toast.error(res.error);
      return;
    }
    toast.success(decision === "APPROVED" ? "Disetujui" : "Ditolak");
    router.refresh();
  }

  if (submissions.length === 0) {
    return <EmptyState icon={ClipboardCheck} title="Tidak ada submission menunggu review" />;
  }

  return (
    <div className="flex flex-col gap-4">
      {submissions.map((s) => (
        <SectionCard
          key={s.id}
          className="animate-in fade-in-0 duration-base ease-out"
          title={`${s.formVersion.form.name} v${s.formVersion.version}`}
          description={new Date(s.createdAt).toLocaleString("id-ID")}
          contentClassName="flex flex-col gap-4"
        >
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
              {Object.entries(s.data)
                .filter(([key]) => !key.startsWith("_"))
                .map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs text-muted-foreground">{key}</dt>
                    <dd className="break-words">{formatAnswer(value) || "-"}</dd>
                  </div>
                ))}
            </dl>

            {s.latitude != null && s.longitude != null && (
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="size-3.5" />
                {s.latitude.toFixed(5)}, {s.longitude.toFixed(5)}
                {s.areaCode && <Badge variant="outline" className="ml-1 font-mono">{s.areaCode}</Badge>}
              </p>
            )}

            {s.attachments.length > 0 && (
              <div className="flex gap-2">
                {s.attachments.map((a) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={a.id}
                    src={getPhotoUrl(a.url)}
                    alt="Lampiran"
                    className="size-16 border object-cover"
                  />
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={pendingId === s.id}
                onClick={() => decide(s.id, "REJECTED")}
              >
                <X />
                Tolak
              </Button>
              <Button size="sm" loading={pendingId === s.id} onClick={() => decide(s.id, "APPROVED")}>
                {pendingId !== s.id && <Check />}
                Setujui
              </Button>
            </div>
          </SectionCard>
      ))}
    </div>
  );
}
