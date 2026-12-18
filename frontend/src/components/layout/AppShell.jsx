import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Radar,
  FileText,
  BarChart3,
  ShieldCheck,
  Sparkles,
  Search,
  Bell,
  LogOut,
  Plus,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { api } from '../../services/api.js';

export function AppShell({ children, globalSearch, setGlobalSearch, onNewRequest }) {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [showNotif, setShowNotif] = useState(false);

  useEffect(() => {
    api
      .get('/admin/notifications')
      .then((res) => setNotifications(res.notifications || []))
      .catch(() => {});
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markRead = async (id) => {
    await api.patch(`/admin/notifications/${id}/read`, {}).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const navItems =
    user?.role === 'EMPLOYEE'
      ? [
          { to: '/employee', label: 'My Requests', icon: LayoutDashboard },
          { to: '/assistant', label: 'Policy Assistant', icon: Sparkles },
        ]
      : user?.role === 'HR'
        ? [
            { to: '/hr/workspace', label: 'Workspace', icon: LayoutDashboard },
            { to: '/hr/radar', label: 'AI Issue Radar', icon: Radar },
            { to: '/hr/impact', label: 'Impact & Alerts', icon: BarChart3 },
            { to: '/hr/policies', label: 'HR Policies', icon: FileText },
            { to: '/assistant', label: 'Policy Assistant', icon: Sparkles },
          ]
        : [
            { to: '/admin', label: 'Admin Console', icon: ShieldCheck },
            { to: '/hr/workspace', label: 'HR Workspace', icon: LayoutDashboard },
            { to: '/hr/radar', label: 'AI Issue Radar', icon: Radar },
            { to: '/hr/impact', label: 'Impact & Alerts', icon: BarChart3 },
            { to: '/hr/policies', label: 'HR Policies', icon: FileText },
          ];

  return (
    <div className="flex min-h-screen bg-[#0B1220] text-slate-900 dark:text-slate-100">
      {/* Left Deep Navy Sidebar matching reference UI */}
      <aside
        className={`flex flex-col justify-between bg-[#0B1220] text-white transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div>
          {/* Brand */}
          <div className="flex items-center justify-between px-5 py-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/25">
                <Sparkles className="h-5 w-5" />
              </div>
              {!collapsed && (
                <div>
                  <div className="font-display text-lg font-bold tracking-tight text-white">
                    WorkZen
                  </div>
                  <div className="text-[10px] font-medium uppercase tracking-widest text-emerald-400">
                    HR Intelligence
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              title="Toggle sidebar"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          </div>

          {/* Navigation with curved active cutout */}
          <nav className="mt-4 space-y-2 pl-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all ${
                      isActive
                        ? 'sidebar-active-cutout bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                        : 'rounded-l-full text-slate-400 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User & Clean White Logout Button */}
        <div className="p-4">
          {!collapsed && user && (
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">
              <img
                src={user.avatarUrl || `https://api.dicebear.com/9.x/avataaars/svg?seed=${user.fullName}`}
                alt={user.fullName}
                className="h-9 w-9 rounded-full bg-slate-800 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
                <p className="truncate text-[11px] text-emerald-400">{user.role}</p>
              </div>
            </div>
          )}
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Canvas with rounded left edge matching reference UI */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-l-[28px] bg-white dark:bg-slate-900">
        {/* Top Header Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={globalSearch || ''}
              onChange={(e) => setGlobalSearch?.(e.target.value)}
              placeholder="Search requests, tickets, or policies..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2.5">
            {onNewRequest && (
              <button
                onClick={onNewRequest}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Submit Request
              </button>
            )}

            <button
              onClick={() => navigate('/assistant')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Policy AI
            </button>

            <button
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Toggle light/dark mode"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => setShowNotif((s) => !s)}
                className="relative rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotif && (
                <div className="absolute right-0 z-40 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-800">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Notifications
                    </span>
                    <span className="text-[11px] text-emerald-600">{unreadCount} unread</span>
                  </div>
                  <div className="max-h-64 space-y-1.5 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-400">No notifications</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => markRead(n.id)}
                          className={`w-full rounded-xl p-2.5 text-left transition ${
                            n.isRead
                              ? 'bg-slate-50/60 dark:bg-slate-900/40'
                              : 'bg-emerald-50/70 dark:bg-emerald-950/30'
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
