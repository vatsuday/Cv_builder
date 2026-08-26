import { PageHeader, Skeleton } from "@/components/ui/primitives";

export default function Loading() {
  return (
    <>
      <PageHeader title="Jobs" description="Finding roles that fit your resume…" />
      <Skeleton className="mb-4 h-28" />
      <div className="grid gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div>
    </>
  );
}
