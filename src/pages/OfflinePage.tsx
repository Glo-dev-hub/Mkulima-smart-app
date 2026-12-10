import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, WifiOff } from 'lucide-react';
import { Article } from '../types';

const OFFLINE_GUIDES_CACHE_KEY = 'mkulima_smart_cached_articles_v1';

export const OfflinePage: React.FC = () => {
  const cachedGuides = useMemo<Article[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_GUIDES_CACHE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Article[]) : [];
    } catch {
      return [];
    }
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="rounded-xl bg-white border border-[#dce4de] p-6 sm:p-8">
        <div className="flex items-center gap-3 text-amber-700 mb-3">
          <WifiOff className="w-6 h-6" />
          <span className="text-xs font-semibold uppercase tracking-wider">Offline Mode</span>
        </div>
        <h1 className="font-display text-3xl font-bold text-[#17201b]">
          You Are Currently Offline
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Cached agricultural guides remain readable offline. Publishing produce listings, sending
          buyer enquiries, or submitting consultations requires an active internet connection and
          automatically resumes once connectivity returns.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/knowledge"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-sm font-semibold text-white"
          >
            <BookOpen className="w-4 h-4" />
            Open Cached Knowledge Centre
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
          >
            Retry Connection
          </button>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-200">
          <h2 className="text-base font-bold text-[#17201b] mb-3">
            Cached Offline Reference Guides
          </h2>
          {cachedGuides.length === 0 ? (
            <p className="text-sm text-slate-600">
              No published Knowledge Centre guides have been cached on this device yet. Open the
              Knowledge Centre while online to store published guides locally for field access.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {cachedGuides.slice(0, 4).map((guide, index) => (
                <div
                  key={guide.id || index}
                  className="rounded-lg border border-[#dce4de] p-4 bg-[#f7f9f7]"
                >
                  <div className="text-xs text-[#1A6B3C] font-medium">{guide.section}</div>
                  <h3 className="text-sm font-bold text-[#17201b] mt-1">{guide.title}</h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-3">{guide.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
