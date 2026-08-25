"use client";

import { useState } from "react";
import { Code2, RefreshCw, Unlink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge, EmptyState, PageHeader, Progress } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn, formatDate } from "@/lib/utils";
import type { GithubView } from "./service";
import type { GithubAnalysis } from "./schemas";

const AREA: Record<keyof GithubAnalysis["areas"], string> = { profile: "Profile", readme: "Profile README", repos: "Repositories", documentation: "Documentation", activity: "Activity" };

export function GithubOptimizer({ initial }: { initial: GithubView | null }) {
  const [view, setView] = useState(initial);
  const [username, setUsername] = useState(initial?.username ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analyze(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setLoading(true);
    try { setView(await apiJson.post<GithubView>("/api/github", { username })); }
    catch (err) { setError(err instanceof ApiClientError ? (err.code === "VALIDATION_ERROR" ? "Enter a valid GitHub username." : err.message) : "Couldn't analyze this profile. Please try again."); }
    finally { setLoading(false); }
  }
  async function disconnect() {
    try { await apiJson.del("/api/github"); setView(null); setUsername(""); toast.success("GitHub data removed"); }
    catch (err) { toast.error(err instanceof ApiClientError ? err.message : "Couldn't remove."); }
  }

  const a = view?.analysis;
  const s = view?.snapshot;
  const failing = a?.checks.filter((c) => !c.ok).sort((x, y) => y.weight - x.weight) ?? [];

  return (
    <>
      <PageHeader title="GitHub Optimizer" description="We read your public GitHub profile and repositories and score how they look to a recruiter. Nothing is changed on GitHub." />
      <Card className="mb-6">
        <CardContent className="pt-5">
          <form onSubmit={analyze} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <FormField label="GitHub username" htmlFor="gh-username" className="flex-1" hint="Public profiles only. Add GITHUB_TOKEN on the server for higher API limits."><Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="octocat" autoComplete="off" /></FormField>
            <Button type="submit" loading={loading} disabled={!username.trim()}>{loading ? "Fetching from GitHub…" : view ? <><RefreshCw /> Refresh</> : "Analyze"}</Button>
            {view && <Button type="button" variant="ghost" onClick={disconnect}><Unlink /> Remove</Button>}
          </form>
          {error && <Alert variant="destructive" className="mt-3">{error}</Alert>}
        </CardContent>
      </Card>

      {!view || !a || !s ? (
        <EmptyState icon={Code2} title="No GitHub profile analyzed yet" description="Enter your username above. We fetch public data only, and show exactly what we retrieved." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle>What we retrieved</CardTitle><CardDescription>@{s.username} · {s.publicRepos} public repos · {s.followers} followers · fetched {formatDate(view.fetchedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</CardDescription></CardHeader>
              <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
                <p><span className="text-muted-foreground">Name:</span> {s.name || <em className="text-muted-foreground">not set</em>}</p>
                <p><span className="text-muted-foreground">Location:</span> {s.location || <em className="text-muted-foreground">not set</em>}</p>
                <p className="sm:col-span-2"><span className="text-muted-foreground">Bio:</span> {s.bio || <em className="text-muted-foreground">not set</em>}</p>
                <p className="sm:col-span-2"><span className="text-muted-foreground">Profile README:</span> {s.profileReadme ? `${s.profileReadme.length} characters` : <em className="text-muted-foreground">none found</em>}</p>
                {a.languages.length > 0 && <p className="sm:col-span-2"><span className="text-muted-foreground">Languages:</span> {a.languages.map((l) => `${l.name} (${l.count})`).join(", ")}</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Repositories</CardTitle><CardDescription>Most recently pushed first. README checked for the top {s.repos.filter((r) => r.hasReadme !== null).length} original repos.</CardDescription></CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {s.repos.map((r) => (
                    <li key={r.name} className="flex flex-wrap items-center gap-2 py-2">
                      <a href={r.url} target="_blank" rel="noopener" className="font-medium hover:underline">{r.name}</a>
                      {r.fork && <Badge variant="outline">fork</Badge>}
                      {r.language && <Badge variant="secondary">{r.language}</Badge>}
                      <span className="text-xs text-muted-foreground">★ {r.stars}</span>
                      {r.hasReadme === false && <Badge variant="destructive">no README</Badge>}
                      {!r.fork && r.description.trim().length < 20 && <Badge variant="warning">no description</Badge>}
                      <span className="w-full truncate text-xs text-muted-foreground sm:w-auto sm:flex-1">{r.description}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <aside className="order-first lg:order-none">
            <div className="space-y-4 lg:sticky lg:top-20">
              <Card>
                <CardHeader><CardTitle>GitHub professional score</CardTitle></CardHeader>
                <CardContent>
                  <p className={cn("text-4xl font-semibold tabular-nums", a.score >= 80 ? "text-success" : a.score >= 50 ? "text-warning" : "text-destructive")} data-testid="github-score">{a.score}<span className="text-base text-muted-foreground"> / 100</span></p>
                  <ul className="mt-3 space-y-2">
                    {(Object.keys(AREA) as (keyof typeof AREA)[]).map((k) => (
                      <li key={k} className="text-sm"><div className="flex justify-between"><span>{AREA[k]}</span><span className="tabular-nums text-muted-foreground">{a.areas[k]}%</span></div><Progress value={a.areas[k]} label={AREA[k]} className="mt-1 h-1.5" /></li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Recommendations</CardTitle><CardDescription>{failing.length === 0 ? "Looks great." : `${failing.length} improvements, most impactful first.`}</CardDescription></CardHeader>
                <CardContent>
                  <ul className="space-y-2">{failing.map((c) => <li key={c.key} className="flex items-start gap-2 text-sm"><Badge variant={c.weight >= 10 ? "destructive" : c.weight >= 6 ? "warning" : "secondary"} className="mt-0.5 shrink-0 capitalize">{c.area}</Badge><span>{c.advice}</span></li>)}</ul>
                </CardContent>
              </Card>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
