import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  LineChart,
  Lock,
  Megaphone,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout, SidebarNavItem } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  adminSetProductStatus,
  createAnnouncement,
  createArticle,
  createMarketPrice,
  createProduct,
  deleteAnnouncement,
  deleteArticle,
  deleteMarketPrice,
  deleteProduct,
  getSiteFrontendConfig,
  listActivityLogsAdmin,
  listAllAnnouncementsAdmin,
  listAllArticlesAdmin,
  listAllEnquiriesAdmin,
  listAllExpertsAdmin,
  listAllProductsAdmin,
  listAllReportsAdmin,
  listAllUsersAdmin,
  listExpertConsultations,
  listMarketPrices,
  logActivity,
  resolveReport,
  toggleUserAccountStatus,
  updateAnnouncement,
  updateArticle,
  updateConsultationStatus,
  updateMarketPrice,
  updateProduct,
  verifyExpertProfile,
} from '../services/firestoreService';
import {
  AdminMediaAsset,
  AdminMediaAuditLog,
  MediaUploadProgress,
  confirmUploadedAssets,
  deleteMediaByAssetIds,
  deleteMediaByUrls,
  formatBytesToMb,
  listAdminMediaAssets,
  rollbackUploadedAssets,
  uploadImageToSupabase,
  uploadMultipleImagesToSupabase,
} from '../services/supabaseMediaService';
import {
  ActivityLog,
  Announcement,
  Article,
  Consultation,
  ConsultationStatus,
  DEFAULT_SITE_FRONTEND_CONFIG,
  Enquiry,
  ExpertProfile,
  KENYA_COUNTIES,
  KNOWLEDGE_SECTIONS,
  KnowledgeSection,
  MARKET_PRICE_CATEGORIES,
  MarketPrice,
  MarketPriceCategory,
  MEASUREMENT_UNITS,
  PRODUCE_CATEGORIES,
  Product,
  ProductStatus,
  ReportItem,
  SiteFrontendConfig,
  UserAccount,
} from '../types';
import { getFallbackImageForCategory, PRESET_PRODUCE_IMAGES } from '../utils/assets';
import {
  downloadCsv,
  formatFirestoreDate,
  formatKsh,
  sanitizeImageUrl,
  toJsDate,
} from '../utils/formatters';
import { formatFriendlyError } from '../firebase/errors';
import {
  BASELINE_MARKETPLACE_PRODUCTS,
  BASELINE_MARKET_PRICES,
} from '../data/kenyanPresentationCatalog';
import { seedPresentationCatalogToFirestore } from '../services/presentationSeedService';
import { FrontendPublisherTab } from '../components/admin/FrontendPublisherTab';
import { ImageUploader } from '../components/ImageUploader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SafeImage } from '../components/SafeImage';

type PendingConfirmAction =
  | { kind: 'delete_product'; item: Product }
  | { kind: 'delete_price'; item: MarketPrice }
  | { kind: 'delete_article'; item: Article }
  | { kind: 'delete_announcement'; item: Announcement }
  | { kind: 'delete_media'; asset: AdminMediaAsset }
  | { kind: 'purge_pending_media'; assetIds: string[] };

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

function aggregateByMonth(dates: (Date | null)[]): { labels: string[]; counts: number[] } {
  const map = new Map<string, number>();
  for (const d of dates) {
    if (!d) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    map.set(key, (map.get(key) || 0) + 1);
  }
  const entries = Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  return {
    labels: entries.map(([k]) => k),
    counts: entries.map(([, v]) => v),
  };
}

