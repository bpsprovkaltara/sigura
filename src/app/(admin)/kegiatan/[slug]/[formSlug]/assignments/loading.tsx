import { PageContainer } from "@/components/layout/PageContainer";
import { Skeleton } from "@/components/ui/skeleton";

export default function AssignmentsLoading() {
  return (
    <PageContainer width="form">
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </PageContainer>
  );
}
