import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  LayoutTemplate,
  LineChart,
  Megaphone,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  createAnnouncement,
  createArticle,
  createMarketPrice,
  createProduct,
  saveSiteFrontendConfig,
} from '../../services/firestoreService';
import {
  MediaUploadProgress,
  confirmUploadedAssets,
  rollbackUploadedAssets,
  uploadImageToSupabase,
  uploadMultipleImagesToSupabase,
} from '../../services/supabaseMediaService';
import { ImageUploader } from '../ImageUploader';
import {
  Announcement,
  Article,
  DEFAULT_SITE_FRONTEND_CONFIG,
  KENYA_COUNTIES,
  KNOWLEDGE_SECTIONS,
  KnowledgeSection,
  MARKET_PRICE_CATEGORIES,
  MarketPrice,
  MarketPriceCategory,
  MEASUREMENT_UNITS,
  PRODUCE_CATEGORIES,
  Product,
  SiteFrontendConfig,
} from '../../types';
import { PRESET_PRODUCE_IMAGES } from '../../utils/assets';
import { formatFriendlyError } from '../../firebase/errors';
import { seedPresentationCatalogToFirestore } from '../../services/presentationSeedService';

interface FrontendPublisherTabProps {
  siteConfig: SiteFrontendConfig;
  products: Product[];
  prices: MarketPrice[];
  articles: Article[];
  announcements: Announcement[];
  onRefresh: () => Promise<void>;
}

type QuickPostType = 'product' | 'price' | 'article' | 'announcement';

