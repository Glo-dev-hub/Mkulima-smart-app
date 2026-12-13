import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  GraduationCap,
  LineChart,
  MapPin,
  Megaphone,
  MessageSquareHeart,
  RefreshCw,
  ShieldCheck,
  ShoppingBasket,
  Sprout,
  Tractor,
  Users,
} from 'lucide-react';
import { GENERATED_IMAGES, getFallbackImageForCategory } from '../utils/assets';
import { KENYAN_AGRI_REFERENCE_GUIDES } from '../data/kenyanAgriGuides';
import {
  BASELINE_EXPERT_DIRECTORY,
  mergeWithBaselineAnnouncements,
  mergeWithBaselinePrices,
  mergeWithBaselineProducts,
} from '../data/kenyanPresentationCatalog';
import {
  getSiteFrontendConfig,
  listActiveAnnouncements,
  listMarketPrices,
  listPublicProducts,
  listPublishedArticles,
  listVerifiedExperts,
} from '../services/firestoreService';
import {
  Announcement,
  Article,
  DEFAULT_SITE_FRONTEND_CONFIG,
  ExpertProfile,
  MarketPrice,
  Product,
  SiteFrontendConfig,
} from '../types';
import { formatFirestoreDate, formatKsh, sanitizeImageUrl } from '../utils/formatters';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';

function prioritizeFeatured<T extends { featuredOnHome?: boolean }>(
  items: T[],
  maxCount: number
): T[] {
  const sorted = [...items].sort((a, b) => {
    const fa = a.featuredOnHome ? 1 : 0;
    const fb = b.featuredOnHome ? 1 : 0;
    return fb - fa;
  });
  return sorted.slice(0, Math.max(1, maxCount));
}

