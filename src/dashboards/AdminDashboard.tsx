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
  BarChart3,
  BookOpen,
  Download,
  ExternalLink,
  FileText,
  Globe,
  LineChart,
  Megaphone,
  MessageSquare,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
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
import { uploadImageToStorage } from '../services/storageService';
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
  ReportItem,
  SiteFrontendConfig,
  UserAccount,
} from '../types';
import { PRESET_PRODUCE_IMAGES } from '../utils/assets';
import { downloadCsv, formatFirestoreDate, formatKsh, toJsDate } from '../utils/formatters';
import { formatFriendlyError } from '../firebase/errors';
import { FrontendPublisherTab } from '../components/admin/FrontendPublisherTab';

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

  // Admin Produce Post Form
  const [showAdminProductForm, setShowAdminProductForm] = useState(false);
  const [admProdName, setAdmProdName] = useState('');
  const [admProdCat, setAdmProdCat] = useState(PRODUCE_CATEGORIES[0]);
  const [admProdQty, setAdmProdQty] = useState('');
  const [admProdUnit, setAdmProdUnit] = useState(MEASUREMENT_UNITS[1]);
  const [admProdPrice, setAdmProdPrice] = useState('');
  const [admProdCounty, setAdmProdCounty] = useState('Nakuru');
  const [admProdLocation, setAdmProdLocation] = useState('');
  const [admProdDesc, setAdmProdDesc] = useState('');
  const [admProdImgPreset, setAdmProdImgPreset] = useState(PRESET_PRODUCE_IMAGES[0].url);
  const [admProdFiles, setAdmProdFiles] = useState<File[]>([]);
  const [admProdFeatured, setAdmProdFeatured] = useState(true);
  const [savingAdmProd, setSavingAdmProd] = useState(false);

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
  const [artPublished, setArtPublished] = useState(true);
  const [artFeatured, setArtFeatured] = useState(true);

  // Announcement Form
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'farmers' | 'buyers' | 'experts'>('all');
  const [annFeatured, setAnnFeatured] = useState(true);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [u, ex, p, e, mp, ar, co, an, rp, logs, cfg] = await Promise.all([
        listAllUsersAdmin().catch(() => []),
        listAllExpertsAdmin().catch(() => []),
        listAllProductsAdmin().catch(() => []),
        listAllEnquiriesAdmin().catch(() => []),
        listMarketPrices().catch(() => []),
        listAllArticlesAdmin().catch(() => []),
        listExpertConsultations().catch(() => []),
        listAllAnnouncementsAdmin().catch(() => []),
        listAllReportsAdmin().catch(() => []),
        listActivityLogsAdmin().catch(() => []),
        getSiteFrontendConfig().catch(() => DEFAULT_SITE_FRONTEND_CONFIG),
      ]);
      setUsers(u);
      setExperts(ex);
      setProducts(p);
      setEnquiries(e);
      setPrices(mp);
      setArticles(ar);
      setConsultations(co);
      setAnnouncements(an);
      setReports(rp);
      setActivityLogs(logs);
      setSiteConfig(cfg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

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
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.category, (map.get(p.category) || 0) + 1);
    }
    const entries = Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return {
      labels: entries.map(([k]) => k),
      datasets: [
        {
          label: 'Listings by Produce Category',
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
    const sorted = [...prices].sort((a, b) => a.recordedDate.localeCompare(b.recordedDate)).slice(-12);
    return {
      labels: sorted.map((p) => `${p.recordedDate} · ${p.commodity}`),
      datasets: [
        {
          label: 'Recorded Market Price (KSh)',
          data: sorted.map((p) => p.priceKsh),
          borderColor: '#1A6B3C',
          backgroundColor: 'rgba(132, 204, 22, 0.25)',
          tension: 0.25,
        },
      ],
    };
  }, [prices]);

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

  const handleAdminCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const qty = Number(admProdQty);
    const price = Number(admProdPrice);
    if (!admProdName.trim() || qty <= 0 || price <= 0 || admProdDesc.trim().length < 10) {
      showToast('error', 'Enter produce name, positive quantity/price, and 10+ char description');
      return;
    }
    setSavingAdmProd(true);
    try {
      const imageUrls: string[] = [];
      for (const file of admProdFiles.slice(0, 5)) {
        const uploaded = await uploadImageToStorage('products', firebaseUser.uid, file);
        imageUrls.push(uploaded);
      }
      if (imageUrls.length === 0 && admProdImgPreset) {
        imageUrls.push(admProdImgPreset);
      }
      await createProduct({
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
      setAdmProdName('');
      setAdmProdQty('');
      setAdmProdPrice('');
      setAdmProdLocation('');
      setAdmProdDesc('');
      setAdmProdFiles([]);
      setShowAdminProductForm(false);
      showToast('success', 'Produce listing posted to marketplace');
      await loadAdminData();
    } catch (err) {
      showToast('error', 'Could not post produce listing', formatFriendlyError(err));
    } finally {
      setSavingAdmProd(false);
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
          isDemo: false,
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
          isDemo: false,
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
      await loadAdminData();
    } catch (err) {
      showToast('error', 'Price save failed', formatFriendlyError(err));
    }
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (artTitle.trim().length < 5 || artContent.trim().length < 30 || artSummary.trim().length < 10) {
      showToast('error', 'Provide a title (5+ chars), summary (10+ chars), and article body (30+ chars)');
      return;
    }
    try {
      const readTime = Math.max(2, Math.round(artContent.trim().split(/\s+/).length / 150));
      if (editingArticle?.id) {
        await updateArticle(editingArticle.id, {
          title: artTitle.trim(),
          section: artSection,
          topic: artTopic.trim(),
          summary: artSummary.trim(),
          content: artContent.trim(),
          symptoms: artSymptoms.trim() || undefined,
          prevention: artPrevention.trim() || undefined,
          control: artControl.trim() || undefined,
          published: artPublished,
          featuredOnHome: artFeatured,
          readTimeMinutes: readTime,
        });
        showToast('success', 'Article updated');
      } else {
        await createArticle({
          title: artTitle.trim(),
          section: artSection,
          topic: artTopic.trim(),
          summary: artSummary.trim(),
          content: artContent.trim(),
          symptoms: artSymptoms.trim() || undefined,
          prevention: artPrevention.trim() || undefined,
          control: artControl.trim() || undefined,
          authorId: firebaseUser.uid,
          authorName: userAccount?.fullName || 'Mkulima Smart Admin',
          published: artPublished,
          featuredOnHome: artFeatured,
          readTimeMinutes: readTime,
        });
        showToast('success', artPublished ? 'Article published' : 'Article saved as draft');
      }
      setEditingArticle(null);
      setArtTitle('');
      setArtTopic('');
      setArtSummary('');
      setArtContent('');
      setArtSymptoms('');
      setArtPrevention('');
      setArtControl('');
      await loadAdminData();
    } catch (err) {
      showToast('error', 'Article save failed', formatFriendlyError(err));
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

  return (
    <DashboardLayout
      title="Administrator Console"
      subtitle="Platform Operations, Analytics & Governance"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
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
                        await verifyExpertProfile(ex.uid, !ex.verified, firebaseUser.uid);
                        showToast(
                          'success',
                          ex.verified ? 'Expert verification revoked' : 'Expert verified'
                        );
                        await loadAdminData();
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
                            const next = u.status === 'active' ? 'suspended' : 'active';
                            await toggleUserAccountStatus(u.uid, next, firebaseUser.uid);
                            showToast('success', `User ${next}`);
                            await loadAdminData();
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
              onClick={() => setShowAdminProductForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
            >
              <Plus className="w-4 h-4" />
              {showAdminProductForm ? 'Close Form' : 'Post Produce Listing'}
            </button>
          </div>

          {showAdminProductForm && (
            <form
              onSubmit={(e) => void handleAdminCreateProduct(e)}
              className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4"
            >
              <h3 className="text-base font-bold text-[#17201b]">Post Produce Listing to Frontend</h3>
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
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cover Photo Preset
                  </label>
                  <select
                    value={admProdImgPreset}
                    onChange={(e) => setAdmProdImgPreset(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {PRESET_PRODUCE_IMAGES.map((img) => (
                      <option key={img.url} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Or Upload Custom Photos
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                    <Upload className="w-4 h-4 text-[#1A6B3C]" />
                    <span className="truncate">
                      {admProdFiles.length > 0 ? `${admProdFiles.length} chosen` : 'Choose photos'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => setAdmProdFiles(Array.from(e.target.files || []).slice(0, 5))}
                    />
                  </label>
                </div>
              </div>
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
                  {savingAdmProd ? 'Publishing...' : 'Publish Listing'}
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
                        await resolveReport(r.id!, 'resolved');
                        showToast('success', 'Report resolved');
                        await loadAdminData();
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
                      <div className="font-semibold text-[#17201b]">{p.name}</div>
                      <div className="text-xs text-slate-500">
                        {p.category} · Flags: {p.reportedCount}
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
                          await updateProduct(p.id, { featuredOnHome: !p.featuredOnHome });
                          showToast(
                            'success',
                            !p.featuredOnHome ? 'Pinned to Homepage' : 'Removed from Homepage pin'
                          );
                          await loadAdminData();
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
                      {p.status !== 'removed' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!p.id || !firebaseUser) return;
                            await adminSetProductStatus(p.id, 'removed', firebaseUser.uid);
                            showToast('success', 'Listing removed from public marketplace');
                            await loadAdminData();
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
                            await adminSetProductStatus(p.id, 'available', firebaseUser.uid);
                            showToast('success', 'Listing restored');
                            await loadAdminData();
                          }}
                          className="rounded border border-emerald-300 px-2.5 py-1 text-xs font-medium text-emerald-900"
                        >
                          Restore
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          if (!p.id) return;
                          await deleteProduct(p.id);
                          showToast('success', 'Listing permanently deleted');
                          await loadAdminData();
                        }}
                        className="rounded border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700"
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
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
                  onClick={() => setEditingPrice(null)}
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
                          await updateMarketPrice(m.id, { featuredOnHome: !m.featuredOnHome });
                          showToast(
                            'success',
                            !m.featuredOnHome ? 'Pinned to Homepage' : 'Unpinned from Homepage'
                          );
                          await loadAdminData();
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
                        <span className="text-emerald-800 font-semibold">Verified</span>
                      ) : (
                        <span className="text-amber-800">Unverified</span>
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
                          setMpFeatured(Boolean(m.featuredOnHome));
                        }}
                        className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!m.id) return;
                          await deleteMarketPrice(m.id);
                          showToast('success', 'Price record deleted');
                          await loadAdminData();
                        }}
                        className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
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
                  className="rounded-lg bg-[#0E3A26] px-5 py-2 text-sm font-semibold text-white"
                >
                  {editingArticle ? 'Save Article' : 'Publish Article'}
                </button>
                {editingArticle && (
                  <button
                    type="button"
                    onClick={() => setEditingArticle(null)}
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
                        await updateArticle(a.id, { featuredOnHome: !a.featuredOnHome });
                        showToast(
                          'success',
                          !a.featuredOnHome ? 'Pinned to Homepage' : 'Unpinned from Homepage'
                        );
                        await loadAdminData();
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
                        await updateArticle(a.id, { published: !a.published });
                        showToast('success', a.published ? 'Moved to Draft' : 'Published Live');
                        await loadAdminData();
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
                        setArtPublished(a.published);
                        setArtFeatured(Boolean(a.featuredOnHome));
                      }}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!a.id) return;
                        await deleteArticle(a.id);
                        showToast('success', 'Article deleted');
                        await loadAdminData();
                      }}
                      className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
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
                        await updateAnnouncement(an.id, { featuredOnHome: !an.featuredOnHome });
                        await loadAdminData();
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
                        await updateAnnouncement(an.id, { active: !an.active });
                        await loadAdminData();
                      }}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      {an.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!an.id) return;
                        await deleteAnnouncement(an.id);
                        await loadAdminData();
                      }}
                      className="rounded border border-red-200 px-2 py-1 text-xs text-red-700"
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
                      await updateConsultationStatus(
                        c.id,
                        { status: e.target.value as ConsultationStatus },
                        c.farmerId,
                        c.title
                      );
                      showToast('success', 'Consultation status updated');
                      await loadAdminData();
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
    </DashboardLayout>
  );
};