export const FrontendPublisherTab: React.FC<FrontendPublisherTabProps> = ({
  siteConfig,
  products,
  prices,
  articles,
  announcements,
  onRefresh,
}) => {
  const { firebaseUser, userAccount } = useAuth();
  const { showToast } = useToast();

  // Quick Post Composer state
  const [postType, setPostType] = useState<QuickPostType>('product');
  const [posting, setPosting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<MediaUploadProgress | null>(null);

  // Produce form
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState(PRODUCE_CATEGORIES[0]);
  const [pQuantity, setPQuantity] = useState('');
  const [pUnit, setPUnit] = useState(MEASUREMENT_UNITS[1]);
  const [pPrice, setPPrice] = useState('');
  const [pCounty, setPCounty] = useState('Nakuru');
  const [pLocation, setPLocation] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImageUrl, setPImageUrl] = useState(PRESET_PRODUCE_IMAGES[0].url);
  const [pExistingUrls, setPExistingUrls] = useState<string[]>([]);
  const [pFiles, setPFiles] = useState<File[]>([]);
  const [pFeatured, setPFeatured] = useState(true);

  // Market Price form
  const [mpCommodity, setMpCommodity] = useState('');
  const [mpCategory, setMpCategory] = useState<MarketPriceCategory>('Cereals');
  const [mpCounty, setMpCounty] = useState('Nairobi');
  const [mpMarket, setMpMarket] = useState('');
  const [mpPrice, setMpPrice] = useState('');
  const [mpPrevPrice, setMpPrevPrice] = useState('');
  const [mpUnit, setMpUnit] = useState('90kg bag');
  const [mpDate, setMpDate] = useState(new Date().toISOString().slice(0, 10));
  const [mpSource, setMpSource] = useState('Mkulima Smart Admin Market Desk');
  const [mpVerified, setMpVerified] = useState(true);
  const [mpIsDemo, setMpIsDemo] = useState(false);
  const [mpFeatured, setMpFeatured] = useState(true);

  // Knowledge Article form
  const [artTitle, setArtTitle] = useState('');
  const [artSection, setArtSection] = useState<KnowledgeSection>('Crop Production');
  const [artTopic, setArtTopic] = useState('');
  const [artSummary, setArtSummary] = useState('');
  const [artContent, setArtContent] = useState('');
  const [artSymptoms, setArtSymptoms] = useState('');
  const [artPrevention, setArtPrevention] = useState('');
  const [artControl, setArtControl] = useState('');
  const [artExistingImageUrls, setArtExistingImageUrls] = useState<string[]>([]);
  const [artImageFiles, setArtImageFiles] = useState<File[]>([]);
  const [artPublished, setArtPublished] = useState(true);
  const [artFeatured, setArtFeatured] = useState(true);

  // Public Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'farmers' | 'buyers' | 'experts'>('all');
  const [annFeatured, setAnnFeatured] = useState(true);

  // Frontend Display Settings state
  const [configForm, setConfigForm] = useState<SiteFrontendConfig>(siteConfig);
  const [savingConfig, setSavingConfig] = useState(false);
  const [seedingCatalog, setSeedingCatalog] = useState(false);

  useEffect(() => {
    setConfigForm(siteConfig);
  }, [siteConfig]);

  const handlePopulateCatalog = async () => {
    if (!firebaseUser) return;
    setSeedingCatalog(true);
    try {
      const res = await seedPresentationCatalogToFirestore(
        firebaseUser.uid,
        userAccount?.fullName || firebaseUser.displayName || 'Mkulima Smart Admin'
      );
      const total =
        res.productsAdded + res.pricesAdded + res.articlesAdded + res.announcementsAdded;
      if (total === 0) {
        showToast('info', 'Kenyan catalog is already up to date in Firestore');
      } else {
        showToast(
          'success',
          'Kenyan catalog populated',
          `Added ${res.productsAdded} listings, ${res.pricesAdded} prices, ${res.articlesAdded} guides, ${res.announcementsAdded} notices.`
        );
      }
      await onRefresh();
    } catch (err) {
      showToast('error', 'Catalog population failed', formatFriendlyError(err));
    } finally {
      setSeedingCatalog(false);
    }
  };

  const handleQuickPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;

    setPosting(true);
    const uploadedAssetIds: string[] = [];
    try {
      if (postType === 'product') {
        const qty = Number(pQuantity);
        const price = Number(pPrice);
        if (!pName.trim() || qty <= 0 || price <= 0 || pDesc.trim().length < 10) {
          showToast(
            'error',
            'Incomplete produce listing',
            'Enter name, positive quantity & KSh price, and description (10+ characters).'
          );
          setPosting(false);
          return;
        }
        const uploaded = await uploadMultipleImagesToSupabase(
          'product',
          pFiles.slice(0, Math.max(0, 5 - pExistingUrls.length)),
          setUploadProgress
        );
        uploadedAssetIds.push(...uploaded.map((u) => u.assetId));
        const imageUrls = [...pExistingUrls, ...uploaded.map((u) => u.canonicalUrl)].slice(0, 5);
        if (imageUrls.length === 0 && pImageUrl.trim()) {
          imageUrls.push(pImageUrl.trim());
        }
        const productId = await createProduct({
          sellerId: firebaseUser.uid,
          sellerName: userAccount?.fullName || firebaseUser.displayName || 'Mkulima Smart Admin',
          name: pName.trim(),
          category: pCategory,
          quantity: qty,
          unit: pUnit,
          priceKsh: price,
          county: pCounty,
          location: pLocation.trim() || pCounty,
          description: pDesc.trim(),
          imageUrls,
          featuredOnHome: pFeatured,
        });
        if (uploadedAssetIds.length > 0) {
          await confirmUploadedAssets({
            assetIds: uploadedAssetIds,
            entityType: 'product',
            entityId: productId,
          });
        }
        setPName('');
        setPQuantity('');
        setPPrice('');
        setPLocation('');
        setPDesc('');
        setPExistingUrls([]);
        setPFiles([]);
        showToast('success', 'Produce listing posted to frontend');
      } else if (postType === 'price') {
        const priceNum = Number(mpPrice);
        if (!mpCommodity.trim() || !mpMarket.trim() || priceNum <= 0) {
          showToast('error', 'Enter valid commodity, market location, and KSh price');
          setPosting(false);
          return;
        }
        await createMarketPrice({
          commodity: mpCommodity.trim(),
          category: mpCategory,
          county: mpCounty,
          marketLocation: mpMarket.trim(),
          priceKsh: priceNum,
          previousPriceKsh: mpPrevPrice ? Number(mpPrevPrice) : priceNum,
          unit: mpUnit.trim(),
          recordedDate: mpDate,
          source: mpSource.trim(),
          verified: mpVerified,
          isDemo: mpIsDemo,
          featuredOnHome: mpFeatured,
          createdBy: firebaseUser.uid,
        });
        setMpCommodity('');
        setMpMarket('');
        setMpPrice('');
        setMpPrevPrice('');
        setMpIsDemo(false);
        showToast('success', 'Market price posted to frontend');
      } else if (postType === 'article') {
        if (artTitle.trim().length < 5 || artContent.trim().length < 30 || artSummary.trim().length < 10) {
          showToast(
            'error',
            'Incomplete guide',
            'Provide title (5+ chars), summary (10+ chars), and content (30+ chars).'
          );
          setPosting(false);
          return;
        }
        let imageUrl: string | undefined = artExistingImageUrls[0] || undefined;
        if (artImageFiles.length > 0) {
          const file = artImageFiles[0];
          const uploaded = await uploadImageToSupabase('article', file, (percent) =>
            setUploadProgress({
              fileIndex: 0,
              totalFiles: 1,
              fileName: file.name,
              percent,
            })
          );
          imageUrl = uploaded.canonicalUrl;
          uploadedAssetIds.push(uploaded.assetId);
        }
        const readTime = Math.max(2, Math.round(artContent.trim().split(/\s+/).length / 150));
        const articleId = await createArticle({
          title: artTitle.trim(),
          section: artSection,
          topic: artTopic.trim() || artSection,
          summary: artSummary.trim(),
          content: artContent.trim(),
          symptoms: artSymptoms.trim() || undefined,
          prevention: artPrevention.trim() || undefined,
          control: artControl.trim() || undefined,
          imageUrl,
          authorId: firebaseUser.uid,
          authorName: userAccount?.fullName || 'Mkulima Smart Editorial Desk',
          published: artPublished,
          featuredOnHome: artFeatured,
          readTimeMinutes: readTime,
        });
        if (uploadedAssetIds.length > 0) {
          await confirmUploadedAssets({
            assetIds: uploadedAssetIds,
            entityType: 'article',
            entityId: articleId,
          });
        }
        setArtTitle('');
        setArtTopic('');
        setArtSummary('');
        setArtContent('');
        setArtSymptoms('');
        setArtPrevention('');
        setArtControl('');
        setArtExistingImageUrls([]);
        setArtImageFiles([]);
        showToast('success', artPublished ? 'Guide published to frontend' : 'Guide saved as draft');
      } else {
        if (annTitle.trim().length < 3 || annMessage.trim().length < 5) {
          showToast('error', 'Enter announcement title and message');
          setPosting(false);
          return;
        }
        await createAnnouncement({
          title: annTitle.trim(),
          message: annMessage.trim(),
          audience: annAudience,
          authorId: firebaseUser.uid,
          active: true,
          featuredOnHome: annFeatured,
        });
        setAnnTitle('');
        setAnnMessage('');
        showToast('success', 'Announcement posted to frontend');
      }

      await onRefresh();
    } catch (err) {
      if (uploadedAssetIds.length > 0) {
        await rollbackUploadedAssets(uploadedAssetIds);
      }
      showToast('error', 'Failed to publish', formatFriendlyError(err));
    } finally {
      setPosting(false);
      setUploadProgress(null);
    }
  };

  const handleSaveFrontendConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingConfig(true);
    try {
      await saveSiteFrontendConfig(firebaseUser.uid, {
        heroEyebrow: configForm.heroEyebrow.trim(),
        heroHeadline: configForm.heroHeadline.trim(),
        heroSubheadline: configForm.heroSubheadline.trim(),
        heroPrimaryCta: configForm.heroPrimaryCta.trim(),
        heroSecondaryCta: configForm.heroSecondaryCta.trim(),
        aboutTitle: configForm.aboutTitle.trim(),
        aboutBody: configForm.aboutBody.trim(),
        announcementsSectionTitle: configForm.announcementsSectionTitle.trim(),
        marketplaceSectionTitle: configForm.marketplaceSectionTitle.trim(),
        pricesSectionTitle: configForm.pricesSectionTitle.trim(),
        knowledgeSectionTitle: configForm.knowledgeSectionTitle.trim(),
        showAnnouncementsSection: configForm.showAnnouncementsSection,
        showAboutSection: configForm.showAboutSection,
        showFeaturesSection: configForm.showFeaturesSection,
        showMarketplaceSection: configForm.showMarketplaceSection,
        showMarketPricesSection: configForm.showMarketPricesSection,
        showKnowledgeSection: configForm.showKnowledgeSection,
        showExpertsSection: configForm.showExpertsSection,
        showConsultationCta: configForm.showConsultationCta,
        maxMarketplaceItems: Math.min(12, Math.max(1, Number(configForm.maxMarketplaceItems) || 6)),
        maxPriceItems: Math.min(12, Math.max(1, Number(configForm.maxPriceItems) || 6)),
        maxKnowledgeItems: Math.min(12, Math.max(1, Number(configForm.maxKnowledgeItems) || 4)),
      });
      showToast('success', 'Frontend layout & display settings saved');
      await onRefresh();
    } catch (err) {
      showToast('error', 'Failed to save frontend settings', formatFriendlyError(err));
    } finally {
      setSavingConfig(false);
    }
  };

  const liveCounts = {
    productsLive: products.filter((p) => p.status !== 'removed').length,
    productsFeatured: products.filter((p) => p.status !== 'removed' && p.featuredOnHome).length,
    pricesLive: prices.length,
    pricesFeatured: prices.filter((p) => p.featuredOnHome).length,
    articlesLive: articles.filter((a) => a.published).length,
    articlesFeatured: articles.filter((a) => a.published && a.featuredOnHome).length,
    announcementsLive: announcements.filter((a) => a.active).length,
    announcementsFeatured: announcements.filter((a) => a.active && (a.featuredOnHome || a.audience === 'all')).length,
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#17201b]">
            Frontend Publishing &amp; Display Control
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Post real agricultural content directly from here and specify which sections and records
            appear on the public frontend.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={seedingCatalog}
            onClick={() => void handlePopulateCatalog()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${seedingCatalog ? 'animate-spin' : ''}`} />
            {seedingCatalog ? 'Syncing Catalog...' : 'Sync Kenyan Catalog'}
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg border border-[#0E3A26] bg-white px-4 py-2 text-xs font-semibold text-[#0E3A26] hover:bg-[#e9f2ec]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Public Frontend
          </Link>
        </div>
      </div>

      {/* Live Frontend Inventory Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-[#dce4de] p-4">
          <div className="text-xs text-slate-500">Marketplace Listings</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#0E3A26]">
            {liveCounts.productsLive} live
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            {liveCounts.productsFeatured} pinned on Home
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#dce4de] p-4">
          <div className="text-xs text-slate-500">Market Prices</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#0E3A26]">
            {liveCounts.pricesLive} live
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            {liveCounts.pricesFeatured} pinned on Home
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#dce4de] p-4">
          <div className="text-xs text-slate-500">Knowledge Guides</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#0E3A26]">
            {liveCounts.articlesLive} published
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            {liveCounts.articlesFeatured} pinned on Home
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#dce4de] p-4">
          <div className="text-xs text-slate-500">Public Announcements</div>
          <div className="mt-1 font-mono-tabular text-xl font-bold text-[#0E3A26]">
            {liveCounts.announcementsLive} active
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            {liveCounts.announcementsFeatured} shown on Frontend
          </div>
        </div>
      </div>

      {/* 1. Post Content Directly to Frontend */}
      <div className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-[#17201b] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#1A6B3C]" />
              Post Real Content to Frontend
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Items published here save immediately to Firestore and appear on the public pages.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: 'product' as const, label: 'Produce Listing', icon: <Package className="w-3.5 h-3.5" /> },
              { id: 'price' as const, label: 'Market Price', icon: <LineChart className="w-3.5 h-3.5" /> },
              { id: 'article' as const, label: 'Knowledge Guide', icon: <BookOpen className="w-3.5 h-3.5" /> },
              { id: 'announcement' as const, label: 'Public Notice', icon: <Megaphone className="w-3.5 h-3.5" /> },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPostType(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  postType === item.id
                    ? 'bg-[#0E3A26] text-white'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={(e) => void handleQuickPost(e)} className="space-y-4">
          {postType === 'product' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Produce Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g. Dry White Maize (Grade 1)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {PRODUCE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={pQuantity}
                    onChange={(e) => setPQuantity(e.target.value)}
                    placeholder="e.g. 50"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit *</label>
                  <select
                    value={pUnit}
                    onChange={(e) => setPUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {MEASUREMENT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Price (KSh per unit) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    placeholder="e.g. 3800"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">County *</label>
                  <select
                    value={pCounty}
                    onChange={(e) => setPCounty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {KENYA_COUNTIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Town / Market Locality *
                  </label>
                  <input
                    type="text"
                    required
                    value={pLocation}
                    onChange={(e) => setPLocation(e.target.value)}
                    placeholder="e.g. Eldoret / Moiben"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fallback Cover Preset (if no photo uploaded)
                  </label>
                  <select
                    value={pImageUrl}
                    onChange={(e) => setPImageUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">None (use uploaded photos only)</option>
                    {PRESET_PRODUCE_IMAGES.map((img) => (
                      <option key={img.url} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <ImageUploader
                label="Upload Produce Photos (Up to 5)"
                maxFiles={5}
                existingUrls={pExistingUrls}
                onChangeExistingUrls={setPExistingUrls}
                pendingFiles={pFiles}
                onChangePendingFiles={setPFiles}
                uploading={posting && postType === 'product'}
                uploadProgress={postType === 'product' ? uploadProgress : null}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Listing Description (10+ characters) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="Describe harvest quality, moisture, packaging, and pickup terms..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E3A26]">
                <input
                  type="checkbox"
                  checked={pFeatured}
                  onChange={(e) => setPFeatured(e.target.checked)}
                />
                Feature this listing on the public Homepage
              </label>
            </>
          )}

          {postType === 'price' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Commodity *
                  </label>
                  <input
                    type="text"
                    required
                    value={mpCommodity}
                    onChange={(e) => setMpCommodity(e.target.value)}
                    placeholder="e.g. Dry Maize"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={mpCategory}
                    onChange={(e) => setMpCategory(e.target.value as MarketPriceCategory)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {MARKET_PRICE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">County</label>
                  <select
                    value={mpCounty}
                    onChange={(e) => setMpCounty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {KENYA_COUNTIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Market Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={mpMarket}
                    onChange={(e) => setMpMarket(e.target.value)}
                    placeholder="e.g. Wakulima Market"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Price (KSh) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={mpPrice}
                    onChange={(e) => setMpPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Previous Price (KSh)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={mpPrevPrice}
                    onChange={(e) => setMpPrevPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit *</label>
                  <input
                    type="text"
                    required
                    value={mpUnit}
                    onChange={(e) => setMpUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={mpDate}
                    onChange={(e) => setMpDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Source *</label>
                  <input
                    type="text"
                    required
                    value={mpSource}
                    onChange={(e) => setMpSource(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 mt-4">
                  <input
                    type="checkbox"
                    checked={mpVerified}
                    onChange={(e) => setMpVerified(e.target.checked)}
                  />
                  Mark as Verified Official Price
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 mt-4">
                  <input
                    type="checkbox"
                    checked={mpIsDemo}
                    onChange={(e) => setMpIsDemo(e.target.checked)}
                  />
                  Mark as Indicative Benchmark
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E3A26] mt-4">
                  <input
                    type="checkbox"
                    checked={mpFeatured}
                    onChange={(e) => setMpFeatured(e.target.checked)}
                  />
                  Feature on public Homepage
                </label>
              </div>
            </>
          )}

          {postType === 'article' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={artTitle}
                    onChange={(e) => setArtTitle(e.target.value)}
                    placeholder="e.g. Early Maize Pest Scouting & Prevention"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Section</label>
                  <select
                    value={artSection}
                    onChange={(e) => setArtSection(e.target.value as KnowledgeSection)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {KNOWLEDGE_SECTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Topic *</label>
                  <input
                    type="text"
                    required
                    value={artTopic}
                    onChange={(e) => setArtTopic(e.target.value)}
                    placeholder="e.g. Pest Management"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Summary (10+ chars) *
                  </label>
                  <input
                    type="text"
                    required
                    value={artSummary}
                    onChange={(e) => setArtSummary(e.target.value)}
                    placeholder="Clear 1–2 sentence summary for cards"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Guide Content (30+ chars) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={artContent}
                  onChange={(e) => setArtContent(e.target.value)}
                  placeholder="Write detailed step-by-step agricultural guidance..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  value={artSymptoms}
                  onChange={(e) => setArtSymptoms(e.target.value)}
                  placeholder="Symptoms (optional)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={artPrevention}
                  onChange={(e) => setArtPrevention(e.target.value)}
                  placeholder="Prevention (optional)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={artControl}
                  onChange={(e) => setArtControl(e.target.value)}
                  placeholder="Control (optional)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <ImageUploader
                label="Guide Cover Image (Optional)"
                maxFiles={1}
                existingUrls={artExistingImageUrls}
                onChangeExistingUrls={setArtExistingImageUrls}
                pendingFiles={artImageFiles}
                onChangePendingFiles={setArtImageFiles}
                uploading={posting && postType === 'article'}
                uploadProgress={postType === 'article' ? uploadProgress : null}
              />
              <div className="flex flex-wrap gap-6">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={artPublished}
                    onChange={(e) => setArtPublished(e.target.checked)}
                  />
                  Publish Live on Knowledge Centre
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E3A26]">
                  <input
                    type="checkbox"
                    checked={artFeatured}
                    onChange={(e) => setArtFeatured(e.target.checked)}
                  />
                  Feature on public Homepage
                </label>
              </div>
            </>
          )}

          {postType === 'announcement' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Notice / Advisory Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="e.g. Long Rains Planting Advisory & Seed Distribution"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Target Audience
                  </label>
                  <select
                    value={annAudience}
                    onChange={(e) =>
                      setAnnAudience(e.target.value as 'all' | 'farmers' | 'buyers' | 'experts')
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="all">All Visitors &amp; Users</option>
                    <option value="farmers">Farmers</option>
                    <option value="buyers">Buyers</option>
                    <option value="experts">Experts</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Message *
                </label>
                <textarea
                  rows={3}
                  required
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder="Write weather alert, market update, cooperative notice, or platform news..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E3A26]">
                <input
                  type="checkbox"
                  checked={annFeatured}
                  onChange={(e) => setAnnFeatured(e.target.checked)}
                />
                Display on Public Frontend Homepage
              </label>
            </>
          )}

          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={posting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              {posting ? 'Publishing...' : 'Publish to Frontend'}
            </button>
          </div>
        </form>
      </div>

      {/* 2. Specify What Appears on the Public Frontend */}
      <form
        onSubmit={(e) => void handleSaveFrontendConfig(e)}
        className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-[#17201b] flex items-center gap-2">
              <LayoutTemplate className="w-4 h-4 text-[#1A6B3C]" />
              Specify Frontend Sections, Copy &amp; Display Limits
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Control exactly which sections appear on the public homepage and customize headings
              and item counts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfigForm(DEFAULT_SITE_FRONTEND_CONFIG)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>

        {/* Section Visibility Checkboxes */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            Visible Frontend Homepage Sections
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { key: 'showAnnouncementsSection' as const, label: 'Public Notices & Advisories' },
              { key: 'showAboutSection' as const, label: 'About Mkulima Smart' },
              { key: 'showFeaturesSection' as const, label: 'Capabilities & How It Works' },
              { key: 'showMarketplaceSection' as const, label: 'Featured Produce Marketplace' },
              { key: 'showMarketPricesSection' as const, label: 'County Market Prices Table' },
              { key: 'showKnowledgeSection' as const, label: 'Practical Knowledge Guides' },
              { key: 'showExpertsSection' as const, label: 'Verified Experts Spotlight' },
              { key: 'showConsultationCta' as const, label: 'Bottom Registration Banner' },
            ].map((toggle) => (
              <label
                key={toggle.key}
                className={`flex items-center gap-2.5 rounded-lg border p-3 text-xs font-semibold cursor-pointer transition-colors ${
                  configForm[toggle.key]
                    ? 'border-[#1A6B3C] bg-[#e9f2ec]/60 text-[#0E3A26]'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <input
                  type="checkbox"
                  checked={configForm[toggle.key]}
                  onChange={(e) =>
                    setConfigForm((prev) => ({ ...prev, [toggle.key]: e.target.checked }))
                  }
                />
                {toggle.label}
              </label>
            ))}
          </div>
        </div>

        {/* Hero & About Copy */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Hero Banner Content
            </h4>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hero Eyebrow Tagline
              </label>
              <input
                type="text"
                required
                value={configForm.heroEyebrow}
                onChange={(e) => setConfigForm((p) => ({ ...p, heroEyebrow: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hero Headline
              </label>
              <input
                type="text"
                required
                value={configForm.heroHeadline}
                onChange={(e) => setConfigForm((p) => ({ ...p, heroHeadline: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hero Supporting Description
              </label>
              <textarea
                rows={2}
                required
                value={configForm.heroSubheadline}
                onChange={(e) => setConfigForm((p) => ({ ...p, heroSubheadline: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Button Label
                </label>
                <input
                  type="text"
                  required
                  value={configForm.heroPrimaryCta}
                  onChange={(e) => setConfigForm((p) => ({ ...p, heroPrimaryCta: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Secondary Button Label
                </label>
                <input
                  type="text"
                  required
                  value={configForm.heroSecondaryCta}
                  onChange={(e) =>
                    setConfigForm((p) => ({ ...p, heroSecondaryCta: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              About &amp; Section Headings
            </h4>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                About Section Heading
              </label>
              <input
                type="text"
                required
                value={configForm.aboutTitle}
                onChange={(e) => setConfigForm((p) => ({ ...p, aboutTitle: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                About Description
              </label>
              <textarea
                rows={3}
                required
                value={configForm.aboutBody}
                onChange={(e) => setConfigForm((p) => ({ ...p, aboutBody: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Announcements Heading
                </label>
                <input
                  type="text"
                  required
                  value={configForm.announcementsSectionTitle}
                  onChange={(e) =>
                    setConfigForm((p) => ({ ...p, announcementsSectionTitle: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Marketplace Heading
                </label>
                <input
                  type="text"
                  required
                  value={configForm.marketplaceSectionTitle}
                  onChange={(e) =>
                    setConfigForm((p) => ({ ...p, marketplaceSectionTitle: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Market Prices Heading
                </label>
                <input
                  type="text"
                  required
                  value={configForm.pricesSectionTitle}
                  onChange={(e) =>
                    setConfigForm((p) => ({ ...p, pricesSectionTitle: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Knowledge Centre Heading
                </label>
                <input
                  type="text"
                  required
                  value={configForm.knowledgeSectionTitle}
                  onChange={(e) =>
                    setConfigForm((p) => ({ ...p, knowledgeSectionTitle: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Item Limits on Homepage */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Max Produce Cards on Homepage (1–12)
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={configForm.maxMarketplaceItems}
              onChange={(e) =>
                setConfigForm((p) => ({ ...p, maxMarketplaceItems: Number(e.target.value) || 3 }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Max Market Price Rows on Homepage (1–12)
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={configForm.maxPriceItems}
              onChange={(e) =>
                setConfigForm((p) => ({ ...p, maxPriceItems: Number(e.target.value) || 5 }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Max Knowledge Guides on Homepage (1–12)
            </label>
            <input
              type="number"
              min={1}
              max={12}
              value={configForm.maxKnowledgeItems}
              onChange={(e) =>
                setConfigForm((p) => ({ ...p, maxKnowledgeItems: Number(e.target.value) || 4 }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingConfig ? 'Saving Frontend Settings...' : 'Save Frontend Settings'}
          </button>
        </div>
      </form>
    </div>
  );
};
