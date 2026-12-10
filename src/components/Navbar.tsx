import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Sprout, X, LayoutDashboard, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

export const Navbar: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { firebaseUser, userAccount, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const dashboardPath = isAdmin
    ? '/dashboard/admin'
    : userAccount?.role === 'buyer'
    ? '/dashboard/buyer'
    : userAccount?.role === 'expert'
    ? '/dashboard/expert'
    : '/dashboard/farmer';

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 py-1 ${
      isActive
        ? 'text-[#0E3A26] border-[#1A6B3C]'
        : 'text-slate-600 border-transparent hover:text-[#0E3A26] hover:border-[#84CC16]'
    }`;

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#dce4de]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8 h-16">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight text-[#0E3A26] whitespace-nowrap shrink-0 no-underline"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E3A26] text-[#84CC16]">
            <Sprout className="w-5 h-5" />
          </span>
          <span className="font-display text-xl tracking-wide uppercase">Mkulima Smart</span>
        </Link>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <a
            href="/#about"
            className="text-sm font-medium text-slate-600 hover:text-[#0E3A26] whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 border-transparent hover:border-[#84CC16]"
          >
            About
          </a>
          <NavLink to="/marketplace" className={navLinkClass}>
            Marketplace
          </NavLink>
          <NavLink to="/market-prices" className={navLinkClass}>
            Market Prices
          </NavLink>
          <NavLink to="/knowledge" className={navLinkClass}>
            Agricultural Resources
          </NavLink>
          <NavLink to="/consultations" className={navLinkClass}>
            Expert Advice
          </NavLink>
        </nav>

        {/* Zone 3: Auth & Primary Action */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <PWAInstallButton variant="header" />
          {firebaseUser ? (
            <div className="flex items-center gap-2">
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C] transition-colors whitespace-nowrap shrink-0"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Dashboard
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Sign out"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/auth?mode=login"
                className="text-sm font-semibold text-[#0E3A26] hover:text-[#1A6B3C] whitespace-nowrap shrink-0 px-2 py-1.5"
              >
                Login
              </Link>
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C] transition-colors whitespace-nowrap shrink-0"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <div className="flex lg:hidden items-center gap-2">
          <PWAInstallButton variant="header" />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 min-h-[44px] min-w-[44px]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#dce4de] bg-white px-4 py-4 space-y-1">
          {[
            { to: '/', label: 'Home' },
            { to: '/marketplace', label: 'Marketplace' },
            { to: '/market-prices', label: 'Market Prices' },
            { to: '/knowledge', label: 'Agricultural Resources' },
            { to: '/consultations', label: 'Expert Advice' },
          ].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2.5 text-sm font-medium ${
                  isActive ? 'bg-[#e9f2ec] text-[#0E3A26]' : 'text-slate-700 hover:bg-slate-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <a
            href="/#about"
            onClick={() => setMobileOpen(false)}
            className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            About
          </a>

          <div className="pt-3 mt-3 border-t border-slate-100 flex flex-col gap-2">
            {firebaseUser ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center rounded-lg bg-[#0E3A26] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Open Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/auth?mode=login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center rounded-lg border border-[#0E3A26] px-4 py-2.5 text-sm font-semibold text-[#0E3A26]"
                >
                  Login
                </Link>
                <Link
                  to="/auth?mode=register"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center rounded-lg bg-[#0E3A26] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
