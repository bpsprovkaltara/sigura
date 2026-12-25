import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

export default function PetaLoading() {
  return (
    <PageContainer fill>
      <div className="border-b p-4 sm:px-6">
        <Skeleton className="h-9 w-72" />
      </div>
      <Skeleton className="min-h-80 flex-1" />
    </PageContainer>
  );
}
