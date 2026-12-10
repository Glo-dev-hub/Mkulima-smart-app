import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark as BookmarkIcon, BookOpen, Clock, Search, X } from 'lucide-react';
import {
  listPublishedArticles,
  listUserBookmarks,
  toggleBookmark,
} from '../services/firestoreService';
import { Article, Bookmark, KNOWLEDGE_SECTIONS } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatFriendlyError } from '../firebase/errors';

const OFFLINE_GUIDES_CACHE_KEY = 'mkulima_smart_cached_articles_v1';

export const KnowledgeCenterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialSection = searchParams.get('section') || 'all';
  const initialArticleId = searchParams.get('article') || '';

  const { firebaseUser, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [articles, setArticles] = useState<Article[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [sectionFilter, setSectionFilter] = useState(initialSection);
  const [savedOnly, setSavedOnly] = useState(false);
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    listPublishedArticles()
      .then((realArticles) => {
        if (!mounted) return;
        setArticles(realArticles);
        try {
          localStorage.setItem(
            OFFLINE_GUIDES_CACHE_KEY,
            JSON.stringify(realArticles.slice(0, 30))
          );
        } catch {
          // Ignore storage quota errors
        }
        if (initialArticleId) {
          const target = realArticles.find((a) => a.id === initialArticleId);
          if (target) setActiveArticle(target);
        }
      })
      .catch(() => {
        if (!mounted) return;
        try {
          const cached = localStorage.getItem(OFFLINE_GUIDES_CACHE_KEY);
          if (cached) {
            const parsed = JSON.parse(cached) as Article[];
            setArticles(parsed);
            if (initialArticleId) {
              const target = parsed.find((a) => a.id === initialArticleId);
              if (target) setActiveArticle(target);
            }
          } else {
            setArticles([]);
          }
        } catch {
          setArticles([]);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [initialArticleId]);

  useEffect(() => {
    if (!firebaseUser) {
      setBookmarks([]);
      return;
    }
    listUserBookmarks(firebaseUser.uid)
      .then(setBookmarks)
      .catch(() => {});
  }, [firebaseUser]);

  const bookmarkedIds = useMemo(
    () => new Set(bookmarks.map((b) => b.articleId)),
    [bookmarks]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return articles.filter((a) => {
      if (sectionFilter !== 'all' && a.section !== sectionFilter) return false;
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
  }, [articles, sectionFilter, savedOnly, searchTerm, bookmarkedIds]);

  const relatedArticles = useMemo(() => {
    if (!activeArticle) return [];
    return articles
      .filter((a) => a.id !== activeArticle.id && a.section === activeArticle.section)
      .slice(0, 3);
  }, [articles, activeArticle]);

  const handleToggleBookmark = async (article: Article) => {
    if (!firebaseUser) {
      showToast('info', 'Sign in to save bookmarks across devices');
      return;
    }
    if (!article.id) return;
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
            Searchable field guides published by Mkulima Smart administrators and cached for
            low-connectivity areas. Bookmark resources to revisit during planting and harvest.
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

      {/* Controls */}
      <div className="mt-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search crops, fall armyworm, dairy, mastitis, soil pH..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
            />
          </div>

          {firebaseUser && (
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
              Saved ({bookmarks.length})
            </button>
          )}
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
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-xl bg-white border border-[#dce4de] animate-pulse" />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="mt-10 rounded-xl bg-white border border-[#dce4de] p-10 text-center">
          <BookOpen className="w-9 h-9 text-slate-400 mx-auto mb-2" />
          <h3 className="text-base font-bold text-[#17201b]">No Knowledge Guides Published Yet</h3>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
            Published crop, livestock, pest control, and soil guides authored by administrators will
            appear here.
          </p>
          {isAdmin && (
            <Link
              to="/dashboard/admin"
              className="mt-4 inline-flex items-center rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
            >
              Publish First Guide in Admin Panel
            </Link>
          )}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 rounded-xl bg-white border border-[#dce4de] p-10 text-center">
          <BookOpen className="w-9 h-9 text-slate-400 mx-auto mb-2" />
          <h3 className="text-base font-bold text-[#17201b]">No matching agricultural guides</h3>
          <p className="mt-1 text-sm text-slate-600">
            Adjust your search keywords or select another knowledge category.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((article) => {
            const isBookmarked = Boolean(article.id && bookmarkedIds.has(article.id));
            return (
              <article
                key={article.id}
                className="rounded-xl bg-white border border-[#dce4de] p-5 flex flex-col justify-between hover:border-[#1A6B3C] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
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

                  <h2 className="mt-2 text-lg font-bold text-[#17201b] leading-snug">
                    {article.title}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 line-clamp-3 leading-relaxed">
                    {article.summary}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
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

              <p className="text-sm font-medium text-slate-700 bg-[#f7f9f7] rounded-lg p-4 border border-[#dce4de]">
                {activeArticle.summary}
              </p>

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
