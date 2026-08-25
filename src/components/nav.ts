import {
  LayoutDashboard, UserCircle, FileText, ScanSearch, Target, Link2, Code2, Globe, Mail, TrendingUp, Briefcase, Bot, Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem { href: string; label: string; icon: LucideIcon }

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/profile", label: "My Profile", icon: UserCircle },
  { href: "/resumes", label: "Resume Builder", icon: FileText },
  { href: "/ats", label: "ATS Analyzer", icon: ScanSearch },
  { href: "/jobs", label: "Job Matcher", icon: Target },
  { href: "/linkedin", label: "LinkedIn", icon: Link2 },
  { href: "/github", label: "GitHub", icon: Code2 },
  { href: "/portfolio", label: "Portfolio", icon: Globe },
  { href: "/cover-letters", label: "Cover Letter", icon: Mail },
  { href: "/career", label: "Career Growth", icon: TrendingUp },
  { href: "/applications", label: "Applications", icon: Briefcase },
  { href: "/assistant", label: "AI Assistant", icon: Bot },
  { href: "/settings", label: "Settings", icon: Settings },
];