export const AdminDashboard: React.FC = () => {
  const { firebaseUser, userAccount } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('analytics');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [experts, setExperts] = useState<ExpertProfile[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [prices, setPrices] = useState<MarketPrice[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteFrontendConfig>(DEFAULT_SITE_FRONTEND_CONFIG);

  // User management filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [inspectedUser, setInspectedUser] = useState<UserAccount | null>(null);

  // Enquiries oversight filter
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState<'all' | Enquiry['status']>('all');

  // Supabase Media Library state
  const [mediaAssets, setMediaAssets] = useState<AdminMediaAsset[]>([]);
  const [mediaAuditLogs, setMediaAuditLogs] = useState<AdminMediaAuditLog[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaCategoryFilter, setMediaCategoryFilter] = useState('all');
  const [mediaStatusFilter, setMediaStatusFilter] = useState('all');
  const [mediaSearch, setMediaSearch] = useState('');

  // Confirm Dialog state
  const [confirmAction, setConfirmAction] = useState<PendingConfirmAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Admin Produce Create/Edit Form
  const [showAdminProductForm, setShowAdminProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [admProdName, setAdmProdName] = useState('');
  const [admProdCat, setAdmProdCat] = useState(PRODUCE_CATEGORIES[0]);
  const [admProdQty, setAdmProdQty] = useState('');
  const [admProdUnit, setAdmProdUnit] = useState(MEASUREMENT_UNITS[1]);
  const [admProdPrice, setAdmProdPrice] = useState('');
  const [admProdCounty, setAdmProdCounty] = useState('Nakuru');
  const [admProdLocation, setAdmProdLocation] = useState('');
  const [admProdDesc, setAdmProdDesc] = useState('');
  const [admProdStatus, setAdmProdStatus] = useState<ProductStatus>('available');
  const [admProdImgPreset, setAdmProdImgPreset] = useState(PRESET_PRODUCE_IMAGES[0].url);
  const [admProdExistingUrls, setAdmProdExistingUrls] = useState<string[]>([]);
  const [admProdFiles, setAdmProdFiles] = useState<File[]>([]);
  const [admProdFeatured, setAdmProdFeatured] = useState(true);
  const [savingAdmProd, setSavingAdmProd] = useState(false);
  const [admProdUploadProgress, setAdmProdUploadProgress] = useState<MediaUploadProgress | null>(null);

  // Market Price Form
  const [editingPrice, setEditingPrice] = useState<MarketPrice | null>(null);
  const [mpCommodity, setMpCommodity] = useState('');
  const [mpCategory, setMpCategory] = useState<MarketPriceCategory>('Cereals');
  const [mpCounty, setMpCounty] = useState('Nairobi');
  const [mpMarket, setMpMarket] = useState('');
  const [mpPrice, setMpPrice] = useState('');
  const [mpPrevPrice, setMpPrevPrice] = useState('');
  const [mpUnit, setMpUnit] = useState('90kg bag');
  const [mpDate, setMpDate] = useState(new Date().toISOString().slice(0, 10));
  const [mpSource, setMpSource] = useState('Ministry / County Market Desk');
  const [mpVerified, setMpVerified] = useState(true);
  const [mpIsDemo, setMpIsDemo] = useState(false);
  const [mpFeatured, setMpFeatured] = useState(true);

  // Content Article Form
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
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
  const [savingArticle, setSavingArticle] = useState(false);
  const [artUploadProgress, setArtUploadProgress] = useState<MediaUploadProgress | null>(null);
  const [artPublished, setArtPublished] = useState(true);
  const [artFeatured, setArtFeatured] = useState(true);

  // Announcement Form
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'farmers' | 'buyers' | 'experts'>('all');
  const [annFeatured, setAnnFeatured] = useState(true);
  const [seedingCatalog, setSeedingCatalog] = useState(false);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const results = await Promise.allSettled([
        listAllUsersAdmin(),
        listAllExpertsAdmin(),
        listAllProductsAdmin(),
        listAllEnquiriesAdmin(),
        listMarketPrices(),
        listAllArticlesAdmin(),
        listExpertConsultations(),
        listAllAnnouncementsAdmin(),
        listAllReportsAdmin(),
        listActivityLogsAdmin(),
        getSiteFrontendConfig(),
      ]);

      const [u, ex, p, e, mp, ar, co, an, rp, logs, cfg] = results;
      setUsers(u.status === 'fulfilled' ? u.value : []);
      setExperts(ex.status === 'fulfilled' ? ex.value : []);
      setProducts(p.status === 'fulfilled' ? p.value : []);
      setEnquiries(e.status === 'fulfilled' ? e.value : []);
      setPrices(mp.status === 'fulfilled' ? mp.value : []);
      setArticles(ar.status === 'fulfilled' ? ar.value : []);
      setConsultations(co.status === 'fulfilled' ? co.value : []);
      setAnnouncements(an.status === 'fulfilled' ? an.value : []);
      setReports(rp.status === 'fulfilled' ? rp.value : []);
      setActivityLogs(logs.status === 'fulfilled' ? logs.value : []);
      setSiteConfig(cfg.status === 'fulfilled' ? cfg.value : DEFAULT_SITE_FRONTEND_CONFIG);

      if (results.some((r) => r.status === 'rejected')) {
        setLoadError('Some platform collections could not be loaded. Check permissions or network and retry.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMediaLibrary = useCallback(async () => {
    setMediaLoading(true);
    setMediaError(null);
    try {
      const data = await listAdminMediaAssets({
        category: mediaCategoryFilter,
        status: mediaStatusFilter,
        limit: 120,
      });
      setMediaAssets(data.assets || []);
      setMediaAuditLogs(data.auditLogs || []);
    } catch (err) {
      setMediaAssets([]);
      setMediaAuditLogs([]);
      setMediaError(formatFriendlyError(err));
    } finally {
      setMediaLoading(false);
    }
  }, [mediaCategoryFilter, mediaStatusFilter]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    if (activeTab === 'media') {
      void loadMediaLibrary();
    }
  }, [activeTab, loadMediaLibrary]);

  // --- Derived Real KPI Metrics ---
  const stats = useMemo(() => {
    const farmers = users.filter((u) => u.role === 'farmer').length;
    const buyers = users.filter((u) => u.role === 'buyer').length;
    const expertCount = users.filter((u) => u.role === 'expert').length;
    const activeUsers = users.filter((u) => u.status === 'active').length;
    const activeListings = products.filter((p) => p.status === 'available').length;
    const pendingConsultations = consultations.filter(
      (c) => c.status === 'Pending' || c.status === 'Assigned'
    ).length;

    return {
      totalUsers: users.length,
      farmers,
      buyers,
      experts: expertCount,
      activeUsers,
      totalListings: products.length,
      activeListings,
      totalEnquiries: enquiries.length,
      pendingConsultations,
    };
  }, [users, products, enquiries, consultations]);

  // --- Real Chart.js Datasets ---
  const userRegTrend = useMemo(() => {
    const agg = aggregateByMonth(users.map((u) => toJsDate(u.createdAt)));
    return {
      labels: agg.labels,
      datasets: [
        {
          label: 'New User Registrations',
          data: agg.counts,
          borderColor: '#0E3A26',
          backgroundColor: 'rgba(26, 107, 60, 0.15)',
          tension: 0.25,
        },
      ],
    };
  }, [users]);

  const roleDistributionChart = useMemo(() => {
    return {
      labels: ['Farmers', 'Buyers', 'Experts', 'Admins'],
      datasets: [
        {
          data: [
            stats.farmers,
            stats.buyers,
            stats.experts,
            users.filter((u) => u.role === 'admin').length,
          ],
          backgroundColor: ['#1A6B3C', '#84CC16', '#0E3A26', '#64748B'],
          borderWidth: 1,
        },
      ],
    };
  }, [stats, users]);

  const listingsTrendChart = useMemo(() => {
    const agg = aggregateByMonth(products.map((p) => toJsDate(p.createdAt)));
    return {
      labels: agg.labels,
      datasets: [
        {
          label: 'Produce Listings Created',
          data: agg.counts,
          backgroundColor: '#1A6B3C',
          borderRadius: 6,
        },
      ],
    };
  }, [products]);

  const marketplaceActivityChart = useMemo(() => {
    const prodAgg = aggregateByMonth(products.map((p) => toJsDate(p.createdAt)));
    const enqAgg = aggregateByMonth(enquiries.map((e) => toJsDate(e.createdAt)));
    const months = Array.from(new Set([...prodAgg.labels, ...enqAgg.labels])).sort();
    const pMap = new Map(prodAgg.labels.map((l, i) => [l, prodAgg.counts[i]]));
    const eMap = new Map(enqAgg.labels.map((l, i) => [l, enqAgg.counts[i]]));
    return {
      labels: months,
      datasets: [
        {
          label: 'Listings',
          data: months.map((m) => pMap.get(m) || 0),
          backgroundColor: '#0E3A26',
          borderRadius: 4,
        },
        {
          label: 'Buyer Enquiries',
          data: months.map((m) => eMap.get(m) || 0),
          backgroundColor: '#84CC16',
          borderRadius: 4,
        },
      ],
    };
  }, [products, enquiries]);

  const topProductsChart = useMemo(() => {
    const sourceProducts = products.length > 0 ? products : BASELINE_MARKETPLACE_PRODUCTS;
    const map = new Map<string, number>();
    for (const p of sourceProducts) {
      map.set(p.category, (map.get(p.category) || 0) + 1);
    }
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return {
      labels: entries.map(([k]) => k),
      datasets: [
        {
          label:
            products.length > 0
              ? 'Listings by Produce Category'
              : 'Catalog Categories (Benchmark)',
          data: entries.map(([, v]) => v),
          backgroundColor: '#1A6B3C',
          borderRadius: 6,
        },
      ],
    };
  }, [products]);

  const countyChart = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of users) {
      if (u.county) map.set(u.county, (map.get(u.county) || 0) + 1);
    }
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
    return {
      labels: entries.map(([k]) => k),
      datasets: [
        {
          label: 'Registered Users by County',
          data: entries.map(([, v]) => v),
          backgroundColor: '#0E3A26',
          borderRadius: 6,
        },
      ],
    };
  }, [users]);

  const consultationStatusChart = useMemo(() => {
    const statuses: ConsultationStatus[] = ['Pending', 'Assigned', 'In Progress', 'Answered', 'Closed'];
    return {
      labels: statuses,
      datasets: [
        {
          label: 'Consultations by Status',
          data: statuses.map((s) => consultations.filter((c) => c.status === s).length),
          backgroundColor: ['#D97706', '#0284C7', '#4F46E5', '#1A6B3C', '#64748B'],
          borderRadius: 6,
        },
      ],
    };
  }, [consultations]);

  const priceTrendChart = useMemo(() => {
    const sourcePrices = prices.length > 0 ? prices : BASELINE_MARKET_PRICES;
    const sorted = [...sourcePrices]
      .sort((a, b) => a.recordedDate.localeCompare(b.recordedDate))
      .slice(-12);
    return {
      labels: sorted.map((p) => `${p.recordedDate} · ${p.commodity}`),
      datasets: [
        {
          label:
            prices.length > 0
              ? 'Recorded Market Price (KSh)'
              : 'County Price Benchmark (KSh)',
          data: sorted.map((p) => p.priceKsh),
          borderColor: '#1A6B3C',
          backgroundColor: 'rgba(132, 204, 22, 0.25)',
          tension: 0.25,
        },
      ],
    };
  }, [prices]);

  const handleSeedCatalog = async () => {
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
        showToast('info', 'Kenyan catalog is already populated in Firestore');
      } else {
        showToast(
          'success',
          'Kenyan agricultural catalog populated',
          `Added ${res.productsAdded} listings, ${res.pricesAdded} prices, ${res.articlesAdded} guides, ${res.announcementsAdded} notices.`
        );
      }
      await loadAdminData();
    } catch (err) {
      showToast('error', 'Failed to populate catalog', formatFriendlyError(err));
    } finally {
      setSeedingCatalog(false);
    }
  };

  // --- Actions ---

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (
        q &&
        !u.fullName.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !u.county.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, userSearch, roleFilter]);

  const openNewAdminProduct = () => {
    setEditingProduct(null);
    setAdmProdName('');
    setAdmProdCat(PRODUCE_CATEGORIES[0]);
    setAdmProdQty('');
    setAdmProdUnit(MEASUREMENT_UNITS[1]);
    setAdmProdPrice('');
    setAdmProdCounty('Nakuru');
    setAdmProdLocation('');
    setAdmProdDesc('');
    setAdmProdStatus('available');
    setAdmProdImgPreset(PRESET_PRODUCE_IMAGES[0].url);
    setAdmProdExistingUrls([]);
    setAdmProdFiles([]);
    setAdmProdFeatured(true);
    setShowAdminProductForm(true);
  };

  const openEditAdminProduct = (prod: Product) => {
    setEditingProduct(prod);
    setAdmProdName(prod.name);
    setAdmProdCat(prod.category);
    setAdmProdQty(String(prod.quantity));
    setAdmProdUnit(prod.unit);
    setAdmProdPrice(String(prod.priceKsh));
    setAdmProdCounty(prod.county);
    setAdmProdLocation(prod.location);
    setAdmProdDesc(prod.description);
    setAdmProdStatus(prod.status);
    setAdmProdImgPreset('');
    setAdmProdExistingUrls(prod.imageUrls || []);
    setAdmProdFiles([]);
    setAdmProdFeatured(Boolean(prod.featuredOnHome));
    setShowAdminProductForm(true);
  };

  const handleAdminSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const qty = Number(admProdQty);
    const price = Number(admProdPrice);
    if (!admProdName.trim() || qty <= 0 || price <= 0 || admProdDesc.trim().length < 10) {
      showToast('error', 'Enter produce name, positive quantity/price, and 10+ char description');
      return;
    }
    setSavingAdmProd(true);
    setAdmProdUploadProgress(null);
    const uploadedAssetIds: string[] = [];
    try {
      const uploaded = await uploadMultipleImagesToSupabase(
        'product',
        admProdFiles.slice(0, Math.max(0, 5 - admProdExistingUrls.length)),
        setAdmProdUploadProgress,
        { entityId: editingProduct?.id }
      );
      uploadedAssetIds.push(...uploaded.map((u) => u.assetId));
      const imageUrls = [...admProdExistingUrls, ...uploaded.map((u) => u.canonicalUrl)].slice(0, 5);
      if (!editingProduct && imageUrls.length === 0 && admProdImgPreset) {
        imageUrls.push(admProdImgPreset);
      }

      let targetProductId = editingProduct?.id || '';
      let replacedUrls: string[] = [];

      if (editingProduct?.id) {
        replacedUrls = (editingProduct.imageUrls || []).filter((url) => !imageUrls.includes(url));
        await updateProduct(editingProduct.id, {
          name: admProdName.trim(),
          category: admProdCat,
          quantity: qty,
          unit: admProdUnit,
          priceKsh: price,
          county: admProdCounty,
          location: admProdLocation.trim() || admProdCounty,
          description: admProdDesc.trim(),
          status: admProdStatus,
          imageUrls,
          featuredOnHome: admProdFeatured,
        });
        showToast('success', 'Produce listing updated');
      } else {
        targetProductId = await createProduct({
          sellerId: firebaseUser.uid,
          sellerName: userAccount?.fullName || firebaseUser.displayName || 'Mkulima Smart Admin',
          name: admProdName.trim(),
          category: admProdCat,
          quantity: qty,
          unit: admProdUnit,
          priceKsh: price,
          county: admProdCounty,
          location: admProdLocation.trim() || admProdCounty,
          description: admProdDesc.trim(),
          imageUrls,
          featuredOnHome: admProdFeatured,
        });
        showToast('success', 'Produce listing posted to marketplace');
      }

      if (targetProductId && (uploadedAssetIds.length > 0 || replacedUrls.length > 0)) {
        await confirmUploadedAssets({
          assetIds: uploadedAssetIds,
          entityType: 'product',
          entityId: targetProductId,
          replacedUrls,
        });
      }

      setEditingProduct(null);
      setAdmProdName('');
      setAdmProdQty('');
      setAdmProdPrice('');
      setAdmProdLocation('');
      setAdmProdDesc('');
      setAdmProdExistingUrls([]);
      setAdmProdFiles([]);
      setShowAdminProductForm(false);
      await loadAdminData();
    } catch (err) {
      if (uploadedAssetIds.length > 0) {
        await rollbackUploadedAssets(uploadedAssetIds);
      }
      showToast('error', 'Could not save produce listing', formatFriendlyError(err));
    } finally {
      setSavingAdmProd(false);
      setAdmProdUploadProgress(null);
    }
  };

  const handleSaveMarketPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const priceNum = Number(mpPrice);
    if (!mpCommodity.trim() || !mpMarket.trim() || priceNum <= 0) {
      showToast('error', 'Enter valid commodity, market, and price in KSh');
      return;
    }
    try {
      if (editingPrice?.id) {
        await updateMarketPrice(editingPrice.id, {
          commodity: mpCommodity.trim(),
          category: mpCategory,
          county: mpCounty,
          marketLocation: mpMarket.trim(),
          priceKsh: priceNum,
          previousPriceKsh: mpPrevPrice ? Number(mpPrevPrice) : undefined,
          unit: mpUnit.trim(),
          recordedDate: mpDate,
          source: mpSource.trim(),
          verified: mpVerified,
          isDemo: mpIsDemo,
          featuredOnHome: mpFeatured,
        });
        showToast('success', 'Market price record updated');
      } else {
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
        showToast('success', 'Market price added');
      }
      setEditingPrice(null);
      setMpCommodity('');
      setMpMarket('');
      setMpPrice('');
      setMpPrevPrice('');
      setMpIsDemo(false);
      await loadAdminData();
    } catch (err) {
      showToast('error', 'Price save failed', formatFriendlyError(err));
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      if (confirmAction.kind === 'delete_product') {
        const { item } = confirmAction;
        if (item.id) {
          const urlsToDelete = item.imageUrls || [];
          await deleteProduct(item.id);
          await deleteMediaByUrls(urlsToDelete);
          showToast('success', 'Listing permanently deleted');
          await loadAdminData();
        }
      } else if (confirmAction.kind === 'delete_price') {
        if (confirmAction.item.id) {
          await deleteMarketPrice(confirmAction.item.id);
          showToast('success', 'Price record deleted');
          await loadAdminData();
        }
      } else if (confirmAction.kind === 'delete_article') {
        const { item } = confirmAction;
        if (item.id) {
          const urlsToDelete = item.imageUrl ? [item.imageUrl] : [];
          await deleteArticle(item.id);
          await deleteMediaByUrls(urlsToDelete);
          showToast('success', 'Article deleted');
          await loadAdminData();
        }
      } else if (confirmAction.kind === 'delete_announcement') {
        if (confirmAction.item.id) {
          await deleteAnnouncement(confirmAction.item.id);
          showToast('success', 'Announcement deleted');
          await loadAdminData();
        }
      } else if (confirmAction.kind === 'delete_media') {
        await deleteMediaByAssetIds([confirmAction.asset.id]);
        showToast('success', 'Media asset deleted from Supabase');
        await loadMediaLibrary();
      } else if (confirmAction.kind === 'purge_pending_media') {
        const batch = confirmAction.assetIds.slice(0, 25);
        await deleteMediaByAssetIds(batch);
        showToast('success', `Removed ${batch.length} pending media asset(s)`);
        await loadMediaLibrary();
      }
    } catch (err) {
      showToast('error', 'Action failed', formatFriendlyError(err));
    } finally {
      setConfirmBusy(false);
      setConfirmAction(null);
    }
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (artTitle.trim().length < 5 || artContent.trim().length < 30 || artSummary.trim().length < 10) {
      showToast('error', 'Provide a title (5+ chars), summary (10+ chars), and article body (30+ chars)');
      return;
    }
    setSavingArticle(true);
    setArtUploadProgress(null);
    const uploadedAssetIds: string[] = [];
    const previousArticleImage = editingArticle?.imageUrl || '';
    try {
      let nextImageUrl = artExistingImageUrls[0] || '';
      if (artImageFiles.length > 0) {
        const file = artImageFiles[0];
        const uploaded = await uploadImageToSupabase(
          'article',
          file,
          (percent) =>
            setArtUploadProgress({
              fileIndex: 0,
              totalFiles: 1,
              fileName: file.name,
              percent,
            }),
          { entityId: editingArticle?.id }
        );
        nextImageUrl = uploaded.canonicalUrl;
        uploadedAssetIds.push(uploaded.assetId);
      }

      const readTime = Math.max(2, Math.round(artContent.trim().split(/\s+/).length / 150));
      let targetArticleId = editingArticle?.id || '';
      let replacedUrls: string[] = [];

      if (editingArticle?.id) {
        if (previousArticleImage && previousArticleImage !== nextImageUrl) {
          replacedUrls = [previousArticleImage];
        }
        await updateArticle(editingArticle.id, {
          title: artTitle.trim(),
          section: artSection,
          topic: artTopic.trim(),
          summary: artSummary.trim(),
          content: artContent.trim(),
          symptoms: artSymptoms.trim() || undefined,
          prevention: artPrevention.trim() || undefined,
          control: artControl.trim() || undefined,
          imageUrl: nextImageUrl,
          published: artPublished,
          featuredOnHome: artFeatured,
          readTimeMinutes: readTime,
        });
        showToast('success', 'Article updated');
      } else {
        targetArticleId = await createArticle({
          title: artTitle.trim(),
          section: artSection,
          topic: artTopic.trim(),
          summary: artSummary.trim(),
          content: artContent.trim(),
          symptoms: artSymptoms.trim() || undefined,
          prevention: artPrevention.trim() || undefined,
          control: artControl.trim() || undefined,
          imageUrl: nextImageUrl || undefined,
          authorId: firebaseUser.uid,
          authorName: userAccount?.fullName || 'Mkulima Smart Admin',
          published: artPublished,
          featuredOnHome: artFeatured,
          readTimeMinutes: readTime,
        });
        showToast('success', artPublished ? 'Article published' : 'Article saved as draft');
      }

      if (targetArticleId && (uploadedAssetIds.length > 0 || replacedUrls.length > 0)) {
        await confirmUploadedAssets({
          assetIds: uploadedAssetIds,
          entityType: 'article',
          entityId: targetArticleId,
          replacedUrls,
        });
      }

      setEditingArticle(null);
      setArtTitle('');
      setArtTopic('');
      setArtSummary('');
      setArtContent('');
      setArtSymptoms('');
      setArtPrevention('');
      setArtControl('');
      setArtExistingImageUrls([]);
      setArtImageFiles([]);
      await loadAdminData();
    } catch (err) {
      if (uploadedAssetIds.length > 0) {
        await rollbackUploadedAssets(uploadedAssetIds);
      }
      showToast('error', 'Article save failed', formatFriendlyError(err));
    } finally {
      setSavingArticle(false);
      setArtUploadProgress(null);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    try {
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
      showToast('success', 'Announcement published');
      await loadAdminData();
    } catch (err) {
      showToast('error', 'Announcement failed', formatFriendlyError(err));
    }
  };

  const exportReportCsv = async (
    kind: 'users' | 'listings' | 'enquiries' | 'consultations' | 'prices'
  ) => {
    if (!firebaseUser) return;
    if (kind === 'users') {
      downloadCsv(
        'mkulima-smart-users-report.csv',
        ['UID', 'Full Name', 'Email', 'Phone', 'Role', 'County', 'Status'],
        users.map((u) => [u.uid, u.fullName, u.email, u.phone, u.role, u.county, u.status])
      );
    } else if (kind === 'listings') {
      downloadCsv(
        'mkulima-smart-listings-report.csv',
        ['ID', 'Product', 'Category', 'Seller', 'County', 'Price KSh', 'Quantity', 'Unit', 'Status'],
        products.map((p) => [
          p.id,
          p.name,
          p.category,
          p.sellerName,
          p.county,
          p.priceKsh,
          p.quantity,
          p.unit,
          p.status,
        ])
      );
    } else if (kind === 'enquiries') {
      downloadCsv(
        'mkulima-smart-enquiries-report.csv',
        ['ID', 'Product', 'Buyer', 'Seller', 'Quantity', 'Status', 'Date'],
        enquiries.map((e) => [
          e.id,
          e.productName,
          e.buyerName,
          e.sellerName,
          e.requestedQuantity,
          e.status,
          formatFirestoreDate(e.createdAt),
        ])
      );
    } else if (kind === 'consultations') {
      downloadCsv(
        'mkulima-smart-consultations-report.csv',
        ['ID', 'Title', 'Topic', 'Farmer', 'County', 'Assigned Expert', 'Status'],
        consultations.map((c) => [
          c.id,
          c.title,
          c.topic,
          c.farmerName,
          c.county,
          c.assignedExpertName || 'Unassigned',
          c.status,
        ])
      );
    } else {
      downloadCsv(
        'mkulima-smart-market-prices-report.csv',
        ['Commodity', 'Category', 'County', 'Market', 'Price KSh', 'Unit', 'Date', 'Verified', 'Source'],
        prices.map((m) => [
          m.commodity,
          m.category,
          m.county,
          m.marketLocation,
          m.priceKsh,
          m.unit,
          m.recordedDate,
          m.verified,
          m.source,
        ])
      );
    }

    await logActivity({
      actorId: firebaseUser.uid,
      action: `Exported ${kind} CSV report`,
    });
    showToast('success', `Downloaded ${kind} CSV report`);
  };

  const navItems: SidebarNavItem[] = [
    { id: 'analytics', label: 'Analytics & KPIs', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'frontend', label: 'Frontend & Publishing', icon: <Globe className="w-4 h-4" /> },
    { id: 'users', label: 'User Management', icon: <Users className="w-4 h-4" />, badge: users.length },
    {
      id: 'marketplace',
      label: 'Marketplace & Flags',
      icon: <Package className="w-4 h-4" />,
      badge: reports.filter((r) => r.status === 'open').length,
    },
    {
      id: 'media',
      label: 'Media Library',
      icon: <ImageIcon className="w-4 h-4" />,
      badge: mediaAssets.length > 0 ? mediaAssets.length : undefined,
    },
    { id: 'prices', label: 'Market Prices', icon: <LineChart className="w-4 h-4" /> },
    { id: 'content', label: 'Knowledge & News', icon: <BookOpen className="w-4 h-4" /> },
    {
      id: 'consultations',
      label: 'Consultations',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: stats.pendingConsultations,
    },
    { id: 'reports', label: 'Reports & Export', icon: <FileText className="w-4 h-4" /> },
  ];

  const verifiedExpertsList = experts.filter((e) => e.verified);

  const filteredEnquiries = useMemo(() => {
    if (enquiryStatusFilter === 'all') return enquiries;
    return enquiries.filter((e) => e.status === enquiryStatusFilter);
  }, [enquiries, enquiryStatusFilter]);

  const filteredMediaAssets = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    return mediaAssets.filter((asset) => {
      if (!q) return true;
      return (
        (asset.original_filename || '').toLowerCase().includes(q) ||
        asset.storage_path.toLowerCase().includes(q) ||
        asset.owner_uid.toLowerCase().includes(q) ||
        (asset.entity_id || '').toLowerCase().includes(q)
      );
    });
  }, [mediaAssets, mediaSearch]);

  const mediaStats = useMemo(() => {
    const active = mediaAssets.filter((a) => a.status === 'active').length;
    const pending = mediaAssets.filter((a) => a.status === 'pending').length;
    const replaced = mediaAssets.filter((a) => a.status === 'replaced').length;
    const totalBytes = mediaAssets.reduce((acc, a) => acc + (Number(a.size_bytes) || 0), 0);
    const pendingIds = mediaAssets.filter((a) => a.status === 'pending').map((a) => a.id);
    return { active, pending, replaced, totalBytes, pendingIds };
  }, [mediaAssets]);

  return (
    <DashboardLayout
      title="Administrator Console"
      subtitle="Platform Operations, Analytics & Governance"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {loadError && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0E3A26] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#17201b]">
                Live Firestore Platform Overview
              </h2>
              <p className="text-xs text-slate-600">
                All counts, public content, and Chart.js metrics below reflect live Firestore records.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={seedingCatalog}
                onClick={() => void handleSeedCatalog()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#1A6B3C] bg-[#e9f2ec] px-3.5 py-2 text-xs font-semibold text-[#0E3A26] hover:bg-[#dcebe1] disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${seedingCatalog ? 'animate-spin' : ''}`} />
                {seedingCatalog ? 'Populating Catalog...' : 'Populate Kenyan Catalog'}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('frontend')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
              >
                <Globe className="w-4 h-4" />
                Post &amp; Manage Frontend
              </button>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E3A26] bg-white px-3.5 py-2 text-xs font-semibold text-[#0E3A26] hover:bg-[#e9f2ec]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View Public Site
              </Link>
            </div>
          </div>

          {/* 9 Required KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Users', value: stats.totalUsers },
              { label: 'Farmers', value: stats.farmers },
              { label: 'Buyers', value: stats.buyers },
              { label: 'Agri Experts', value: stats.experts },
              { label: 'Active Users', value: stats.activeUsers },
              { label: 'Total Listings', value: stats.totalListings },
              { label: 'Active Listings', value: stats.activeListings },
              { label: 'Total Enquiries', value: stats.totalEnquiries },
              { label: 'Pending Consultations', value: stats.pendingConsultations },
            ].map((kpi) => (
              <div key={kpi.label} className="rounded-xl bg-white border border-[#dce4de] p-4">
                <div className="text-xs text-slate-500">{kpi.label}</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                  {loading ? '—' : kpi.value}
                </div>
              </div>
            ))}
          </div>

          {/* 8 Required Interactive Chart.js Graphs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                1. User Registration Trends Over Time
              </h3>
              {userRegTrend.labels.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No dated user registrations recorded yet.
                </p>
              ) : (
                <div className="h-64">
                  <Line data={userRegTrend} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                2. Farmers vs Buyers vs Experts Distribution
              </h3>
              {stats.totalUsers === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No registered user accounts yet.
                </p>
              ) : (
                <div className="h-64 flex justify-center">
                  <Doughnut data={roleDistributionChart} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                3. Produce Listings Over Time
              </h3>
              {listingsTrendChart.labels.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No produce listings published yet.
                </p>
              ) : (
                <div className="h-64">
                  <Bar data={listingsTrendChart} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                4. Marketplace Activity (Listings vs Enquiries)
              </h3>
              {marketplaceActivityChart.labels.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No marketplace activity recorded yet.
                </p>
              ) : (
                <div className="h-64">
                  <Bar data={marketplaceActivityChart} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                5. Most Listed Agricultural Categories
              </h3>
              {topProductsChart.labels.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No produce categories listed yet.
                </p>
              ) : (
                <div className="h-64">
                  <Bar data={topProductsChart} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                6. User Distribution by County
              </h3>
              {countyChart.labels.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No county data recorded yet.
                </p>
              ) : (
                <div className="h-64">
                  <Bar data={countyChart} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                7. Consultation Requests &amp; Resolution Statuses
              </h3>
              {consultations.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No consultations submitted yet.
                </p>
              ) : (
                <div className="h-64">
                  <Bar data={consultationStatusChart} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                8. Market Price Trends (Stored Records)
              </h3>
              {priceTrendChart.labels.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No stored market price records in Firestore yet.
                </p>
              ) : (
                <div className="h-64">
                  <Line data={priceTrendChart} options={{ responsive: true, maintainAspectRatio: false }} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'frontend' && (
        <FrontendPublisherTab
          siteConfig={siteConfig}
          products={products}
          prices={prices}
          articles={articles}
          announcements={announcements}
          onRefresh={loadAdminData}
        />
      )}

      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-[#17201b]">
              User &amp; Expert Management
            </h2>
            <div className="flex gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, email, county..."
                  className="rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="all">All Roles</option>
                <option value="farmer">Farmers</option>
                <option value="buyer">Buyers</option>
                <option value="expert">Experts</option>
                <option value="admin">Admins</option>
              </select>
            </div>
          </div>

          {/* Expert Verification Queue */}
          {experts.length > 0 && (
            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#1A6B3C]" />
                Agricultural Expert Verification ({experts.length})
              </h3>
              <div className="divide-y divide-slate-100">
                {experts.map((ex) => (
                  <div
                    key={ex.uid}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-sm text-[#17201b]">{ex.fullName}</span>
                      <span className="text-slate-500 ml-2">
                        {ex.specialty} · {ex.county}
                      </span>
                      <div className="text-slate-500 mt-0.5">{ex.qualifications}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!firebaseUser) return;
                        try {
                          await verifyExpertProfile(ex.uid, !ex.verified, firebaseUser.uid);
                          showToast(
                            'success',
                            ex.verified ? 'Expert verification revoked' : 'Expert verified'
                          );
                          await loadAdminData();
                        } catch (err) {
                          showToast('error', 'Verification update failed', formatFriendlyError(err));
                        }
                      }}
                      className={`rounded-lg px-3 py-1.5 font-semibold ${
                        ex.verified
                          ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                          : 'bg-[#0E3A26] text-white hover:bg-[#1A6B3C]'
                      }`}
                    >
                      {ex.verified ? 'Revoke Verification' : 'Verify Expert'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Users Table */}
          <div className="overflow-x-auto rounded-xl bg-white border border-[#dce4de]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">County</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#17201b]">{u.fullName}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 capitalize text-xs font-semibold text-[#0E3A26]">
                      {u.role}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.county}</td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={`font-semibold capitalize ${
                          u.status === 'active' ? 'text-emerald-800' : 'text-red-700'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setInspectedUser(u)}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        Profile
                      </button>
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!firebaseUser) return;
                            try {
                              const next = u.status === 'active' ? 'suspended' : 'active';
                              await toggleUserAccountStatus(u.uid, next, firebaseUser.uid);
                              showToast('success', `User ${next}`);
                              await loadAdminData();
                            } catch (err) {
                              showToast('error', 'Account status update failed', formatFriendlyError(err));
                            }
                          }}
                          className={`rounded px-2.5 py-1 text-xs font-semibold ${
                            u.status === 'active'
                              ? 'border border-red-200 text-red-700 hover:bg-red-50'
                              : 'bg-[#0E3A26] text-white'
                          }`}
                        >
                          {u.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredUsers.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-500">
                No users match your search criteria.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'marketplace' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#17201b]">
                Marketplace &amp; Reported Listings
              </h2>
              <p className="text-xs text-slate-600">
                Post produce directly as an admin, moderate farmer listings, and pin listings to the homepage.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (showAdminProductForm) {
                  setShowAdminProductForm(false);
                  setEditingProduct(null);
                } else {
                  openNewAdminProduct();
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
            >
              <Plus className="w-4 h-4" />
              {showAdminProductForm ? 'Close Form' : 'Post Produce Listing'}
            </button>
          </div>

          {showAdminProductForm && (
            <form
              onSubmit={(e) => void handleAdminSaveProduct(e)}
              className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#17201b]">
                  {editingProduct ? `Edit Listing: ${editingProduct.name}` : 'Post Produce Listing to Frontend'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminProductForm(false);
                    setEditingProduct(null);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Produce Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={admProdName}
                    onChange={(e) => setAdmProdName(e.target.value)}
                    placeholder="e.g. Dry White Maize"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={admProdCat}
                    onChange={(e) => setAdmProdCat(e.target.value)}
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
                    value={admProdQty}
                    onChange={(e) => setAdmProdQty(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
                  <select
                    value={admProdUnit}
                    onChange={(e) => setAdmProdUnit(e.target.value)}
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
                    Price (KSh) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={admProdPrice}
                    onChange={(e) => setAdmProdPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">County</label>
                  <select
                    value={admProdCounty}
                    onChange={(e) => setAdmProdCounty(e.target.value)}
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
                    Town / Locality *
                  </label>
                  <input
                    type="text"
                    required
                    value={admProdLocation}
                    onChange={(e) => setAdmProdLocation(e.target.value)}
                    placeholder="e.g. Eldoret"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                {editingProduct ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Listing Status
                    </label>
                    <select
                      value={admProdStatus}
                      onChange={(e) => setAdmProdStatus(e.target.value as ProductStatus)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="available">Available</option>
                      <option value="reserved">Reserved</option>
                      <option value="sold">Sold</option>
                      <option value="removed">Removed</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Fallback Cover Preset
                    </label>
                    <select
                      value={admProdImgPreset}
                      onChange={(e) => setAdmProdImgPreset(e.target.value)}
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
                )}
              </div>
              <ImageUploader
                label="Produce Photos (Up to 5)"
                maxFiles={5}
                existingUrls={admProdExistingUrls}
                onChangeExistingUrls={setAdmProdExistingUrls}
                pendingFiles={admProdFiles}
                onChangePendingFiles={setAdmProdFiles}
                uploading={savingAdmProd}
                uploadProgress={admProdUploadProgress}
              />
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description (10+ characters) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={admProdDesc}
                  onChange={(e) => setAdmProdDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E3A26]">
                  <input
                    type="checkbox"
                    checked={admProdFeatured}
                    onChange={(e) => setAdmProdFeatured(e.target.checked)}
                  />
                  Feature on public Homepage
                </label>
                <button
                  type="submit"
                  disabled={savingAdmProd}
                  className="rounded-lg bg-[#0E3A26] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
                >
                  {savingAdmProd
                    ? 'Saving...'
                    : editingProduct
                    ? 'Save Listing Changes'
                    : 'Publish Listing'}
                </button>
              </div>
            </form>
          )}

          {reports.length > 0 && (
            <div className="rounded-xl bg-white border border-red-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-red-900">
                Reported / Flagged Listings ({reports.length})
              </h3>
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-red-100 pt-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold">Target: {r.targetId || 'N/A'}</span> ·{' '}
                    <span className="text-slate-700">{r.reason}</span>
                    <span className="ml-2 text-amber-800 capitalize">({r.status})</span>
                  </div>
                  {r.status !== 'resolved' && r.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await resolveReport(r.id!, 'resolved');
                          showToast('success', 'Report resolved');
                          await loadAdminData();
                        } catch (err) {
                          showToast('error', 'Could not resolve report', formatFriendlyError(err));
                        }
                      }}
                      className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto rounded-xl bg-white border border-[#dce4de]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Seller &amp; County</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4">Homepage</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-12 rounded-lg overflow-hidden border border-[#dce4de] bg-slate-100 shrink-0">
                          <SafeImage
                            src={sanitizeImageUrl(
                              p.imageUrls?.[0],
                              getFallbackImageForCategory(p.category, p.name)
                            )}
                            fallbackSrc={getFallbackImageForCategory(p.category, p.name)}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <div className="font-semibold text-[#17201b]">{p.name}</div>
                          <div className="text-xs text-slate-500">
                            {p.category} · Flags: {p.reportedCount}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {p.sellerName} · {p.county}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                      {formatKsh(p.priceKsh)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!p.id) return;
                          try {
                            await updateProduct(p.id, { featuredOnHome: !p.featuredOnHome });
                            showToast(
                              'success',
                              !p.featuredOnHome ? 'Pinned to Homepage' : 'Removed from Homepage pin'
                            );
                            await loadAdminData();
                          } catch (err) {
                            showToast('error', 'Update failed', formatFriendlyError(err));
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold ${
                          p.featuredOnHome
                            ? 'bg-[#e9f2ec] text-[#0E3A26] border border-[#1A6B3C]/40'
                            : 'border border-slate-300 text-slate-500'
                        }`}
                      >
                        <Star className="w-3 h-3" fill={p.featuredOnHome ? 'currentColor' : 'none'} />
                        {p.featuredOnHome ? 'On Home' : 'Pin'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs capitalize font-semibold">{p.status}</td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditAdminProduct(p)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="w-3 h-3" />
                        Edit
                      </button>
                      {p.status !== 'removed' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!p.id || !firebaseUser) return;
                            try {
                              await adminSetProductStatus(p.id, 'removed', firebaseUser.uid);
                              showToast('success', 'Listing removed from public marketplace');
                              await loadAdminData();
                            } catch (err) {
                              showToast('error', 'Action failed', formatFriendlyError(err));
                            }
                          }}
                          className="rounded border border-amber-300 px-2.5 py-1 text-xs font-medium text-amber-900"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!p.id || !firebaseUser) return;
                            try {
                              await adminSetProductStatus(p.id, 'available', firebaseUser.uid);
                              showToast('success', 'Listing restored');
                              await loadAdminData();
                            } catch (err) {
                              showToast('error', 'Restore failed', formatFriendlyError(err));
                            }
                          }}
                          className="rounded border border-emerald-300 px-2.5 py-1 text-xs font-medium text-emerald-900"
                        >
                          Restore
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'delete_product', item: p })}
                        className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {products.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-500">
                No produce listings found in Firestore. Click &ldquo;Post Produce Listing&rdquo;
                above to publish one.
              </div>
            )}
          </div>

          {/* Buyer Enquiries Oversight */}
          <div className="rounded-xl bg-white border border-[#dce4de] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#17201b]">
                  Marketplace Purchase Enquiries ({filteredEnquiries.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Read-only oversight of buyer-to-farmer produce enquiries and seller responses.
                </p>
              </div>
              <select
                aria-label="Filter enquiries by status"
                value={enquiryStatusFilter}
                onChange={(e) =>
                  setEnquiryStatusFilter(e.target.value as 'all' | Enquiry['status'])
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="responded">Responded</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            {filteredEnquiries.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No purchase enquiries match this status filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 px-3">Produce</th>
                      <th className="py-2.5 px-3">Buyer</th>
                      <th className="py-2.5 px-3">Seller</th>
                      <th className="py-2.5 px-3">Requested Qty</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredEnquiries.slice(0, 30).map((enq) => (
                      <tr key={enq.id}>
                        <td className="py-2.5 px-3 font-semibold text-[#17201b]">
                          {enq.productName}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {enq.buyerName}
                          <span className="block text-[11px] text-slate-400">
                            {enq.buyerContact}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{enq.sellerName}</td>
                        <td className="py-2.5 px-3 text-slate-700">{enq.requestedQuantity}</td>
                        <td className="py-2.5 px-3 capitalize font-semibold text-[#0E3A26]">
                          {enq.status}
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-slate-500">
                          {formatFirestoreDate(enq.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'media' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#17201b]">
                Supabase Media Library &amp; Audit
              </h2>
              <p className="text-xs text-slate-600">
                Inspect uploaded produce, profile, article, and consultation photos across Supabase
                buckets, check storage footprint, and delete orphaned or unwanted files.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {mediaStats.pendingIds.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({
                      kind: 'purge_pending_media',
                      assetIds: mediaStats.pendingIds,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Purge Pending ({Math.min(25, mediaStats.pendingIds.length)})
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadMediaLibrary()}
                disabled={mediaLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${mediaLoading ? 'animate-spin' : ''}`} />
                Refresh Media
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-white border border-[#dce4de] p-4">
              <div className="text-xs text-slate-500">Loaded Assets</div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                {mediaLoading ? '—' : mediaAssets.length}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#dce4de] p-4">
              <div className="text-xs text-slate-500">Active Linked</div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-800">
                {mediaLoading ? '—' : mediaStats.active}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#dce4de] p-4">
              <div className="text-xs text-slate-500">Pending / Replaced</div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-amber-800">
                {mediaLoading ? '—' : `${mediaStats.pending} / ${mediaStats.replaced}`}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#dce4de] p-4">
              <div className="text-xs text-slate-500">Storage Volume</div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#17201b]">
                {mediaLoading ? '—' : formatBytesToMb(mediaStats.totalBytes)}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white border border-[#dce4de] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={mediaSearch}
                onChange={(e) => setMediaSearch(e.target.value)}
                placeholder="Filter by filename, owner UID, entity..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select
              aria-label="Filter media by category"
              value={mediaCategoryFilter}
              onChange={(e) => setMediaCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="product">Marketplace Produce</option>
              <option value="article">Knowledge Guides</option>
              <option value="profile">User Profiles</option>
              <option value="consultation">Private Consultations</option>
            </select>
            <select
              aria-label="Filter media by status"
              value={mediaStatusFilter}
              onChange={(e) => setMediaStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="all">All Non-Deleted Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="replaced">Replaced</option>
            </select>
          </div>

          {mediaError ? (
            <div className="rounded-xl bg-white border border-red-200 p-6 text-center space-y-2">
              <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
              <div className="text-sm font-bold text-[#17201b]">Could Not Load Supabase Media</div>
              <p className="text-xs text-slate-600 max-w-lg mx-auto">{mediaError}</p>
            </div>
          ) : mediaLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-56 rounded-xl bg-white border border-[#dce4de] animate-pulse"
                />
              ))}
            </div>
          ) : filteredMediaAssets.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#dce4de] p-10 text-center text-xs text-slate-500">
              No Supabase media assets match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredMediaAssets.map((asset) => {
                const isPrivate = asset.bucket_id === 'mkulima-private-media';
                const previewSrc = asset.previewUrl || asset.public_url || '';
                return (
                  <div
                    key={asset.id}
                    className="rounded-xl bg-white border border-[#dce4de] overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[4/3] bg-slate-100 border-b border-[#dce4de]">
                        {previewSrc ? (
                          <SafeImage
                            src={previewSrc}
                            alt={asset.original_filename || asset.storage_path}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                            No preview
                          </div>
                        )}
                        {isPrivate && (
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded bg-slate-900/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                            <Lock className="w-3 h-3" />
                            Private
                          </span>
                        )}
                      </div>
                      <div className="p-3.5 space-y-1 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold capitalize text-[#1A6B3C]">
                            {asset.media_category}
                          </span>
                          <span
                            className={`font-semibold capitalize ${
                              asset.status === 'active'
                                ? 'text-emerald-800'
                                : asset.status === 'pending'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {asset.status}
                          </span>
                        </div>
                        <div className="font-semibold text-[#17201b] truncate">
                          {asset.original_filename || asset.storage_path.split('/').pop()}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Owner: {asset.owner_uid}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-tabular">
                          {formatBytesToMb(asset.size_bytes)} · {asset.mime_type}
                        </div>
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-[11px] text-slate-400 truncate max-w-[140px]">
                        {asset.entity_id ? `${asset.entity_type}: ${asset.entity_id}` : 'Unlinked'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'delete_media', asset })}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {mediaAuditLogs.length > 0 && (
            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-3">
                Recent Supabase Media Audit Logs
              </h3>
              <div className="divide-y divide-slate-100 text-xs">
                {mediaAuditLogs.slice(0, 20).map((log, idx) => (
                  <div key={log.id ?? idx} className="py-2 flex flex-wrap justify-between gap-2">
                    <span>
                      <strong className="text-[#0E3A26]">{log.action}</strong>{' '}
                      <span className="text-slate-500">· Actor: {log.actor_uid}</span>
                      {log.asset_id && (
                        <span className="text-slate-400"> · Asset: {log.asset_id}</span>
                      )}
                    </span>
                    <span className="font-mono-tabular text-slate-400">
                      {log.created_at ? new Date(log.created_at).toLocaleString('en-KE') : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'prices' && (
        <div className="space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#17201b]">
            Market Price Intelligence Administration
          </h2>

          <form
            onSubmit={(e) => void handleSaveMarketPrice(e)}
            className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-[#17201b]">
              {editingPrice ? `Edit Price: ${editingPrice.commodity}` : 'Add Verified Market Price'}
            </h3>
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
                  placeholder="e.g. 90kg bag"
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
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 mt-4">
                <input
                  type="checkbox"
                  checked={mpVerified}
                  onChange={(e) => setMpVerified(e.target.checked)}
                />
                Mark as Verified Official Price
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 mt-4">
                <input
                  type="checkbox"
                  checked={mpIsDemo}
                  onChange={(e) => setMpIsDemo(e.target.checked)}
                />
                Mark as Indicative Benchmark
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0E3A26] mt-4">
                <input
                  type="checkbox"
                  checked={mpFeatured}
                  onChange={(e) => setMpFeatured(e.target.checked)}
                />
                Feature on Public Homepage
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1A6B3C]"
              >
                <Plus className="w-4 h-4" />
                {editingPrice ? 'Update Price Record' : 'Add Price Record'}
              </button>
              {editingPrice && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPrice(null);
                    setMpIsDemo(false);
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="overflow-x-auto rounded-xl bg-white border border-[#dce4de]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Commodity</th>
                  <th className="py-3 px-4">County &amp; Market</th>
                  <th className="py-3 px-4 text-right">Price</th>
                  <th className="py-3 px-4">Homepage</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prices.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-semibold">
                      {m.commodity}{' '}
                      <span className="text-xs font-normal text-slate-500">({m.unit})</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {m.marketLocation}, {m.county}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-bold">
                      {formatKsh(m.priceKsh)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!m.id) return;
                          try {
                            await updateMarketPrice(m.id, { featuredOnHome: !m.featuredOnHome });
                            showToast(
                              'success',
                              !m.featuredOnHome ? 'Pinned to Homepage' : 'Unpinned from Homepage'
                            );
                            await loadAdminData();
                          } catch (err) {
                            showToast('error', 'Update failed', formatFriendlyError(err));
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold ${
                          m.featuredOnHome
                            ? 'bg-[#e9f2ec] text-[#0E3A26] border border-[#1A6B3C]/40'
                            : 'border border-slate-300 text-slate-500'
                        }`}
                      >
                        <Star className="w-3 h-3" fill={m.featuredOnHome ? 'currentColor' : 'none'} />
                        {m.featuredOnHome ? 'On Home' : 'Pin'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {m.verified ? (
                        <span className="text-emerald-800 font-semibold">Admin Verified</span>
                      ) : m.isDemo ? (
                        <span className="text-slate-700 font-medium">Indicative Benchmark</span>
                      ) : (
                        <span className="text-slate-600 font-medium">Admin Recorded</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPrice(m);
                          setMpCommodity(m.commodity);
                          setMpCategory(m.category);
                          setMpCounty(m.county);
                          setMpMarket(m.marketLocation);
                          setMpPrice(String(m.priceKsh));
                          setMpPrevPrice(String(m.previousPriceKsh ?? ''));
                          setMpUnit(m.unit);
                          setMpDate(m.recordedDate);
                          setMpSource(m.source);
                          setMpVerified(m.verified);
                          setMpIsDemo(Boolean(m.isDemo));
                          setMpFeatured(Boolean(m.featuredOnHome));
                        }}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ kind: 'delete_price', item: m })}
                        className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {prices.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-500">
                No market prices recorded yet. Use the form above to add verified county market prices.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'content' && (
        <div className="space-y-8">
          {/* Articles */}
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-[#17201b]">
              Agricultural Knowledge Centre Content
            </h2>
            <form
              onSubmit={(e) => void handleSaveArticle(e)}
              className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4"
            >
              <h3 className="text-base font-bold">
                {editingArticle ? `Edit Article: ${editingArticle.title}` : 'Publish Educational Guide'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={artTitle}
                    onChange={(e) => setArtTitle(e.target.value)}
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
                    placeholder="e.g. Seed Selection"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Summary *</label>
                  <input
                    type="text"
                    required
                    value={artSummary}
                    onChange={(e) => setArtSummary(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Article Content *
                </label>
                <textarea
                  rows={5}
                  required
                  value={artContent}
                  onChange={(e) => setArtContent(e.target.value)}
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
                label="Article Cover Image (Optional)"
                maxFiles={1}
                existingUrls={artExistingImageUrls}
                onChangeExistingUrls={setArtExistingImageUrls}
                pendingFiles={artImageFiles}
                onChangePendingFiles={setArtImageFiles}
                uploading={savingArticle}
                uploadProgress={artUploadProgress}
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
                  Feature on Public Homepage
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingArticle}
                  className="rounded-lg bg-[#0E3A26] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {savingArticle
                    ? 'Saving...'
                    : editingArticle
                    ? 'Save Article'
                    : 'Publish Article'}
                </button>
                {editingArticle && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingArticle(null);
                      setArtTitle('');
                      setArtTopic('');
                      setArtSummary('');
                      setArtContent('');
                      setArtSymptoms('');
                      setArtPrevention('');
                      setArtControl('');
                      setArtExistingImageUrls([]);
                      setArtImageFiles([]);
                    }}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="rounded-xl bg-white border border-[#dce4de] divide-y divide-slate-100">
              {articles.map((a) => (
                <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                      <span>
                        {a.section} · {a.topic}
                      </span>
                      <span
                        className={`font-semibold ${
                          a.published ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {a.published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#17201b]">{a.title}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!a.id) return;
                        try {
                          await updateArticle(a.id, { featuredOnHome: !a.featuredOnHome });
                          showToast(
                            'success',
                            !a.featuredOnHome ? 'Pinned to Homepage' : 'Unpinned from Homepage'
                          );
                          await loadAdminData();
                        } catch (err) {
                          showToast('error', 'Update failed', formatFriendlyError(err));
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                        a.featuredOnHome
                          ? 'bg-[#e9f2ec] text-[#0E3A26] border border-[#1A6B3C]/40'
                          : 'border border-slate-300 text-slate-500'
                      }`}
                    >
                      <Star className="w-3 h-3" fill={a.featuredOnHome ? 'currentColor' : 'none'} />
                      {a.featuredOnHome ? 'On Home' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!a.id) return;
                        try {
                          await updateArticle(a.id, { published: !a.published });
                          showToast('success', a.published ? 'Moved to Draft' : 'Published Live');
                          await loadAdminData();
                        } catch (err) {
                          showToast('error', 'Update failed', formatFriendlyError(err));
                        }
                      }}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      {a.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingArticle(a);
                        setArtTitle(a.title);
                        setArtSection(a.section);
                        setArtTopic(a.topic);
                        setArtSummary(a.summary);
                        setArtContent(a.content);
                        setArtSymptoms(a.symptoms || '');
                        setArtPrevention(a.prevention || '');
                        setArtControl(a.control || '');
                        setArtExistingImageUrls(a.imageUrl ? [a.imageUrl] : []);
                        setArtImageFiles([]);
                        setArtPublished(a.published);
                        setArtFeatured(Boolean(a.featuredOnHome));
                      }}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'delete_article', item: a })}
                      className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {articles.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500">
                  No Firestore articles published yet.
                </div>
              )}
            </div>
          </div>

          {/* Announcements */}
          <div className="space-y-4">
            <h3 className="font-display text-xl font-bold text-[#17201b] flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#1A6B3C]" />
              Platform Announcements &amp; Public Frontend Notices
            </h3>
            <form
              onSubmit={(e) => void handleCreateAnnouncement(e)}
              className="rounded-xl bg-white border border-[#dce4de] p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={annAudience}
                  onChange={(e) =>
                    setAnnAudience(e.target.value as 'all' | 'farmers' | 'buyers' | 'experts')
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="all">All Users &amp; Public Site</option>
                  <option value="farmers">Farmers</option>
                  <option value="buyers">Buyers</option>
                  <option value="experts">Experts</option>
                </select>
              </div>
              <textarea
                rows={2}
                required
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                placeholder="Write seasonal weather advisory, market notice, or platform update..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0E3A26]">
                  <input
                    type="checkbox"
                    checked={annFeatured}
                    onChange={(e) => setAnnFeatured(e.target.checked)}
                  />
                  Show on Public Homepage
                </label>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white"
                >
                  Publish Announcement
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {announcements.map((an) => (
                <div
                  key={an.id}
                  className="rounded-xl bg-white border border-[#dce4de] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-[#17201b]">
                      {an.title}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        ({an.audience} · {an.active ? 'Active' : 'Inactive'})
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{an.message}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!an.id) return;
                        try {
                          await updateAnnouncement(an.id, { featuredOnHome: !an.featuredOnHome });
                          await loadAdminData();
                        } catch (err) {
                          showToast('error', 'Update failed', formatFriendlyError(err));
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold ${
                        an.featuredOnHome
                          ? 'bg-[#e9f2ec] text-[#0E3A26] border border-[#1A6B3C]/40'
                          : 'border border-slate-300 text-slate-500'
                      }`}
                    >
                      <Star className="w-3 h-3" fill={an.featuredOnHome ? 'currentColor' : 'none'} />
                      {an.featuredOnHome ? 'On Home' : 'Pin'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!an.id) return;
                        try {
                          await updateAnnouncement(an.id, { active: !an.active });
                          await loadAdminData();
                        } catch (err) {
                          showToast('error', 'Update failed', formatFriendlyError(err));
                        }
                      }}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      {an.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ kind: 'delete_announcement', item: an })}
                      aria-label={`Delete announcement ${an.title}`}
                      className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'consultations' && (
        <div className="space-y-5">
          <h2 className="font-display text-2xl font-bold text-[#17201b]">
            Consultation Oversight &amp; Assignment
          </h2>
          <div className="space-y-3">
            {consultations.map((c) => (
              <div
                key={c.id}
                className="rounded-xl bg-white border border-[#dce4de] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-slate-500">
                    {c.topic} · {c.farmerName} ({c.county}) · Status:{' '}
                    <strong className="text-[#0E3A26]">{c.status}</strong>
                  </div>
                  <div className="text-base font-bold text-[#17201b] mt-0.5">{c.title}</div>
                  <p className="text-xs text-slate-600 mt-1">{c.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    aria-label="Assign expert"
                    value={c.assignedExpertId || ''}
                    onChange={async (e) => {
                      if (!c.id) return;
                      try {
                        const exp = verifiedExpertsList.find((x) => x.uid === e.target.value);
                        await updateConsultationStatus(
                          c.id,
                          {
                            status: exp ? 'Assigned' : c.status,
                            assignedExpertId: exp?.uid || undefined,
                            assignedExpertName: exp?.fullName || undefined,
                          },
                          c.farmerId,
                          c.title
                        );
                        showToast('success', 'Consultation assignment updated');
                        await loadAdminData();
                      } catch (err) {
                        showToast('error', 'Assignment failed', formatFriendlyError(err));
                      }
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                  >
                    <option value="">Assign Verified Expert...</option>
                    {verifiedExpertsList.map((ex) => (
                      <option key={ex.uid} value={ex.uid}>
                        {ex.fullName} ({ex.specialty})
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Update status"
                    value={c.status}
                    onChange={async (e) => {
                      if (!c.id) return;
                      try {
                        await updateConsultationStatus(
                          c.id,
                          { status: e.target.value as ConsultationStatus },
                          c.farmerId,
                          c.title
                        );
                        showToast('success', 'Consultation status updated');
                        await loadAdminData();
                      } catch (err) {
                        showToast('error', 'Status update failed', formatFriendlyError(err));
                      }
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                  >
                    {(['Pending', 'Assigned', 'In Progress', 'Answered', 'Closed'] as const).map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
            ))}
            {consultations.length === 0 && (
              <div className="rounded-xl bg-white border border-[#dce4de] p-8 text-center text-xs text-slate-500">
                No consultations recorded yet.
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="space-y-6">
          <h2 className="font-display text-2xl font-bold text-[#17201b]">
            Administrative Reports &amp; CSV Export
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                key: 'users' as const,
                title: 'User Registration Report',
                count: `${users.length} users`,
              },
              {
                key: 'listings' as const,
                title: 'Produce Listings Report',
                count: `${products.length} listings`,
              },
              {
                key: 'enquiries' as const,
                title: 'Marketplace Activity & Enquiries',
                count: `${enquiries.length} enquiries`,
              },
              {
                key: 'consultations' as const,
                title: 'Expert Consultation Report',
                count: `${consultations.length} consultations`,
              },
              {
                key: 'prices' as const,
                title: 'Agricultural Market Prices Report',
                count: `${prices.length} records`,
              },
            ].map((rep) => (
              <div
                key={rep.key}
                className="rounded-xl bg-white border border-[#dce4de] p-5 flex flex-col justify-between"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#17201b]">{rep.title}</h3>
                  <p className="text-xs font-mono-tabular text-slate-500 mt-1">{rep.count}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void exportReportCsv(rep.key)}
                  className="mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-white border border-[#dce4de] p-5">
            <h3 className="text-sm font-bold text-[#17201b] mb-3">Recent Activity Logs</h3>
            {activityLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No administrative audit entries yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {activityLogs.slice(0, 12).map((log) => (
                  <div key={log.id} className="py-2 flex justify-between gap-2">
                    <span>
                      <strong>{log.action}</strong>{' '}
                      {log.details && <span className="text-slate-600">— {log.details}</span>}
                    </span>
                    <span className="text-slate-400 shrink-0">
                      {formatFirestoreDate(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inspected User Modal */}
      {inspectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white border border-[#dce4de] p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-[#17201b]">User Profile Details</h3>
              <button
                type="button"
                onClick={() => setInspectedUser(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-semibold">{inspectedUser.fullName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-semibold">{inspectedUser.email}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-semibold">{inspectedUser.phone}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Role</dt>
                <dd className="font-semibold capitalize">{inspectedUser.role}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">County</dt>
                <dd className="font-semibold">{inspectedUser.county}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Status</dt>
                <dd className="font-semibold capitalize">{inspectedUser.status}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'delete_product'
            ? 'Delete Produce Listing?'
            : confirmAction?.kind === 'delete_price'
            ? 'Delete Market Price Record?'
            : confirmAction?.kind === 'delete_article'
            ? 'Delete Knowledge Guide?'
            : confirmAction?.kind === 'delete_announcement'
            ? 'Delete Announcement?'
            : confirmAction?.kind === 'delete_media'
            ? 'Delete Media Asset?'
            : 'Purge Pending Media Uploads?'
        }
        message={
          confirmAction?.kind === 'delete_product'
            ? `Permanently delete "${confirmAction.item.name}" and its uploaded Supabase photos? This cannot be undone.`
            : confirmAction?.kind === 'delete_price'
            ? `Delete market price entry for "${confirmAction.item.commodity}" (${confirmAction.item.county})?`
            : confirmAction?.kind === 'delete_article'
            ? `Permanently delete "${confirmAction.item.title}" and its cover photo?`
            : confirmAction?.kind === 'delete_announcement'
            ? `Delete announcement "${confirmAction.item.title}"?`
            : confirmAction?.kind === 'delete_media'
            ? `Permanently delete "${confirmAction.asset.original_filename || confirmAction.asset.storage_path}" from Supabase Storage?`
            : `Delete ${Math.min(25, confirmAction?.assetIds.length ?? 0)} unlinked pending upload(s) from Supabase Storage?`
        }
        confirmLabel="Confirm Delete"
        destructive
        busy={confirmBusy}
        onConfirm={() => void executeConfirmedAction()}
        onCancel={() => setConfirmAction(null)}
      />
    </DashboardLayout>
  );
};
