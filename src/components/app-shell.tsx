"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LogOut, Menu, Moon, Sparkles, Sun, X } from "lucide-react";
import { NAV } from "./nav";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

function Brand() {
  return (
    <Link href="/dashboard" className="mb-6 flex items-center gap-2.5 px-2">
      <span className="bg-brand grid size-9 place-items-center rounded-xl text-white shadow-md shadow-primary/30"><Sparkles className="size-5" aria-hidden /></span>
      <span className="text-lg font-bold tracking-tight">Career<span className="text-gradient">OS</span></span>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon, color }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-all duration-150",
              active ? "bg-accent text-accent-foreground shadow-sm" : "text-muted-foreground hover:translate-x-0.5 hover:bg-muted hover:text-foreground",
            )}
          >
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-md transition-transform group-hover:scale-110", color)}>
              <Icon className="size-4" aria-hidden />
            </span>
            {label}
            {active && <span className="ml-auto size-1.5 rounded-full bg-primary" aria-hidden />}
          </Link>
        );
      })}
    </nav>
  );
}

// Theme lives on <html>; subscribe to it as an external store to avoid hydration mismatch.
const themeListeners = new Set<() => void>();
const subscribeTheme = (cb: () => void) => { themeListeners.add(cb); return () => themeListeners.delete(cb); };
const getTheme = () => document.documentElement.classList.contains("dark");

function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, getTheme, () => false);
  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* ignore */ }
    themeListeners.forEach((cb) => cb());
  }
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} className="rounded-full">
      {dark ? <Sun className="text-amber-400" /> : <Moon className="text-indigo-500" />}
    </Button>
  );
}

function initials(name?: string | null, email?: string | null) {
  const src = (name ?? email ?? "?").trim();
  const parts = src.split(/[\s._-]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2)).toUpperCase();
}

export function AppShell({ user, children }: { user: { name?: string | null; email?: string | null }; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-card/80 p-4 backdrop-blur lg:flex">
        <Brand />
        <NavLinks />
        <div className="mt-auto rounded-xl border border-primary/20 bg-accent/60 p-3 text-xs text-accent-foreground">
          <p className="font-semibold">Tip</p>
          <p className="mt-0.5 opacity-90">Run the ATS Analyzer after every edit — small wording changes can move your score a lot.</p>
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-fade-up flex-col bg-card p-4 shadow-xl" role="dialog" aria-label="Navigation">
            <div className="flex items-start justify-between">
              <Brand />
              <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Close menu"><X /></Button>
            </div>
            <NavLinks onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/70 px-4 backdrop-blur">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></Button>
          <div className="flex-1" />
          <ThemeToggle />
          <span className="hidden items-center gap-2 sm:flex" title={user.email ?? undefined}>
            <span className="bg-brand grid size-8 place-items-center rounded-full text-xs font-semibold text-white">{initials(user.name, user.email)}</span>
            <span className="max-w-[160px] truncate text-sm font-medium">{user.name ?? user.email}</span>
          </span>
          <Button variant="ghost" size="icon" onClick={() => signOut({ callbackUrl: "/" })} aria-label="Sign out"><LogOut /></Button>
        </header>
        {/* key on pathname re-runs the entrance animation on every navigation */}
        <main key={pathname} className="mx-auto w-full max-w-6xl flex-1 animate-fade-up p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
