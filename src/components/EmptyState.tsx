import type { LucideIcon } from "lucide-react";
import { EmptyState as BaseEmptyState } from "@/components/patterns/empty-state";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  className?: string;
}

/** EmptyState desain sistem dengan ikon sebagai ilustrasi, dipakai semua daftar yang bisa kosong. */
export function EmptyState({ icon: Icon, title, description, className }: EmptyStateProps) {
  return (
    <BaseEmptyState
      compact
      illustration={<Icon className="size-8 text-muted-foreground" strokeWidth={1.5} />}
      title={title}
      description={description}
      className={cn("border border-dashed border-input py-14 animate-in fade-in-0 duration-base ease-out", className)}
    />
  );
}
