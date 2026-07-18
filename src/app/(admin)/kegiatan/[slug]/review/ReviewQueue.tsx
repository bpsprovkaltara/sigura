"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, X, Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

const HIDDEN_KEYS = new Set(["_migratedFromBusinessId"]);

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
    return <p className="text-sm text-muted-foreground">Tidak ada submission menunggu review.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {submissions.map((s) => (
        <Card key={s.id}>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-medium">
              {s.formVersion.form.name} <span className="text-muted-foreground">v{s.formVersion.version}</span>
            </CardTitle>
            <span className="text-xs text-muted-foreground">
              {new Date(s.createdAt).toLocaleString("id-ID")}
            </span>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
              {Object.entries(s.data)
                .filter(([key]) => !HIDDEN_KEYS.has(key))
                .map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-xs text-muted-foreground">{key}</dt>
                    <dd className="truncate">{formatAnswer(value) || "-"}</dd>
                  </div>
                ))}
            </dl>

            {s.latitude != null && s.longitude != null && (
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="size-3.5" />
                {s.latitude.toFixed(5)}, {s.longitude.toFixed(5)}
                {s.areaCode && <Badge variant="outline" className="ml-1">{s.areaCode}</Badge>}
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
                    className="h-16 w-16 rounded-md border object-cover"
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
                {pendingId === s.id ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
                Tolak
              </Button>
              <Button size="sm" disabled={pendingId === s.id} onClick={() => decide(s.id, "APPROVED")}>
                {pendingId === s.id ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                Setujui
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
