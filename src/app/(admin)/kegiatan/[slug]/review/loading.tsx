import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

export default function ReviewLoading() {
  return (
    <PageContainer width="form">
      <Skeleton className="h-9 w-72" />
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-40 w-full" />
      ))}
    </PageContainer>
  );
}
