import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

export default function DataLoading() {
  return (
    <PageContainer>
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-9 w-full max-w-2xl" />
      <Skeleton className="h-96 w-full" />
    </PageContainer>
  );
}
