import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  FolderKanban,
  CheckSquare,
  UserPlus,
  Calendar,
  BarChart3,
  Bell,
  Settings,
  Search,
  Plus,
  Sun,
  Moon,
  LogOut,
  ChevronRight,
  Building2,
  PanelLeftClose,
  PanelLeft,
  CheckCheck,
  Sparkles,
  Menu,
  X,
} from 'lucide-react';
import { api } from '../services/api.js';
import { connectRealtimeSocket, disconnectRealtimeSocket } from '../services/socket.js';
import {
  addToast,
  clearSession,
  QuickCreateType,
  setCommandPaletteOpen,
  setQuickCreateModal,
  setSidebarCollapsed,
  setUnreadNotificationsCount,
  toggleTheme,
  useAppDispatch,
  useAppSelector,
} from '../store/index.js';
import { Avatar, StatusBadge } from '../components/Badge.js';
import { CommandPalette } from '../components/CommandPalette.js';
import { QuickCreateModal } from '../components/QuickCreateModal.js';

const SIDEBAR_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'CRM', path: '/crm', icon: Users },
  { label: 'Sales Pipeline', path: '/pipeline', icon: Briefcase },
  { label: 'Projects', path: '/projects', icon: FolderKanban },
  { label: 'My Tasks', path: '/tasks', icon: CheckSquare },
  { label: 'Team', path: '/team', icon: UserPlus },
  { label: 'Calendar', path: '/calendar', icon: Calendar },
  { label: 'Reports', path: '/reports', icon: BarChart3 },
  { label: 'Notifications', path: '/notifications', icon: Bell, badge: true },
  { label: 'Settings', path: '/settings', icon: Settings },
];

