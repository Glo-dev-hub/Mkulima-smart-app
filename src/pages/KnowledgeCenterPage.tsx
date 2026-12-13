import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bookmark as BookmarkIcon,
  BookOpen,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  listPublishedArticles,
  listUserBookmarks,
  toggleBookmark,
} from '../services/firestoreService';
import { Article, Bookmark, KNOWLEDGE_SECTIONS } from '../types';
import { KENYAN_AGRI_REFERENCE_GUIDES, ReferenceAgriGuide } from '../data/kenyanAgriGuides';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatFriendlyError } from '../firebase/errors';
import { SafeImage } from '../components/SafeImage';
import { sanitizeImageUrl } from '../utils/formatters';
import { getFallbackImageForCategory } from '../utils/assets';

const OFFLINE_GUIDES_CACHE_KEY = 'mkulima_smart_cached_articles_v1';
const LOCAL_REF_BOOKMARKS_KEY = 'mkulima_smart_local_bookmarks_v1';

type KnowledgeGuide = Article | ReferenceAgriGuide;

function isReferenceGuide(guide: KnowledgeGuide): guide is ReferenceAgriGuide {
  return 'isReferenceGuide' in guide && guide.isReferenceGuide === true;
}

export const KnowledgeCenterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialSection = searchParams.get('section') || 'all';
  const initialArticleId = searchParams.get('article') || '';

  const { firebaseUser, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [publishedArticles, setPublishedArticles] = useState<Article[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [localSavedIds, setLocalSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(LOCAL_REF_BOOKMARKS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as string[]) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [sectionFilter, setSectionFilter] = useState(initialSection);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'published' | 'reference'>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [activeArticle, setActiveArticle] = useState<KnowledgeGuide | null>(null);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const realArticles = await listPublishedArticles();
      setPublishedArticles(realArticles);
      try {
        localStorage.setItem(
          OFFLINE_GUIDES_CACHE_KEY,
          JSON.stringify(realArticles.slice(0, 30))
        );
      } catch {
        // Ignore storage quota errors
      }
      if (initialArticleId) {
        const combined: KnowledgeGuide[] = [...realArticles, ...KENYAN_AGRI_REFERENCE_GUIDES];
        const target = combined.find((a) => a.id === initialArticleId);
        if (target) setActiveArticle(target);
      }
    } catch {
      setLoadError('Could not refresh live guides from server. Showing offline & reference guides.');
      try {
        const cached = localStorage.getItem(OFFLINE_GUIDES_CACHE_KEY);
        const parsed = cached ? (JSON.parse(cached) as Article[]) : [];
        setPublishedArticles(Array.isArray(parsed) ? parsed : []);
        if (initialArticleId) {
          const combined: KnowledgeGuide[] = [
            ...(Array.isArray(parsed) ? parsed : []),
            ...KENYAN_AGRI_REFERENCE_GUIDES,
          ];
          const target = combined.find((a) => a.id === initialArticleId);
          if (target) setActiveArticle(target);
        }
      } catch {
        setPublishedArticles([]);
      }
    } finally {
      setLoading(false);
    }
  }, [initialArticleId]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  useEffect(() => {
    if (!firebaseUser) {
      setBookmarks([]);
      return;
    }
    listUserBookmarks(firebaseUser.uid)
      .then(setBookmarks)
      .catch(() => {});
  }, [firebaseUser]);

  const allGuides = useMemo<KnowledgeGuide[]>(() => {
    const publishedIds = new Set(publishedArticles.map((a) => a.id));
    const uniqueReference = KENYAN_AGRI_REFERENCE_GUIDES.filter((r) => !publishedIds.has(r.id));
    return [...publishedArticles, ...uniqueReference];
  }, [publishedArticles]);

  const bookmarkedIds = useMemo(() => {
    const ids = new Set<string>(bookmarks.map((b) => b.articleId));
    for (const refId of localSavedIds) {
      ids.add(refId);
    }
    return ids;
  }, [bookmarks, localSavedIds]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allGuides.filter((a) => {
      if (sectionFilter !== 'all' && a.section !== sectionFilter) return false;
      if (sourceFilter === 'published' && isReferenceGuide(a)) return false;
      if (sourceFilter === 'reference' && !isReferenceGuide(a)) return false;
      if (savedOnly && (!a.id || !bookmarkedIds.has(a.id))) return false;
      if (
        q &&
        !a.title.toLowerCase().includes(q) &&
        !a.topic.toLowerCase().includes(q) &&
        !a.summary.toLowerCase().includes(q) &&
        !a.content.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allGuides, sectionFilter, sourceFilter, savedOnly, searchTerm, bookmarkedIds]);

  const relatedArticles = useMemo(() => {
    if (!activeArticle) return [];
    return allGuides
      .filter((a) => a.id !== activeArticle.id && a.section === activeArticle.section)
      .slice(0, 3);
  }, [allGuides, activeArticle]);

  const handleToggleBookmark = async (article: KnowledgeGuide) => {
    if (!article.id) return;

    if (isReferenceGuide(article) || article.id.startsWith('ref-')) {
      const next = localSavedIds.includes(article.id)
        ? localSavedIds.filter((id) => id !== article.id)
        : [...localSavedIds, article.id];
      setLocalSavedIds(next);
      try {
        localStorage.setItem(LOCAL_REF_BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      showToast(
        'success',
        next.includes(article.id) ? 'Saved on this device' : 'Removed from saved guides'
      );
      return;
    }

    if (!firebaseUser) {
      showToast('info', 'Sign in to save published guides across devices');
      return;
    }

    try {
      const existing = bookmarks.find((b) => b.articleId === article.id);
      const saved = await toggleBookmark(firebaseUser.uid, article, existing);
      const updated = await listUserBookmarks(firebaseUser.uid);
      setBookmarks(updated);
      showToast('success', saved ? 'Saved to bookmarks' : 'Removed from bookmarks');
    } catch (err) {
      showToast('error', 'Bookmark failed', formatFriendlyError(err));
    }
  };

  const resetFilters = () => {
    setSearchTerm('');
    setSectionFilter('all');
    setSourceFilter('all');
    setSavedOnly(false);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#dce4de]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
            Agricultural Knowledge Centre
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#17201b]">
            Practical Agronomy, Livestock, Pest &amp; Soil Guides
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Written for Kenyan farmers, agriculture students, and extension seekers. Browse verified
            reference manuals and platform guides cached locally for field access.
          </p>
        </div>

        {isAdmin && (
          <Link
            to="/dashboard/admin"
            className="inline-flex items-center rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C] whitespace-nowrap"
          >
            Publish Guide in Admin Panel
          </Link>
        )}
      </div>

      {loadError && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadArticles()}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0E3A26] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Controls */}
      <div className="mt-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search crops, seasonal calendar, fall armyworm, dairy, mastitis, soil pH..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by guide source"
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(e.target.value as 'all' | 'published' | 'reference')
            }
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
          >
            <option value="all">All Guides ({allGuides.length})</option>
            <option value="published">Platform Published ({publishedArticles.length})</option>
            <option value="reference">
              Agronomy Library ({KENYAN_AGRI_REFERENCE_GUIDES.length})
            </option>
          </select>

          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            className={`inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
              savedOnly
                ? 'border-[#0E3A26] bg-[#0E3A26] text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <BookmarkIcon className="w-4 h-4" />
            Saved ({bookmarkedIds.size})
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSectionFilter('all')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              sectionFilter === 'all'
                ? 'bg-[#0E3A26] text-white'
                : 'bg-white border border-[#dce4de] text-slate-700 hover:bg-slate-50'
            }`}
          >
            All Topics
          </button>
          {KNOWLEDGE_SECTIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setSectionFilter(sec)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                sectionFilter === sec
                  ? 'bg-[#0E3A26] text-white'
                  : 'bg-white border border-[#dce4de] text-slate-700 hover:bg-slate-50'
              }`}
            >
              {sec}
            </button>
          ))}
        </div>
      </div>

      {/* Article Cards */}
      {loading ? (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-60 rounded-xl bg-white border border-[#dce4de] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 rounded-xl bg-white border border-[#dce4de] p-10 text-center">
          <BookOpen className="w-9 h-9 text-slate-400 mx-auto mb-2" />
          <h3 className="text-base font-bold text-[#17201b]">No matching agricultural guides</h3>
          <p className="mt-1 text-sm text-slate-600">
            {sourceFilter === 'published' && publishedArticles.length === 0
              ? 'No custom articles have been added yet. Switch to All Guides or Agronomy Library to browse all manuals.'
              : 'Adjust your search keywords, topic tab, or source filter.'}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#0E3A26] px-4 py-2 text-xs font-semibold text-[#0E3A26] hover:bg-[#e9f2ec]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Show All Guides
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((article) => {
            const isBookmarked = Boolean(article.id && bookmarkedIds.has(article.id));
            const fallbackCover = getFallbackImageForCategory(article.section, article.title);
            const coverUrl = sanitizeImageUrl(article.imageUrl, fallbackCover);
            const refFlag = isReferenceGuide(article);
            return (
              <article
                key={article.id}
                className="rounded-xl bg-white border border-[#dce4de] overflow-hidden flex flex-col justify-between hover:border-[#1A6B3C] transition-colors"
              >
                <div>
                  <div className="aspect-[16/9] bg-slate-100 overflow-hidden border-b border-[#dce4de]">
                    <SafeImage
                      src={coverUrl}
                      fallbackSrc={fallbackCover}
                      alt={article.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">
                        {article.section} · {article.topic}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleToggleBookmark(article)}
                        aria-label={isBookmarked ? 'Remove bookmark' : 'Save bookmark'}
                        className={`p-1 rounded ${
                          isBookmarked ? 'text-[#1A6B3C]' : 'text-slate-400 hover:text-[#1A6B3C]'
                        }`}
                      >
                        <BookmarkIcon
                          className="w-4 h-4"
                          fill={isBookmarked ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>

                    <div className="mt-1.5 text-[11px] font-medium text-[#1A6B3C]">
                      {refFlag ? `${article.audienceLabel} · ${article.publishedDate}` : 'Agronomy Guide'}
                    </div>

                    <h2 className="mt-1 text-lg font-bold text-[#17201b] leading-snug">
                      {article.title}
                    </h2>
                    <p className="mt-2 text-sm text-slate-600 line-clamp-3 leading-relaxed">
                      {article.summary}
                    </p>
                  </div>
                </div>

                <div className="m-5 mb-5 mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 text-slate-500 font-mono-tabular">
                    <Clock className="w-3.5 h-3.5" />
                    {article.readTimeMinutes} min read
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveArticle(article)}
                    className="font-semibold text-[#0E3A26] hover:text-[#1A6B3C]"
                  >
                    Read Full Guide →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Mobile-Friendly Reader Modal */}
      {activeArticle && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6"
        >
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-white border border-[#dce4de] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-[#f7f9f7]">
              <div className="text-xs font-medium text-[#1A6B3C]">
                {activeArticle.section} · {activeArticle.topic}
                {isReferenceGuide(activeArticle) && ` · ${activeArticle.audienceLabel}`}
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                aria-label="Close guide"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#17201b]">
                  {activeArticle.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  By {activeArticle.authorName} · {activeArticle.readTimeMinutes} min read
                </p>
              </div>

              <div className="aspect-[16/9] max-h-72 rounded-xl overflow-hidden border border-[#dce4de] bg-slate-100">
                <SafeImage
                  src={sanitizeImageUrl(
                    activeArticle.imageUrl,
                    getFallbackImageForCategory(activeArticle.section, activeArticle.title)
                  )}
                  fallbackSrc={getFallbackImageForCategory(activeArticle.section, activeArticle.title)}
                  alt={activeArticle.title}
                  className="w-full h-full object-cover"
                />
              </div>

              <p className="text-sm font-medium text-slate-700 bg-[#f7f9f7] rounded-lg p-4 border border-[#dce4de]">
                {activeArticle.summary}
              </p>

              {isReferenceGuide(activeArticle) && activeArticle.keyTakeaways.length > 0 && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                  <h3 className="text-sm font-bold text-emerald-950 mb-2">Key Field Takeaways</h3>
                  <ul className="space-y-1.5">
                    {activeArticle.keyTakeaways.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2 text-sm text-emerald-950 leading-relaxed"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#1A6B3C] shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {activeArticle.content}
              </div>

              {activeArticle.symptoms && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <h3 className="text-sm font-bold text-amber-950">Identification &amp; Symptoms</h3>
                  <p className="mt-1 text-sm text-amber-900 leading-relaxed">
                    {activeArticle.symptoms}
                  </p>
                </div>
              )}

              {activeArticle.prevention && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <h3 className="text-sm font-bold text-emerald-950">Prevention</h3>
                  <p className="mt-1 text-sm text-emerald-900 leading-relaxed">
                    {activeArticle.prevention}
                  </p>
                </div>
              )}

              {activeArticle.control && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-sm font-bold text-slate-900">Control &amp; Management</h3>
                  <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                    {activeArticle.control}
                  </p>
                </div>
              )}

              {relatedArticles.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <h3 className="text-sm font-bold text-[#17201b] mb-2">Related Guides</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {relatedArticles.map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setActiveArticle(rel)}
                        className="text-left rounded-lg border border-[#dce4de] p-3 hover:border-[#1A6B3C]"
                      >
                        <div className="text-xs text-slate-500">{rel.topic}</div>
                        <div className="text-sm font-semibold text-[#17201b] mt-0.5">{rel.title}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
