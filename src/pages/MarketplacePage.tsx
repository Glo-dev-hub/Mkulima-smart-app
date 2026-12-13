import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShoppingBasket,
  SlidersHorizontal,
} from 'lucide-react';
import { getFallbackImageForCategory } from '../utils/assets';
import { listPublicProducts } from '../services/firestoreService';
import { mergeWithBaselineProducts } from '../data/kenyanPresentationCatalog';
import { KENYA_COUNTIES, PRODUCE_CATEGORIES, Product } from '../types';
import { formatKsh, sanitizeImageUrl } from '../utils/formatters';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';

export const MarketplacePage: React.FC = () => {
  const { userAccount, isAdmin } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [countyFilter, setCountyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const realItems = await listPublicProducts();
      setProducts(mergeWithBaselineProducts(realItems));
    } catch {
      setProducts(mergeWithBaselineProducts([]));
      setLoadError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    categoryFilter !== 'all' ||
    countyFilter !== 'all' ||
    statusFilter !== 'all';

  const resetFilters = () => {
    setSearchTerm('');
    setCategoryFilter('all');
    setCountyFilter('all');
    setStatusFilter('all');
    setSortBy('newest');
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = products.filter((p) => {
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.location.toLowerCase().includes(q) &&
        !p.county.toLowerCase().includes(q) &&
        !p.sellerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (countyFilter !== 'all' && p.county !== countyFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.priceKsh - b.priceKsh);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.priceKsh - a.priceKsh);
    }
    return list;
  }, [products, searchTerm, categoryFilter, countyFilter, statusFilter, sortBy]);

  const postActionPath = isAdmin
    ? '/dashboard/admin'
    : userAccount?.role === 'farmer'
    ? '/dashboard/farmer'
    : '/auth?mode=register';

  const postActionLabel = isAdmin
    ? 'Post in Admin Panel'
    : userAccount?.role === 'farmer'
    ? 'Post Produce Listing'
    : 'Sell Farm Produce';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#dce4de]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
            Agricultural Marketplace
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#17201b]">
            Farm Produce Listings Across Kenya
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
            Browse produce listed by Kenyan farmers, cooperatives, and platform administrators. Open
            any listing to review harvest details and send a purchase enquiry.
          </p>
        </div>

        <Link
          to={postActionPath}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {postActionLabel}
        </Link>
      </div>

      {/* Search & Filters */}
      <div className="mt-6 rounded-xl bg-white border border-[#dce4de] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search produce, town, county, or seller..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#1A6B3C] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-[#1A6B3C] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {PRODUCE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by county"
            value={countyFilter}
            onChange={(e) => setCountyFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-[#1A6B3C] focus:outline-none"
          >
            <option value="all">All Counties</option>
            {KENYA_COUNTIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter by availability"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white focus:border-[#1A6B3C] focus:outline-none"
            >
              <option value="all">All Status</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="sold">Sold</option>
            </select>

            <select
              aria-label="Sort produce listings"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'price-asc' | 'price-desc')}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white focus:border-[#1A6B3C] focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="price-asc">Price: Low–High</option>
              <option value="price-desc">Price: High–Low</option>
            </select>
          </div>
        </div>

        {!loading && !loadError && products.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
            <span>
              Showing <strong className="text-[#17201b]">{filtered.length}</strong> of{' '}
              <strong className="text-[#17201b]">{products.length}</strong> listings
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#0E3A26] hover:text-[#1A6B3C]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Reset filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Results */}
      {loadError ? (
        <div className="mt-8 rounded-xl bg-white border border-red-200 p-8 text-center">
          <AlertCircle className="w-9 h-9 text-red-600 mx-auto mb-2.5" />
          <h2 className="text-base font-bold text-[#17201b]">Unable to Load Marketplace</h2>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">{loadError}</p>
          <button
            type="button"
            onClick={() => void loadProducts()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try Again
          </button>
        </div>
      ) : loading ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="rounded-xl bg-white border border-[#dce4de] overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-1/3 bg-slate-200 rounded" />
                <div className="h-5 w-3/4 bg-slate-200 rounded" />
                <div className="h-4 w-1/2 bg-slate-200 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="mt-10 rounded-xl bg-white border border-[#dce4de] p-10 text-center">
          <ShoppingBasket className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-[#17201b]">No Live Produce Listings Yet</h3>
          <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
            There are currently no produce listings published in the marketplace. Registered farmers
            and administrators can post live harvests from their dashboard.
          </p>
          <Link
            to={postActionPath}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
          >
            <Plus className="w-3.5 h-3.5" />
            {postActionLabel}
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 rounded-xl bg-white border border-[#dce4de] p-10 text-center">
          <ShoppingBasket className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-[#17201b]">No Produce Matches Your Filters</h3>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your county, category, or status filters to inspect all available harvests.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#0E3A26] px-4 py-2 text-xs font-semibold text-[#0E3A26] hover:bg-[#e9f2ec]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const fallback = getFallbackImageForCategory(item.category, item.name);
            return (
              <Link
                key={item.id}
                to={`/marketplace/${item.id}`}
                state={{ product: item }}
                className="group rounded-xl bg-white border border-[#dce4de] overflow-hidden hover:border-[#1A6B3C] transition-colors flex flex-col no-underline"
              >
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <SafeImage
                    src={sanitizeImageUrl(item.imageUrls?.[0], fallback)}
                    fallbackSrc={fallback}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">{item.category}</span>
                      <span
                        className={`font-semibold capitalize shrink-0 ${
                          item.status === 'available'
                            ? 'text-emerald-800'
                            : item.status === 'reserved'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-base font-bold text-[#17201b] group-hover:text-[#1A6B3C]">
                      {item.name}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {item.location}, {item.county}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-500 truncate">Seller: {item.sellerName}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-baseline justify-between gap-2">
                    <span className="font-mono-tabular text-base font-bold text-[#0E3A26]">
                      {formatKsh(item.priceKsh)}
                      <span className="text-xs font-normal text-slate-500"> / {item.unit}</span>
                    </span>
                    <span className="font-mono-tabular text-xs text-slate-600">
                      {item.quantity} {item.unit}s
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};