export function AppLayout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const { user, organization, membership, accessToken } = useAppSelector((s) => s.auth);
  const { theme, sidebarCollapsed, unreadNotificationsCount } = useAppSelector((s) => s.ui);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Close mobile drawer and popovers on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setCreateMenuOpen(false);
    setNotifMenuOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    if (accessToken) {
      connectRealtimeSocket(accessToken, queryClient);
    }
    return () => {
      disconnectRealtimeSocket();
    };
  }, [accessToken, queryClient]);

  const { data: notifData } = useQuery({
    queryKey: ['notifications', 'header'],
    queryFn: async () => {
      const res = await api.get('/notifications', { params: { limit: 8 } });
      return res.data.data;
    },
    enabled: Boolean(accessToken),
  });

  useEffect(() => {
    if (typeof notifData?.unreadCount === 'number') {
      dispatch(setUnreadNotificationsCount(notifData.unreadCount));
    }
  }, [dispatch, notifData?.unreadCount]);

  const markAllReadMutation = useMutation({
    mutationFn: () => api.post('/notifications/read-all'),
    onSuccess: () => {
      dispatch(setUnreadNotificationsCount(0));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error on logout
    } finally {
      disconnectRealtimeSocket();
      dispatch(clearSession());
      queryClient.clear();
      navigate('/login');
    }
  };

  const pathSegments = location.pathname.split('/').filter(Boolean);
  const currentBreadcrumb = pathSegments[0]
    ? pathSegments[0].charAt(0).toUpperCase() + pathSegments[0].slice(1)
    : 'Dashboard';

  const openQuickCreate = (type: QuickCreateType) => {
    setCreateMenuOpen(false);
    dispatch(setQuickCreateModal(type));
  };

  const renderNavLinks = (isCollapsed: boolean, onItemClick?: () => void) => (
    <nav aria-label="Main Navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onItemClick}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/25'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`
            }
          >
            <div className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </div>
            {!isCollapsed && item.badge && unreadNotificationsCount > 0 && (
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-500 text-white">
                {unreadNotificationsCount}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="h-screen w-full overflow-hidden flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Slide-Over Sidebar Backdrop & Drawer (< lg) */}
      {mobileMenuOpen && (
        <>
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden"
          />
          <aside
            aria-label="Mobile Navigation Drawer"
            className="fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 ease-in-out lg:hidden translate-x-0"
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 min-w-0"
              >
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-sm shadow-indigo-500/30 shrink-0">
                  W
                </div>
                <div className="truncate">
                  <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white block leading-none">
                    WorkSphere
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate block mt-1">
                    {organization?.name || 'Business OS'}
                  </span>
                </div>
              </Link>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile navigation"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {renderNavLinks(false, () => setMobileMenuOpen(false))}

            <div className="p-3 m-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {organization?.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {membership?.role.replace('_', ' ')} • {organization?.plan || 'ENTERPRISE'}
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}

      {/* Desktop Full-Height Locked Left Sidebar (lg+) */}
      <aside
        className={`hidden lg:flex ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        } shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col transition-all duration-200 h-full z-30`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <Link to="/dashboard" className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-sm shadow-indigo-500/30 shrink-0">
              W
            </div>
            {!sidebarCollapsed && (
              <div className="truncate">
                <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white block leading-none">
                  WorkSphere
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate block mt-1">
                  {organization?.name || 'Business OS'}
                </span>
              </div>
            )}
          </Link>
          <button
            onClick={() => dispatch(setSidebarCollapsed(!sidebarCollapsed))}
            aria-label="Toggle sidebar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {sidebarCollapsed ? (
              <PanelLeft className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {renderNavLinks(sidebarCollapsed)}

        {!sidebarCollapsed && (
          <div className="p-3 m-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {organization?.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {membership?.role.replace('_', ' ')} • {organization?.plan || 'ENTERPRISE'}
                </p>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Navigation Bar */}
        <header className="h-16 shrink-0 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2 z-20">
          {/* Left: Hamburger button (mobile) + Breadcrumbs */}
          <div className="flex items-center gap-2 text-sm min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <span className="text-slate-400 dark:text-slate-500 font-medium hidden sm:inline truncate">
              {organization?.name || 'WorkSphere'}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-400 hidden sm:inline shrink-0" />
            <span className="font-semibold text-slate-900 dark:text-white truncate">
              {currentBreadcrumb}
            </span>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Global Search Trigger */}
            <button
              onClick={() => dispatch(setCommandPaletteOpen(true))}
              aria-label="Search workspace"
              className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs border border-slate-200/80 dark:border-slate-700 transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Search workspace...</span>
              <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700">
                Ctrl K
              </kbd>
            </button>

            {/* Quick Create Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setCreateMenuOpen(!createMenuOpen);
                  setNotifMenuOpen(false);
                  setProfileMenuOpen(false);
                }}
                aria-label="Quick create record"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm shadow-indigo-500/20 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Create</span>
              </button>

              {createMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1.5 z-40">
                  {[
                    { type: 'LEAD' as const, label: 'New Sales Lead' },
                    { type: 'DEAL' as const, label: 'New Pipeline Deal' },
                    { type: 'PROJECT' as const, label: 'New Project' },
                    { type: 'TASK' as const, label: 'New Task' },
                    { type: 'INVITE' as const, label: 'Invite Employee' },
                  ].map((item) => (
                    <button
                      key={item.type}
                      onClick={() => openQuickCreate(item.type)}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:text-indigo-600"
                    >
                      + {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Theme Switch */}
            <button
              onClick={() => dispatch(toggleTheme())}
              aria-label="Toggle color theme"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Center Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifMenuOpen(!notifMenuOpen);
                  setCreateMenuOpen(false);
                  setProfileMenuOpen(false);
                }}
                aria-label="Open notifications"
                className="relative p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
                )}
              </button>

              {notifMenuOpen && (
                <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-16 sm:top-auto sm:mt-2 w-auto sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-40">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Notifications ({unreadNotificationsCount} unread)
                    </span>
                    {unreadNotificationsCount > 0 && (
                      <button
                        onClick={() => markAllReadMutation.mutate()}
                        className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {(notifData?.items || []).length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500">
                        You're all caught up!
                      </div>
                    ) : (
                      (notifData?.items || []).map(
                        (n: {
                          _id: string;
                          title: string;
                          message: string;
                          link: string;
                          isRead: boolean;
                          createdAt: string;
                        }) => (
                          <button
                            key={n._id}
                            onClick={() => {
                              setNotifMenuOpen(false);
                              if (!n.isRead) {
                                api.patch(`/notifications/${n._id}/read`).then(() => {
                                  queryClient.invalidateQueries({ queryKey: ['notifications'] });
                                });
                              }
                              navigate(n.link || '/notifications');
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                              !n.isRead ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {n.title}
                              </p>
                              {!n.isRead && (
                                <span className="w-2 h-2 rounded-full bg-indigo-600 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                          </button>
                        )
                      )
                    )}
                  </div>
                  <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 text-center">
                    <Link
                      to="/notifications"
                      onClick={() => setNotifMenuOpen(false)}
                      className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      View Notification Center
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileMenuOpen(!profileMenuOpen);
                  setCreateMenuOpen(false);
                  setNotifMenuOpen(false);
                }}
                aria-label="User profile menu"
                className="flex items-center gap-2 pl-1.5 pr-1.5 sm:pr-2.5 py-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Avatar name={user?.fullName || 'User'} size="sm" />
                <div className="hidden lg:block text-left">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
                    {user?.fullName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                    {membership?.jobTitle || membership?.role}
                  </p>
                </div>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl py-2 z-40">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {user?.fullName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                    <div className="mt-2">
                      <StatusBadge value={membership?.role || 'EMPLOYEE'} />
                    </div>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/settings"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Settings className="w-3.5 h-3.5" /> Workspace & Account Settings
                    </Link>
                    <button
                      onClick={async () => {
                        setProfileMenuOpen(false);
                        await api.post('/demo-reset');
                        queryClient.invalidateQueries();
                        dispatch(
                          addToast({
                            type: 'success',
                            title: 'Demo Data Reset',
                            message: 'NovaTech Solutions demo records restored.',
                          })
                        );
                      }}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-indigo-600 dark:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Reset Demo Environment
                    </button>
                  </div>
                  <div className="border-t border-slate-100 dark:border-slate-800 pt-1">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main View Outlet */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6">
          <div className="max-w-[1600px] w-full mx-auto min-w-0">
            <Outlet />
          </div>
        </main>
      </div>

      <CommandPalette />
      <QuickCreateModal />
    </div>
  );
}
