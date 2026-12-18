import type { UserRole } from "@gateweave/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AppWindow,
  Bell,
  BookOpen,
  Bot,
  Building2,
  Cable,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  GitBranch,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  UserCog,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { apiClient } from "../../lib/apiClient";
import { cn } from "../../lib/utils";

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  roles?: UserRole[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Workspace",
    items: [
      { label: "Overview", to: "/dashboard", icon: LayoutDashboard },
      { label: "Employees", to: "/employees", icon: Users },
      { label: "Departments", to: "/departments", icon: Building2 },
    ],
  },
  {
    title: "Employee Lifecycle",
    items: [
      { label: "Onboarding", to: "/onboarding", icon: UserPlus },
      {
        label: "Offboarding",
        to: "/offboarding",
        icon: UserMinus,
        roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN", "MANAGER"],
      },
      {
        label: "Role Transitions",
        to: "/role-transitions",
        icon: UserCog,
        roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN", "MANAGER"],
      },
    ],
  },
  {
    title: "Access & Security",
    items: [
      { label: "Access Requests", to: "/access-requests", icon: KeyRound },
      { label: "App Inventory", to: "/applications", icon: AppWindow },
      {
        label: "Risk Intelligence",
        to: "/risks",
        icon: ShieldAlert,
        roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN", "MANAGER"],
      },
      {
        label: "Dependency Explorer",
        to: "/dependencies",
        icon: GitBranch,
        roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN", "MANAGER"],
      },
      { label: "Hardware Assets", to: "/hardware", icon: HardDrive },
    ],
  },
  {
    title: "Finance",
    items: [
      {
        label: "SaaS Subscriptions",
        to: "/subscriptions",
        icon: CreditCard,
        roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"],
      },
      {
        label: "License Optimization",
        to: "/license-optimization",
        icon: Sparkles,
        roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"],
      },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { label: "AI Copilot", to: "/copilot", icon: Bot },
      { label: "Knowledge Base", to: "/knowledge", icon: BookOpen },
      {
        label: "Approvals",
        to: "/approvals",
        icon: CheckSquare,
        roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN", "MANAGER"],
      },
      {
        label: "Audit Logs",
        to: "/audit-logs",
        icon: FileText,
        roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN", "MANAGER"],
      },
    ],
  },
  {
    title: "Privacy Governance",
    items: [
      { label: "Privacy Overview", to: "/privacy", icon: ShieldCheck, roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"] },
      { label: "Privacy Requests", to: "/privacy/requests", icon: FileText, roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"] },
      { label: "Privacy Approvals", to: "/privacy/approvals", icon: CheckSquare, roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"] },
      { label: "Retention Policies", to: "/privacy/policies", icon: Settings, roles: ["ORG_ADMIN", "HR_ADMIN"] },
      { label: "Legal Holds", to: "/privacy/legal-holds", icon: ShieldAlert, roles: ["ORG_ADMIN", "HR_ADMIN"] },
      { label: "Public Request Portal", to: "/privacy/request", icon: UserPlus, roles: ["ORG_ADMIN", "HR_ADMIN", "IT_ADMIN"] },
    ],
  },
  {
    title: "Settings",
    items: [
      {
        label: "Integrations & MCP",
        to: "/integrations",
        icon: Cable,
        roles: ["ORG_ADMIN", "IT_ADMIN"],
      },
      {
        label: "Org Settings",
        to: "/settings",
        icon: Settings,
        roles: ["ORG_ADMIN"],
      },
      {
        label: "User Roles",
        to: "/roles",
        icon: Activity,
        roles: ["ORG_ADMIN"],
      },
    ],
  },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const notificationsQuery = useQuery({
    queryKey: ["notifications", user?.id],
    queryFn: async () => {
      const res = await apiClient.get("/notifications");
      return (res.data.data?.notifications ?? []) as Array<{
        id: string;
        title: string;
        message: string;
        isRead: boolean;
        createdAt: string;
      }>;
    },
    refetchInterval: 20_000,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/notifications/${id}/read`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const unreadCount = (notificationsQuery.data ?? []).filter((n) => !n.isRead).length;
  const initials = (user?.fullName ?? "GW")
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleGlobalSearch = (e: FormEvent) => {
    e.preventDefault();
    if (globalSearch.trim()) {
      navigate(`/employees?search=${encodeURIComponent(globalSearch.trim())}`);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out");
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/35 md:hidden"
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex h-screen w-60 flex-col border-r border-slate-200 bg-white transition-all duration-200 shrink-0 md:sticky md:top-0 md:translate-x-0",
          mobileNavOpen ? "translate-x-0" : "-translate-x-full",
          collapsed ? "md:w-16" : "md:w-60"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3.5">
          <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <img
              src="/gateweave-icon.png"
              alt="GateWeave AI"
              className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
            {!collapsed && (
              <div className="truncate">
                <div className="text-sm font-semibold tracking-tight text-slate-900">
                  GateWeave AI
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  {user?.organizationName ?? "Acme Technologies"}
                </div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer md:block"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.roles || (user && item.roles.includes(user.role))
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.title}>
                {!collapsed && (
                  <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-400">
                    {group.title}
                  </div>
                )}
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === "/" || item.to === "/privacy"}
                        onClick={() => setMobileNavOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                            isActive
                              ? "bg-indigo-50 text-indigo-700"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          {!collapsed && user && (
            <div className="mb-2 px-1">
              <div className="text-xs font-medium text-slate-900 truncate">{user.fullName}</div>
              <div className="text-[11px] text-slate-500 truncate">{user.role}</div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:gap-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
            className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 md:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>
          <form onSubmit={handleGlobalSearch} className="relative w-full max-w-sm">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search employees by name, email, or code..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </form>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-xs text-slate-500">
              {new Date().toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>

            {user && (
              <div className="hidden sm:flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-semibold text-white">
                  {initials}
                </span>
                <span className="text-xs font-medium text-slate-700">{user.fullName}</span>
                <span className="text-[10px] text-slate-400">({user.role})</span>
              </div>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-30">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-900">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                    {(notificationsQuery.data ?? []).length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">No notifications</p>
                    ) : (
                      notificationsQuery.data?.map((n) => (
                        <div
                          key={n.id}
                          onClick={() => !n.isRead && markReadMutation.mutate(n.id)}
                          className={cn(
                            "rounded-lg border p-2.5 text-xs cursor-pointer",
                            n.isRead
                              ? "border-slate-100 bg-slate-50 text-slate-500"
                              : "border-indigo-100 bg-indigo-50/50 text-slate-900"
                          )}
                        >
                          <div className="font-medium">{n.title}</div>
                          <div className="mt-0.5 text-[11px] text-slate-500">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-3 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
