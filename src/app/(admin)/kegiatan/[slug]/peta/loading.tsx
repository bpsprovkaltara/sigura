import { Skeleton } from "@/components/ui/skeleton";

export default function PetaLoading() {
  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-9 w-72" />
      </div>
      <Skeleton className="flex-1 w-full rounded-lg" />
    </div>
  );
}
