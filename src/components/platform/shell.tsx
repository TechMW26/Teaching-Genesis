"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  LayoutDashboard,
  GraduationCap,
  Library,
  Users,
  Building2,
  History,
  Settings2,
  ArrowUpRight,
  Menu,
  X,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Calendar,
  MessageCircle,
  TrendingUp,
  Heart,
  Compass,
  ClipboardList,
  School,
  Sparkles,
  UserCheck,
  Wifi,
} from "lucide-react";
import { useState } from "react";
import { modules } from "@/lib/platform/modules";
import { canManage, type Account } from "@/lib/platform/policy";
const icons: Record<string, typeof BookOpen> = {
  BookOpen,
  Calendar,
  MessageCircle,
  TrendingUp,
  Heart,
  Compass,
  ClipboardList,
  School,
  Sparkles,
  UserCheck,
  ShieldCheck,
};
export function Shell({
  user,
  orgName,
  children,
}: {
  user: Account;
  orgName: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const link = (href: string, name: string, Icon: typeof BookOpen) => (
    <Link
      onClick={() => setOpen(false)}
      key={href}
      className={`nav-link ${path === href ? "selected" : ""}`}
      href={href}
    >
      <Icon size={17} />
      <span>{name}</span>
      {path === href && <ChevronRight className="ml-auto" size={14} />}
    </Link>
  );
  return (
    <div className="workspace">
      <aside className={`sidebar ${open ? "is-open" : ""}`}>
        <Link href="/dashboard" className="brand">
          <span className="brand-mark">
            <GraduationCap size={24} />
          </span>
          guruji<span className="brand-dot">.</span>
        </Link>
        <button
          aria-label="Close navigation"
          className="mobile-close"
          onClick={() => setOpen(false)}
        >
          <X />
        </button>
        <div className="org-label">
          <span className="org-avatar">{orgName[0]}</span>
          <div>
            <strong>{orgName}</strong>
            <small>Learning workspace</small>
          </div>
        </div>
        <div className="nav-scroll">
          <p className="nav-caption">WORKSPACE</p>
          {link("/dashboard", "Overview", LayoutDashboard)}
          {link("/dashboard/teachers", "AI teachers", GraduationCap)}
          {link("/dashboard/knowledge", "Knowledge library", Library)}
          {link("/dashboard/conversations", "Conversations", History)}
          <p className="nav-caption">TEACHING & LEARNING</p>
          {modules
            .filter((m) => m.read.includes(user.role))
            .map((m) =>
              link("/dashboard/" + m.key, m.name, icons[m.icon] || BookOpen),
            )}
          <p className="nav-caption">MANAGEMENT</p>
          {canManage(user.role) &&
            link("/dashboard/accounts", "People & access", Users)}
          {user.role === "superadmin" &&
            link("/dashboard/organisations", "Organisations", Building2)}
          {link("/dashboard/settings", "Account settings", Settings2)}
          {link("/dashboard/platform", "Platform & offline", Wifi)}
          {canManage(user.role) &&
            link("/dashboard/api", "API reference", Settings2)}
        </div>
        <div className="sidebar-bottom">
          <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
          <div>
            <strong>{user.name}</strong>
            <small>{user.role.replace("_", " ")}</small>
          </div>
          <button
            aria-label="Sign out"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              router.replace("/login");
              router.refresh();
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <button
            className="mobile-menu"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            Workspace <ChevronRight size={13} />{" "}
            <span>
              {path === "/dashboard"
                ? "Overview"
                : path.startsWith("/admin")
                  ? "AI teachers"
                  : path.split("/").pop()?.replaceAll("-", " ")}
            </span>
          </div>
          <div className="topbar-right">
            <span className="live-dot" /> Learning, connected{" "}
            <span className="avatar small">{user.name[0]}</span>
          </div>
        </header>
        <main className="workspace-main">{children}</main>
        <footer className="workspace-footer">
          GURUJI · A little guidance. A world of possibilities.
          <span>
            Built for better learning <ArrowUpRight size={12} />
          </span>
        </footer>
      </div>
    </div>
  );
}
