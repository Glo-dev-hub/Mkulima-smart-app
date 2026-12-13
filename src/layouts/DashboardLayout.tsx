import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Sprout, X, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SafeImage } from '../components/SafeImage';
import { sanitizeImageUrl } from '../utils/formatters';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  navItems: SidebarNavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title,
  subtitle,
  navItems,
  activeTab,
  onSelectTab,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { userAccount, firebaseUser, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex bg-[#f7f9f7] text-[#17201b]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0E3A26] text-white border-r border-emerald-950">
        <div className="flex items-center gap-2.5 px-5 h-16 border-b border-emerald-900">
          <Link to="/" className="flex items-center gap-2.5 text-white no-underline">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-[#84CC16]">
              <Sprout className="w-5 h-5" />
            </span>
            <span className="font-display text-lg tracking-wide uppercase">Mkulima Smart</span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#1A6B3C] text-white'
                    : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="font-mono-tabular text-xs font-semibold text-[#84CC16]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-emerald-900 p-4 space-y-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {sanitizeImageUrl(userAccount?.photoUrl || firebaseUser?.photoURL || undefined, '') && (
              <div className="h-8 w-8 rounded-full overflow-hidden border border-emerald-700 shrink-0 bg-emerald-950">
                <SafeImage
                  src={sanitizeImageUrl(userAccount?.photoUrl || firebaseUser?.photoURL || undefined, '')}
                  alt={userAccount?.fullName || 'Account avatar'}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="text-xs text-emerald-200/80 truncate">
              {userAccount?.fullName || firebaseUser?.displayName || firebaseUser?.email}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/marketplace"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Public Site
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              className="inline-flex items-center justify-center rounded-lg bg-white/10 p-2 text-emerald-100 hover:bg-red-900/60 hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] flex flex-col bg-[#0E3A26] text-white h-full">
            <div className="flex items-center justify-between px-4 h-16 border-b border-emerald-900">
              <span className="font-display text-lg uppercase">Mkulima Smart</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="p-2 text-emerald-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                      active ? 'bg-[#1A6B3C] text-white' : 'text-emerald-100/85 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="font-mono-tabular text-xs font-semibold text-[#84CC16]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-emerald-900 flex flex-col gap-2">
              <Link
                to="/"
                className="w-full text-center rounded-lg bg-white/10 py-2 text-xs font-semibold text-white"
              >
                Back to Public Site
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full rounded-lg border border-emerald-700 py-2 text-xs font-semibold text-emerald-100"
              >
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 bg-white border-b border-[#dce4de] px-4 sm:px-6 h-16">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open dashboard menu"
              className="lg:hidden inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 min-h-[40px] min-w-[40px]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-[#17201b] truncate leading-tight">
                {title}
              </h1>
              {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="header" />
            <Link
              to="/marketplace"
              className="hidden sm:inline-flex items-center rounded-lg border border-[#dce4de] px-3 py-1.5 text-xs font-semibold text-[#0E3A26] hover:bg-[#e9f2ec] whitespace-nowrap"
            >
              Marketplace
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
