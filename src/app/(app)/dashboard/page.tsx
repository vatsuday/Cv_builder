import type { Metadata } from "next";
import Link from "next/link";
import { Download, Pencil, ScanSearch, Sparkles, UploadCloud } from "lucide-react";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, PageHeader } from "@/components/ui/primitives";
import { listResumes } from "@/features/resume/service";
import { latestAnalysis } from "@/features/ats/content-service";
import { UploadDropzone } from "@/features/upload/upload-dropzone";
import { scoreTone } from "@/features/ats/analysis-view";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user.id;
  const resumes = await listResumes(userId);
  const scores = await Promise.all(resumes.slice(0, 12).map((r) => latestAnalysis(userId, r.id).then((a) => a?.analysis.score ?? null).catch(() => null)));

  return (
    <>
      <PageHeader title="Welcome" description="Upload your CV, and we'll analyze it, improve it for ATS, and let you pick a template, edit and download." />
      <Card className="mb-8">
        <CardContent className="pt-5"><UploadDropzone /></CardContent>
      </Card>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">My Resumes</h2>
        {resumes.length > 0 && <Button asChild size="sm" variant="ghost"><Link href="/resumes">View all</Link></Button>}
      </div>

      {resumes.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed p-8 text-center">
          <UploadCloud className="mb-2 size-8 text-muted-foreground" />
          <p className="font-medium">No resume yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Upload your existing CV above to get started in seconds.</p>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resumes.slice(0, 12).map((r, i) => (
            <li key={r.id}>
              <Card className="flex h-full flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="min-w-0 truncate"><Link href={`/resumes/${r.id}`} className="hover:underline">{r.title}</Link></CardTitle>
                    {scores[i] !== null && <Badge variant={scores[i]! >= 80 ? "success" : scores[i]! >= 60 ? "warning" : "destructive"} className={scoreTone(scores[i]!)}>ATS {scores[i]}</Badge>}
                  </div>
                  <CardDescription>Updated {formatDate(r.updatedAt.toISOString(), { day: "numeric", month: "short", year: "numeric" })}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto flex flex-wrap gap-1.5">
                  <Button asChild size="sm" variant="outline"><Link href={`/resumes/${r.id}?tab=edit`}><Pencil /> Edit</Link></Button>
                  <Button asChild size="sm" variant="outline"><Link href={`/resumes/${r.id}?tab=enhance`}><Sparkles /> Enhance</Link></Button>
                  <Button asChild size="sm" variant="ghost"><Link href={`/resumes/${r.id}`}><ScanSearch /> ATS</Link></Button>
                  <Button asChild size="sm" variant="ghost"><a href={`/api/resumes/${r.id}/pdf?download=1`}><Download /></a></Button>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
