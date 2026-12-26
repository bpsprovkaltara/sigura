import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

export default function WilkerstatLoading() {
  return (
    <PageContainer>
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-64 w-full" />
    </PageContainer>
  );
}
