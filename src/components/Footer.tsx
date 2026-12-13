import React from 'react';
import { Link } from 'react-router-dom';
import { Sprout } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#0E3A26] text-emerald-50 border-t border-emerald-900">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-[#84CC16]">
                <Sprout className="w-5 h-5" />
              </span>
              <span className="font-display text-xl tracking-wide uppercase text-white">
                Mkulima Smart
              </span>
            </div>
            <p className="mt-3 text-sm text-emerald-100/80 max-w-md leading-relaxed">
              Connecting Kenyan small-scale farmers, agricultural produce buyers, students, and
              information seekers with direct market discovery, county price intelligence,
              structured agronomy guides, and verified agricultural experts.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Platform</h3>
            <ul className="space-y-2 text-sm text-emerald-100/80">
              <li>
                <Link to="/marketplace" className="hover:text-[#84CC16] transition-colors">
                  Produce Marketplace
                </Link>
              </li>
              <li>
                <Link to="/market-prices" className="hover:text-[#84CC16] transition-colors">
                  Market Price Intelligence
                </Link>
              </li>
              <li>
                <Link to="/knowledge" className="hover:text-[#84CC16] transition-colors">
                  Knowledge &amp; Study Library
                </Link>
              </li>
              <li>
                <Link to="/consultations" className="hover:text-[#84CC16] transition-colors">
                  Expert Consultations
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Accounts &amp; Support</h3>
            <ul className="space-y-2 text-sm text-emerald-100/80">
              <li>
                <Link to="/auth?mode=register" className="hover:text-[#84CC16] transition-colors">
                  Register Account
                </Link>
              </li>
              <li>
                <Link to="/auth?mode=login" className="hover:text-[#84CC16] transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/#about" className="hover:text-[#84CC16] transition-colors">
                  About Mkulima Smart
                </Link>
              </li>
              <li>
                <Link to="/offline" className="hover:text-[#84CC16] transition-colors">
                  Offline Resources Guide
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-emerald-800/70 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-emerald-200/70">
          <p>© {new Date().getFullYear()} Mkulima Smart. Built for Kenyan Agriculture.</p>
          <p>Direct farmer-to-buyer discovery &amp; verified agricultural education.</p>
        </div>
      </div>
    </footer>
  );
};