export const LandingPage: React.FC = () => {
  const { firebaseUser, userAccount, isAdmin } = useAuth();
  const location = useLocation();
  const [siteConfig, setSiteConfig] = useState<SiteFrontendConfig>(DEFAULT_SITE_FRONTEND_CONFIG);
  const [products, setProducts] = useState<Product[]>([]);
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [experts, setExperts] = useState<ExpertProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadPublicData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const results = await Promise.allSettled([
      getSiteFrontendConfig(),
      listPublicProducts(),
      listMarketPrices(),
      listPublishedArticles(),
      listActiveAnnouncements(),
      listVerifiedExperts(),
    ]);

    const [cfgRes, prodRes, priceRes, artRes, annRes, expRes] = results;
    if (cfgRes.status === 'fulfilled') setSiteConfig(cfgRes.value);
    if (prodRes.status === 'fulfilled') setProducts(prodRes.value);
    if (priceRes.status === 'fulfilled') setPrices(priceRes.value);
    if (artRes.status === 'fulfilled') setArticles(artRes.value);
    if (annRes.status === 'fulfilled') setAnnouncements(annRes.value);
    if (expRes.status === 'fulfilled') setExperts(expRes.value);

    const anyFailed = [prodRes, priceRes, artRes].some((r) => r.status === 'rejected');
    setLoadError(anyFailed);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    if (location.hash === '#about') {
      const el = document.getElementById('about');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [location.hash, loading]);

  const mergedProducts = useMemo(() => mergeWithBaselineProducts(products), [products]);
  const mergedPrices = useMemo(() => mergeWithBaselinePrices(prices), [prices]);
  const mergedAnnouncements = useMemo(
    () => mergeWithBaselineAnnouncements(announcements),
    [announcements]
  );

  const visibleProducts = useMemo(
    () => prioritizeFeatured(mergedProducts, siteConfig.maxMarketplaceItems || 6),
    [mergedProducts, siteConfig.maxMarketplaceItems]
  );

  const visiblePrices = useMemo(
    () => prioritizeFeatured(mergedPrices, siteConfig.maxPriceItems || 6),
    [mergedPrices, siteConfig.maxPriceItems]
  );

  const visibleArticles = useMemo(() => {
    const maxCount = siteConfig.maxKnowledgeItems || 4;
    if (articles.length > 0) {
      return prioritizeFeatured(articles, maxCount);
    }
    return KENYAN_AGRI_REFERENCE_GUIDES.slice(0, maxCount);
  }, [articles, siteConfig.maxKnowledgeItems]);

  const visibleAnnouncements = useMemo(() => {
    const publicNotices = mergedAnnouncements.filter(
      (a) => a.audience === 'all' || a.featuredOnHome
    );
    return prioritizeFeatured(publicNotices, 3);
  }, [mergedAnnouncements]);

  const displayedExperts = experts.length > 0 ? experts : BASELINE_EXPERT_DIRECTORY;

  const dashboardPath = isAdmin
    ? '/dashboard/admin'
    : userAccount?.role === 'buyer'
    ? '/dashboard/buyer'
    : userAccount?.role === 'expert'
    ? '/dashboard/expert'
    : '/dashboard/farmer';

  const showDualMarketKnowledge =
    siteConfig.showMarketPricesSection || siteConfig.showKnowledgeSection;

  return (
    <div>
      {/* 1. HERO SECTION */}
      <section className="relative min-h-[540px] lg:min-h-[640px] flex items-end overflow-hidden bg-[#0E3A26]">
        <img
          src={GENERATED_IMAGES.heroKenyaFarm}
          alt="Kenyan smallholder farmers tending terraced maize and kale farms in the highlands"
          className="absolute inset-0 h-full w-full object-cover object-center"
          referrerPolicy="no-referrer"
        />
        <div className="hero-scrim absolute inset-0" aria-hidden="true" />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pb-12 pt-24 sm:pb-16 lg:pb-20">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl"
          >
            <p className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#84CC16] mb-3">
              {siteConfig.heroEyebrow}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.05]">
              {siteConfig.heroHeadline}
            </h1>
            <p className="mt-4 text-base sm:text-lg text-emerald-50/90 max-w-2xl leading-relaxed">
              {siteConfig.heroSubheadline}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 rounded-lg bg-[#84CC16] px-6 py-3 text-sm font-bold text-[#0E3A26] hover:bg-lime-300 transition-colors whitespace-nowrap"
              >
                {siteConfig.heroPrimaryCta}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={firebaseUser ? dashboardPath : '/auth?mode=register'}
                className="inline-flex items-center gap-2 rounded-lg border border-white/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-sm hover:bg-white/20 transition-colors whitespace-nowrap"
              >
                {firebaseUser ? 'Open My Dashboard' : siteConfig.heroSecondaryCta}
              </Link>
              <Link
                to="/knowledge"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-100 hover:text-[#84CC16] px-2 py-2 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                Browse Agronomy Guides
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {loadError && (
        <div className="bg-amber-50 border-b border-amber-200">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              Some live records could not be loaded right now. Check your connection and retry.
            </span>
            <button
              type="button"
              onClick={() => void loadPublicData()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        </div>
      )}

      {/* 1B. ADMIN-PUBLISHED PUBLIC ANNOUNCEMENTS & ADVISORIES */}
      {siteConfig.showAnnouncementsSection && visibleAnnouncements.length > 0 && (
        <section className="py-8 bg-[#e9f2ec] border-b border-[#dce4de]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#0E3A26]" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#0E3A26]">
                  {siteConfig.announcementsSectionTitle}
                </h2>
              </div>
              {isAdmin && (
                <Link
                  to="/dashboard/admin"
                  className="text-xs font-semibold text-[#1A6B3C] hover:underline"
                >
                  Manage Advisories in Admin Panel →
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {visibleAnnouncements.map((notice) => (
                <div
                  key={notice.id}
                  className="rounded-xl bg-white border border-[#dce4de] p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#1A6B3C]">
                      <span>{notice.audience === 'all' ? 'Public Advisory' : `${notice.audience} Notice`}</span>
                      {notice.featuredOnHome && (
                        <span className="text-amber-800">Featured</span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-[#17201b]">{notice.title}</h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{notice.message}</p>
                  </div>
                  <div className="mt-3 text-[11px] text-slate-400">
                    Posted {formatFirestoreDate(notice.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 2. ABOUT MKULIMA SMART */}
      {siteConfig.showAboutSection && (
        <section id="about" className="py-16 lg:py-24 bg-white border-b border-[#dce4de]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
                  About Mkulima Smart
                </p>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#17201b] tracking-tight">
                  {siteConfig.aboutTitle}
                </h2>
                <p className="mt-4 text-base text-slate-600 leading-relaxed whitespace-pre-line">
                  {siteConfig.aboutBody}
                </p>

                <dl className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-6 pt-6 border-t border-slate-200">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Regional Scope</dt>
                    <dd className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                      47 Counties
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Produce Listings</dt>
                    <dd className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                      {loading ? '—' : `${mergedProducts.length} Active`}
                    </dd>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-xs font-medium text-slate-500">Field Access</dt>
                    <dd className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                      Offline PWA
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-xl border border-[#dce4de] aspect-[4/3]">
                  <SafeImage
                    src={GENERATED_IMAGES.aboutFarmerHarvest}
                    alt="Kenyan farmers sorting freshly harvested tomatoes, kale, and red onions"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. PLATFORM CAPABILITIES & WHO IT SERVES */}
      {siteConfig.showFeaturesSection && (
        <section className="py-16 lg:py-24 bg-[#f7f9f7] border-b border-[#dce4de]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
                Platform Capabilities
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#17201b]">
                Built Around Everyday Agricultural Decisions
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  icon: <ShoppingBasket className="w-5 h-5 text-[#1A6B3C]" />,
                  title: 'Direct Produce Marketplace',
                  desc: 'Publish farm harvests with photos, quantities, and asking prices in KSh so verified buyers can send enquiries directly.',
                  to: '/marketplace',
                  cta: 'Open Marketplace',
                },
                {
                  icon: <LineChart className="w-5 h-5 text-[#1A6B3C]" />,
                  title: 'Market Price Intelligence',
                  desc: 'Compare commodity prices across Kenyan counties and inspect historical price records before negotiating.',
                  to: '/market-prices',
                  cta: 'Compare Prices',
                },
                {
                  icon: <BookOpen className="w-5 h-5 text-[#1A6B3C]" />,
                  title: 'Knowledge & Study Centre',
                  desc: 'Explore Kenyan crop, livestock, soil pH, and pest management guides designed for farmers and students.',
                  to: '/knowledge',
                  cta: 'Read Guides',
                },
                {
                  icon: <MessageSquareHeart className="w-5 h-5 text-[#1A6B3C]" />,
                  title: 'Expert Consultations',
                  desc: 'Submit field problems with photos and track responses from verified agronomists and livestock specialists.',
                  to: '/consultations',
                  cta: 'Ask an Expert',
                },
              ].map((feat) => (
                <Link
                  key={feat.title}
                  to={feat.to}
                  className="group rounded-xl bg-white border border-[#dce4de] p-6 flex flex-col justify-between hover:border-[#1A6B3C] transition-colors no-underline"
                >
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e9f2ec]">
                      {feat.icon}
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#17201b] group-hover:text-[#0E3A26]">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#1A6B3C]">
                    {feat.cta}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </Link>
              ))}
            </div>

            {/* Role Pathways */}
            <div className="mt-14 pt-12 border-t border-[#dce4de]">
              <h3 className="font-display text-2xl font-bold text-[#17201b]">
                Designed for Every Role in Kenyan Agriculture
              </h3>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="rounded-xl bg-white border border-[#dce4de] p-6">
                  <div className="flex items-center gap-2 text-[#0E3A26]">
                    <Tractor className="w-5 h-5 text-[#1A6B3C]" />
                    <h4 className="text-base font-bold">Smallholder Farmers</h4>
                  </div>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    List harvests directly from your phone, check county prices before selling, and
                    submit field photos to verified agronomists when pests or diseases appear.
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-[#dce4de] p-6">
                  <div className="flex items-center gap-2 text-[#0E3A26]">
                    <ShoppingBasket className="w-5 h-5 text-[#1A6B3C]" />
                    <h4 className="text-base font-bold">Produce Buyers &amp; Aggregators</h4>
                  </div>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Filter produce by county, crop category, and asking price in KSh, calculate
                    estimated batch costs, and contact farmers without broker markups.
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-[#dce4de] p-6">
                  <div className="flex items-center gap-2 text-[#0E3A26]">
                    <GraduationCap className="w-5 h-5 text-[#1A6B3C]" />
                    <h4 className="text-base font-bold">Students &amp; Info Seekers</h4>
                  </div>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Study Kenya’s Long and Short Rains planting calendars, soil acidity management,
                    dairy ration hygiene, and IPM guides—cached locally for offline reading.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. AGRICULTURAL MARKETPLACE PREVIEW */}
      {siteConfig.showMarketplaceSection && (
        <section className="py-16 lg:py-24 bg-white border-b border-[#dce4de]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
                  Agricultural Marketplace
                </p>
                <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#17201b]">
                  {siteConfig.marketplaceSectionTitle}
                </h2>
              </div>
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0E3A26] hover:text-[#1A6B3C] whitespace-nowrap"
              >
                Browse All Produce
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {loading ? (
              <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-slate-100 border border-[#dce4de] h-72 animate-pulse"
                  />
                ))}
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="mt-8 rounded-xl bg-[#f7f9f7] border border-[#dce4de] p-8 text-center">
                <ShoppingBasket className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <h3 className="text-base font-bold text-[#17201b]">
                  No Produce Listings Published Yet
                </h3>
                <p className="mt-1 text-sm text-slate-600 max-w-lg mx-auto">
                  Live farm produce listings published by farmers or administrators will appear
                  here automatically.
                </p>
                <div className="mt-4">
                  {isAdmin ? (
                    <Link
                      to="/dashboard/admin"
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
                    >
                      Post Produce in Admin Panel
                    </Link>
                  ) : (
                    <Link
                      to={firebaseUser ? dashboardPath : '/auth?mode=register'}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
                    >
                      {firebaseUser ? 'Publish Produce Listing' : 'Register to List Produce'}
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                {visibleProducts.map((product) => (
                  <Link
                    key={product.id}
                    to={`/marketplace/${product.id}`}
                    state={{ product }}
                    className="group rounded-xl bg-white border border-[#dce4de] overflow-hidden hover:border-[#1A6B3C] transition-colors flex flex-col no-underline"
                  >
                    <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                      <SafeImage
                        src={sanitizeImageUrl(
                          product.imageUrls?.[0],
                          getFallbackImageForCategory(product.category, product.name)
                        )}
                        fallbackSrc={getFallbackImageForCategory(product.category, product.name)}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs text-slate-500 flex items-center justify-between gap-2">
                          <span>
                            {product.category} · <span className="capitalize">{product.status}</span>
                          </span>
                          {product.featuredOnHome && (
                            <span className="text-[11px] font-semibold text-[#1A6B3C]">Featured</span>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-[#17201b] group-hover:text-[#1A6B3C]">
                          {product.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {product.location}, {product.county}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-baseline justify-between">
                        <span className="font-mono-tabular text-base font-bold text-[#0E3A26]">
                          {formatKsh(product.priceKsh)}
                          <span className="text-xs font-normal text-slate-500"> / {product.unit}</span>
                        </span>
                        <span className="font-mono-tabular text-xs text-slate-500">
                          {product.quantity} available
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. MARKET PRICE PREVIEW & KNOWLEDGE CENTRE */}
      {showDualMarketKnowledge && (
        <section className="py-16 lg:py-24 bg-[#f7f9f7] border-b border-[#dce4de]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Market Price Table Preview */}
            {siteConfig.showMarketPricesSection && (
              <div className={siteConfig.showKnowledgeSection ? 'lg:col-span-7' : 'lg:col-span-12'}>
                <div className="flex items-end justify-between gap-4 mb-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
                      Market Price Intelligence
                    </p>
                    <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#17201b]">
                      {siteConfig.pricesSectionTitle}
                    </h2>
                  </div>
                  <Link
                    to="/market-prices"
                    className="text-sm font-semibold text-[#0E3A26] hover:text-[#1A6B3C] whitespace-nowrap"
                  >
                    Full Price Charts →
                  </Link>
                </div>

                {loading ? (
                  <div className="h-64 rounded-xl bg-white border border-[#dce4de] animate-pulse" />
                ) : visiblePrices.length === 0 ? (
                  <div className="rounded-xl bg-white border border-[#dce4de] p-8 text-center">
                    <LineChart className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <h3 className="text-sm font-bold text-[#17201b]">
                      No County Market Prices Recorded Yet
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 max-w-sm mx-auto">
                      Administrators can publish verified county commodity prices from the Admin
                      Panel. We never fabricate market prices.
                    </p>
                    {isAdmin && (
                      <Link
                        to="/dashboard/admin"
                        className="mt-3 inline-flex items-center rounded-lg bg-[#0E3A26] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
                      >
                        Add Market Prices in Admin Panel
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl bg-white border border-[#dce4de]">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-4">Commodity</th>
                          <th className="py-3 px-4">Market / County</th>
                          <th className="py-3 px-4 text-right">Price (KSh)</th>
                          <th className="py-3 px-4">Verification</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visiblePrices.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-semibold text-[#17201b]">
                              {row.commodity}
                              <span className="block text-xs font-normal text-slate-500">
                                per {row.unit}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {row.marketLocation}
                              <span className="block text-xs text-slate-400">{row.county}</span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#0E3A26]">
                              {formatKsh(row.priceKsh)}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              {row.verified ? (
                                <span className="text-emerald-800 font-semibold">Admin Verified</span>
                              ) : row.isDemo ? (
                                <span className="text-slate-700 font-medium">Indicative Benchmark</span>
                              ) : (
                                <span className="text-slate-600 font-medium">Recorded</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Knowledge Centre Preview */}
            {siteConfig.showKnowledgeSection && (
              <div
                className={`${
                  siteConfig.showMarketPricesSection ? 'lg:col-span-5' : 'lg:col-span-12'
                } flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-end justify-between gap-4 mb-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
                        Knowledge Centre
                      </p>
                      <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#17201b]">
                        {siteConfig.knowledgeSectionTitle}
                      </h2>
                    </div>
                    <Link
                      to="/knowledge"
                      className="text-sm font-semibold text-[#0E3A26] hover:text-[#1A6B3C] whitespace-nowrap"
                    >
                      All Guides →
                    </Link>
                  </div>

                  {loading ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className="h-20 rounded-xl bg-white border border-[#dce4de] animate-pulse"
                        />
                      ))}
                    </div>
                  ) : (
                    <div
                      className={
                        siteConfig.showMarketPricesSection
                          ? 'space-y-3'
                          : 'grid grid-cols-1 md:grid-cols-2 gap-4'
                      }
                    >
                      {visibleArticles.map((article) => {
                        const fallbackCover = getFallbackImageForCategory(
                          article.section,
                          article.title
                        );
                        const coverUrl = sanitizeImageUrl(article.imageUrl, fallbackCover);
                        return (
                          <Link
                            key={article.id}
                            to={
                              article.id
                                ? `/knowledge?article=${encodeURIComponent(article.id)}`
                                : `/knowledge?section=${encodeURIComponent(article.section)}`
                            }
                            className="flex items-center gap-3.5 rounded-xl bg-white border border-[#dce4de] p-4 hover:border-[#1A6B3C] transition-colors no-underline"
                          >
                            <div className="w-16 h-14 rounded-lg overflow-hidden border border-[#dce4de] shrink-0 bg-slate-100">
                              <SafeImage
                                src={coverUrl}
                                fallbackSrc={fallbackCover}
                                alt={article.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                                <span>
                                  {article.section} · {article.readTimeMinutes} min read
                                </span>
                                {article.featuredOnHome ? (
                                  <span className="text-[11px] font-semibold text-[#1A6B3C]">
                                    Featured
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-medium text-slate-500">
                                    {article.topic}
                                  </span>
                                )}
                              </div>
                              <h3 className="mt-1 text-sm font-bold text-[#17201b] line-clamp-2">
                                {article.title}
                              </h3>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 6. EXPERT CONSULTATION SECTION */}
      {siteConfig.showExpertsSection && (
        <section className="py-16 lg:py-24 bg-white border-b border-[#dce4de]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="overflow-hidden rounded-xl border border-[#dce4de] aspect-[4/3]">
                <SafeImage
                  src={GENERATED_IMAGES.expertAgronomistField}
                  alt="Kenyan agricultural extension officer inspecting maize leaves with a farmer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
                Expert Consultation
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#17201b]">
                Verified Agronomists &amp; Livestock Specialists on Your Side
              </h2>
              <p className="mt-4 text-base text-slate-600 leading-relaxed">
                Submit crop pest photographs, soil questions, or dairy health challenges directly to
                verified agricultural experts. Track your question from submission to resolution inside
                a private consultation thread.
              </p>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#1A6B3C] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-[#17201b]">
                      {experts.length > 0
                        ? `${experts.length} Verified Expert${experts.length === 1 ? '' : 's'} Active`
                        : 'Regional Advisory Specialists'}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Every registered specialist profile is reviewed before answering field cases.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Users className="w-5 h-5 text-[#1A6B3C] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-[#17201b]">Private Status Tracking</h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Follow progress across Pending, Assigned, In Progress, Answered, and Closed.
                    </p>
                  </div>
                </div>
              </div>

              {displayedExperts.length > 0 && (
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {displayedExperts.slice(0, 2).map((exp) => (
                    <div
                      key={exp.uid}
                      className="rounded-lg border border-[#dce4de] bg-[#f7f9f7] px-3.5 py-2.5"
                    >
                      <div className="text-xs font-bold text-[#17201b]">{exp.fullName}</div>
                      <div className="text-[11px] text-[#1A6B3C]">
                        {exp.specialty} · {exp.county}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-7">
                <Link
                  to="/consultations"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1A6B3C] transition-colors"
                >
                  Ask an Agricultural Expert
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 7. CALL TO ACTION */}
      {siteConfig.showConsultationCta && (
        <section className="py-16 bg-[#0E3A26] text-white">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
            <Sprout className="w-8 h-8 text-[#84CC16] mx-auto mb-3" />
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Ready to Connect Your Farm to Better Markets?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-emerald-100/85 max-w-xl mx-auto">
              Create your free Farmer, Buyer, or Expert account today and install Mkulima Smart on
              your phone for fast field access.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to={firebaseUser ? dashboardPath : '/auth?mode=register'}
                className="rounded-lg bg-[#84CC16] px-6 py-3 text-sm font-bold text-[#0E3A26] hover:bg-lime-300 transition-colors"
              >
                {firebaseUser ? 'Open My Dashboard' : 'Get Started Free'}
              </Link>
              <Link
                to="/marketplace"
                className="rounded-lg border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Explore Marketplace
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
