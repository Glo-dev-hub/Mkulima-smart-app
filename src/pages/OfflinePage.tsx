import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, WifiOff, X } from 'lucide-react';
import { Article } from '../types';
import { KENYAN_AGRI_REFERENCE_GUIDES } from '../data/kenyanAgriGuides';

const OFFLINE_GUIDES_CACHE_KEY = 'mkulima_smart_cached_articles_v1';

export const OfflinePage: React.FC = () => {
  const [selectedGuide, setSelectedGuide] = useState<Article | null>(null);

  const offlineGuides = useMemo<Article[]>(() => {
    let cached: Article[] = [];
    try {
      const raw = localStorage.getItem(OFFLINE_GUIDES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) cached = parsed as Article[];
      }
    } catch {
      cached = [];
    }

    const seen = new Set(cached.map((g) => g.id));
    return [...cached, ...KENYAN_AGRI_REFERENCE_GUIDES.filter((g) => !seen.has(g.id))];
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
          Cached agricultural guides and built-in Kenyan agronomy manuals remain readable offline.
          Publishing produce listings, sending buyer enquiries, or submitting consultations requires
          an active internet connection.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/knowledge"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1A6B3C]"
          >
            <BookOpen className="w-4 h-4" />
            Open Knowledge Centre
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Retry Connection
          </button>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-200">
          <h2 className="text-base font-bold text-[#17201b] mb-3">
            Available Offline Reference Guides ({offlineGuides.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {offlineGuides.slice(0, 8).map((guide, index) => (
              <button
                key={guide.id || index}
                type="button"
                onClick={() => setSelectedGuide(guide)}
                className="text-left rounded-lg border border-[#dce4de] p-4 bg-[#f7f9f7] hover:border-[#1A6B3C] transition-colors"
              >
                <div className="text-xs text-[#1A6B3C] font-medium">
                  {guide.section} · {guide.topic}
                </div>
                <h3 className="text-sm font-bold text-[#17201b] mt-1">{guide.title}</h3>
                <p className="text-xs text-slate-600 mt-1 line-clamp-3">{guide.summary}</p>
                <span className="mt-2 inline-block text-xs font-semibold text-[#0E3A26]">
                  Read Offline →
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {selectedGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl bg-white border border-[#dce4de] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#f7f9f7]">
              <span className="text-xs font-semibold text-[#1A6B3C]">
                {selectedGuide.section} · {selectedGuide.topic}
              </span>
              <button
                type="button"
                onClick={() => setSelectedGuide(null)}
                aria-label="Close offline guide"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#17201b]">
                {selectedGuide.title}
              </h2>
              <p className="text-sm font-medium text-slate-700 bg-[#f7f9f7] p-3.5 rounded-lg border border-[#dce4de]">
                {selectedGuide.summary}
              </p>
              <div className="text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                {selectedGuide.content}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
