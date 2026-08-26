import { LayoutDashboard, FileText, ScanSearch, Sparkles, LayoutTemplate, Bot, Briefcase, Settings, type LucideIcon } from "lucide-react";

/** `color` tints the icon chip so each section is recognisable at a glance. */
export interface NavItem { href: string; label: string; icon: LucideIcon; color: string }

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, color: "text-indigo-600 bg-indigo-500/12 dark:text-indigo-300" },
  { href: "/resumes", label: "My Resumes", icon: FileText, color: "text-sky-600 bg-sky-500/12 dark:text-sky-300" },
  { href: "/ats", label: "ATS Analyzer", icon: ScanSearch, color: "text-emerald-600 bg-emerald-500/12 dark:text-emerald-300" },
  { href: "/enhance", label: "CV Enhancer", icon: Sparkles, color: "text-amber-600 bg-amber-500/12 dark:text-amber-300" },
  { href: "/templates", label: "Templates", icon: LayoutTemplate, color: "text-pink-600 bg-pink-500/12 dark:text-pink-300" },
  { href: "/jobs", label: "Jobs", icon: Briefcase, color: "text-violet-600 bg-violet-500/12 dark:text-violet-300" },
  { href: "/assistant", label: "AI Assistant", icon: Bot, color: "text-cyan-600 bg-cyan-500/12 dark:text-cyan-300" },
  { href: "/settings", label: "Settings", icon: Settings, color: "text-slate-600 bg-slate-500/12 dark:text-slate-300" },
];
