import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

export default function KegiatanLoading() {
  return (
    <PageContainer>
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-72 w-full" />
    </PageContainer>
  );
}
