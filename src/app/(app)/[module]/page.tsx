import { notFound } from "next/navigation";
import { Construction } from "lucide-react";
import { NAV } from "@/components/nav";
import { EmptyState, PageHeader } from "@/components/ui/primitives";

// Placeholder for modules not yet built. Each module replaces this with its own route folder.
export default async function ModulePlaceholder({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const item = NAV.find((n) => n.href === `/${module}`);
  if (!item) notFound();
  return (
    <>
      <PageHeader title={item.label} />
      <EmptyState icon={Construction} title={`${item.label} is coming soon`} description="This module is scheduled in an upcoming development phase." />
    </>
  );
}
