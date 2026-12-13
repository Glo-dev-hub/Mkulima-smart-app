import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  BookOpen,
  CheckCircle2,
  Edit3,
  LayoutDashboard,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Trash2,
} from 'lucide-react';
import { DashboardLayout, SidebarNavItem } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createProduct,
  deleteProduct,
  listActiveAnnouncements,
  listFarmerConsultations,
  listFarmerProducts,
  listMarketPrices,
  listSellerEnquiries,
  listUserNotifications,
  markNotificationRead,
  replyToEnquiry,
  saveFarmerProfile,
  updateProduct,
  updateUserAccount,
} from '../services/firestoreService';
import {
  MediaUploadProgress,
  confirmUploadedAssets,
  deleteMediaByUrls,
  rollbackUploadedAssets,
  uploadImageToSupabase,
  uploadMultipleImagesToSupabase,
} from '../services/supabaseMediaService';
import {
  Announcement,
  Consultation,
  Enquiry,
  FARMING_CATEGORIES,
  KENYA_COUNTIES,
  MarketPrice,
  MEASUREMENT_UNITS,
  NotificationItem,
  PRODUCE_CATEGORIES,
  Product,
  ProductStatus,
} from '../types';
import { formatFirestoreDate, formatKsh, sanitizeImageUrl } from '../utils/formatters';
import { formatFriendlyError } from '../firebase/errors';
import { SafeImage } from '../components/SafeImage';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ImageUploader } from '../components/ImageUploader';
import { getFallbackImageForCategory } from '../utils/assets';
import {
  mergeWithBaselineAnnouncements,
  mergeWithBaselinePrices,
} from '../data/kenyanPresentationCatalog';
import { KENYAN_AGRI_REFERENCE_GUIDES } from '../data/kenyanAgriGuides';

export const FarmerDashboard: React.FC = () => {
  const {
    firebaseUser,
    userAccount,
    farmerProfile,
    refreshProfile,
    deleteAccount,
  } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [marketPrices, setMarketPrices] = useState<MarketPrice[]>([]);

  // Listing search/filter/pagination
  const [searchListing, setSearchListing] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductStatus>('all');
  const [visibleCount, setVisibleCount] = useState(6);

  // Create / Edit Product Form
  const [showListingForm, setShowListingForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState(PRODUCE_CATEGORIES[0]);
  const [pQuantity, setPQuantity] = useState('');
  const [pUnit, setPUnit] = useState(MEASUREMENT_UNITS[0]);
  const [pPrice, setPPrice] = useState('');
  const [pCounty, setPCounty] = useState(userAccount?.county || 'Nakuru');
  const [pLocation, setPLocation] = useState(userAccount?.subCounty || '');
  const [pDesc, setPDesc] = useState('');
  const [pStatus, setPStatus] = useState<ProductStatus>('available');
  const [pExistingUrls, setPExistingUrls] = useState<string[]>([]);
  const [pFiles, setPFiles] = useState<File[]>([]);
  const [pUploadProgress, setPUploadProgress] = useState<MediaUploadProgress | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  // Delete dialogs
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteAcctOpen, setDeleteAcctOpen] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);

  // Enquiry reply
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  // Profile form
  const [profName, setProfName] = useState(farmerProfile?.fullName || userAccount?.fullName || '');
  const [profPhone, setProfPhone] = useState(farmerProfile?.phone || userAccount?.phone || '');
  const [profCounty, setProfCounty] = useState(farmerProfile?.county || userAccount?.county || 'Nakuru');
  const [profSubCounty, setProfSubCounty] = useState(farmerProfile?.subCounty || userAccount?.subCounty || '');
  const [profCategory, setProfCategory] = useState(farmerProfile?.farmingCategory || FARMING_CATEGORIES[0]);
  const [profSize, setProfSize] = useState(String(farmerProfile?.farmSizeAcres ?? 2));
  const [profBio, setProfBio] = useState(farmerProfile?.bio || '');
  const [profPhotoUrls, setProfPhotoUrls] = useState<string[]>(() => {
    const initial = farmerProfile?.photoUrl || userAccount?.photoUrl || '';
    return initial ? [initial] : [];
  });
  const [profPhotoFiles, setProfPhotoFiles] = useState<File[]>([]);
  const [profUploadProgress, setProfUploadProgress] = useState<MediaUploadProgress | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setLoadError(null);
    try {
      const results = await Promise.allSettled([
        listFarmerProducts(firebaseUser.uid),
        listSellerEnquiries(firebaseUser.uid),
        listFarmerConsultations(firebaseUser.uid),
        listUserNotifications(firebaseUser.uid),
        listActiveAnnouncements(),
        listMarketPrices(),
      ]);
      const [prodRes, enqRes, conRes, notifRes, annRes, priceRes] = results;
      setProducts(prodRes.status === 'fulfilled' ? prodRes.value : []);
      setEnquiries(enqRes.status === 'fulfilled' ? enqRes.value : []);
      setConsultations(conRes.status === 'fulfilled' ? conRes.value : []);
      setNotifications(notifRes.status === 'fulfilled' ? notifRes.value : []);
      setAnnouncements(
        mergeWithBaselineAnnouncements(annRes.status === 'fulfilled' ? annRes.value : [])
      );
      setMarketPrices(
        mergeWithBaselinePrices(priceRes.status === 'fulfilled' ? priceRes.value : [])
      );
      if (results.some((r) => r.status === 'rejected')) {
        setLoadError('Some workspace data could not be loaded. Check your connection and retry.');
      }
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (farmerProfile) {
      setProfName(farmerProfile.fullName);
      setProfPhone(farmerProfile.phone);
      setProfCounty(farmerProfile.county);
      setProfSubCounty(farmerProfile.subCounty);
      setProfCategory(farmerProfile.farmingCategory);
      setProfSize(String(farmerProfile.farmSizeAcres ?? 1));
      setProfBio(farmerProfile.bio || '');
      const photo = farmerProfile.photoUrl || userAccount?.photoUrl || '';
      setProfPhotoUrls(photo ? [photo] : []);
      setProfPhotoFiles([]);
    } else if (userAccount) {
      setProfName(userAccount.fullName);
      setProfPhone(userAccount.phone);
      setProfCounty(userAccount.county);
      setProfSubCounty(userAccount.subCounty || '');
      const photo = userAccount.photoUrl || '';
      setProfPhotoUrls(photo ? [photo] : []);
      setProfPhotoFiles([]);
    }
  }, [farmerProfile, userAccount]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const activeListingsCount = useMemo(
    () => products.filter((p) => p.status === 'available').length,
    [products]
  );

  const profileCompletion = useMemo(() => {
    const checks = [
      Boolean(profName),
      Boolean(profPhone),
      Boolean(profCounty),
      Boolean(profSubCounty),
      Boolean(profCategory),
      Boolean(profBio || farmerProfile?.photoUrl || userAccount?.photoUrl),
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [profName, profPhone, profCounty, profSubCounty, profCategory, profBio, farmerProfile, userAccount]);

  const filteredProducts = useMemo(() => {
    const q = searchListing.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, searchListing, statusFilter]);

  const openNewListing = () => {
    setEditingProduct(null);
    setPName('');
    setPCategory(PRODUCE_CATEGORIES[0]);
    setPQuantity('');
    setPUnit(MEASUREMENT_UNITS[0]);
    setPPrice('');
    setPCounty(profCounty || 'Nakuru');
    setPLocation(profSubCounty || '');
    setPDesc('');
    setPStatus('available');
    setPExistingUrls([]);
    setPFiles([]);
    setShowListingForm(true);
    setActiveTab('listings');
  };

  const openEditListing = (prod: Product) => {
    setEditingProduct(prod);
    setPName(prod.name);
    setPCategory(prod.category);
    setPQuantity(String(prod.quantity));
    setPUnit(prod.unit);
    setPPrice(String(prod.priceKsh));
    setPCounty(prod.county);
    setPLocation(prod.location);
    setPDesc(prod.description);
    setPStatus(prod.status);
    setPExistingUrls(prod.imageUrls || []);
    setPFiles([]);
    setShowListingForm(true);
    setActiveTab('listings');
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const qty = Number(pQuantity);
    const price = Number(pPrice);
    if (!pName.trim() || qty <= 0 || price <= 0 || pDesc.trim().length < 10) {
      showToast('error', 'Check form fields', 'Provide valid quantity, price in KSh, and description (min 10 characters).');
      return;
    }

    setSavingProduct(true);
    setPUploadProgress(null);
    const uploadedAssetIds: string[] = [];
    try {
      const uploaded = await uploadMultipleImagesToSupabase(
        'product',
        pFiles.slice(0, Math.max(0, 5 - pExistingUrls.length)),
        setPUploadProgress,
        { entityId: editingProduct?.id }
      );
      uploadedAssetIds.push(...uploaded.map((u) => u.assetId));
      const finalImageUrls = [...pExistingUrls, ...uploaded.map((u) => u.canonicalUrl)].slice(0, 5);

      let targetProductId = editingProduct?.id || '';
      let replacedUrls: string[] = [];

      if (editingProduct?.id) {
        replacedUrls = (editingProduct.imageUrls || []).filter(
          (url) => !finalImageUrls.includes(url)
        );
        await updateProduct(editingProduct.id, {
          name: pName.trim(),
          category: pCategory,
          quantity: qty,
          unit: pUnit,
          priceKsh: price,
          county: pCounty,
          location: pLocation.trim(),
          description: pDesc.trim(),
          status: pStatus,
          imageUrls: finalImageUrls,
        });
        showToast('success', 'Listing updated');
      } else {
        targetProductId = await createProduct({
          sellerId: firebaseUser.uid,
          sellerName: profName || userAccount?.fullName || 'Farmer',
          name: pName.trim(),
          category: pCategory,
          quantity: qty,
          unit: pUnit,
          priceKsh: price,
          county: pCounty,
          location: pLocation.trim(),
          description: pDesc.trim(),
          imageUrls: finalImageUrls,
        });
        showToast('success', 'Produce listing published');
      }

      if (targetProductId && (uploadedAssetIds.length > 0 || replacedUrls.length > 0)) {
        await confirmUploadedAssets({
          assetIds: uploadedAssetIds,
          entityType: 'product',
          entityId: targetProductId,
          replacedUrls,
        });
      }

      setShowListingForm(false);
      setEditingProduct(null);
      setPExistingUrls([]);
      setPFiles([]);
      await loadDashboard();
    } catch (err) {
      if (uploadedAssetIds.length > 0) {
        await rollbackUploadedAssets(uploadedAssetIds);
      }
      showToast('error', 'Failed to save listing', formatFriendlyError(err));
    } finally {
      setSavingProduct(false);
      setPUploadProgress(null);
    }
  };

  const handleMarkSold = async (prod: Product) => {
    if (!prod.id) return;
    try {
      await updateProduct(prod.id, { status: 'sold' });
      showToast('success', 'Listing marked as Sold');
      await loadDashboard();
    } catch (err) {
      showToast('error', 'Update failed', formatFriendlyError(err));
    }
  };

  const confirmDeleteListing = async () => {
    if (!deleteTarget?.id) return;
    setBusyDelete(true);
    const urlsToDelete = deleteTarget.imageUrls || [];
    try {
      await deleteProduct(deleteTarget.id);
      await deleteMediaByUrls(urlsToDelete);
      setDeleteTarget(null);
      showToast('success', 'Listing deleted');
      await loadDashboard();
    } catch (err) {
      showToast('error', 'Delete failed', formatFriendlyError(err));
    } finally {
      setBusyDelete(false);
    }
  };

  const handleSendEnquiryReply = async (enq: Enquiry) => {
    if (!enq.id) return;
    const text = (replyMap[enq.id] || '').trim();
    if (text.length < 2) {
      showToast('error', 'Enter a reply message first');
      return;
    }
    try {
      await replyToEnquiry(enq.id, enq.buyerId, enq.productName, text);
      setReplyMap((prev) => ({ ...prev, [enq.id!]: '' }));
      showToast('success', 'Reply sent to buyer');
      await loadDashboard();
    } catch (err) {
      showToast('error', 'Reply failed', formatFriendlyError(err));
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingProfile(true);
    setProfUploadProgress(null);
    const uploadedAssetIds: string[] = [];
    const previousPhotoUrl = farmerProfile?.photoUrl || userAccount?.photoUrl || '';
    try {
      let nextPhotoUrl = profPhotoUrls[0] || '';
      if (profPhotoFiles.length > 0) {
        const file = profPhotoFiles[0];
        const uploaded = await uploadImageToSupabase(
          'profile',
          file,
          (percent) =>
            setProfUploadProgress({
              fileIndex: 0,
              totalFiles: 1,
              fileName: file.name,
              percent,
            }),
          { entityId: firebaseUser.uid }
        );
        nextPhotoUrl = uploaded.canonicalUrl;
        uploadedAssetIds.push(uploaded.assetId);
      }

      await updateUserAccount(firebaseUser.uid, {
        fullName: profName.trim(),
        phone: profPhone.trim(),
        county: profCounty,
        subCounty: profSubCounty.trim(),
        photoUrl: nextPhotoUrl,
        profileCompleted: true,
      });
      await saveFarmerProfile(
        firebaseUser.uid,
        {
          fullName: profName.trim(),
          phone: profPhone.trim(),
          county: profCounty,
          subCounty: profSubCounty.trim(),
          farmingCategory: profCategory,
          farmSizeAcres: Number(profSize) || 1,
          photoUrl: nextPhotoUrl,
          bio: profBio.trim() || undefined,
        },
        Boolean(farmerProfile)
      );

      const replacedUrls =
        previousPhotoUrl && previousPhotoUrl !== nextPhotoUrl ? [previousPhotoUrl] : [];
      if (uploadedAssetIds.length > 0 || replacedUrls.length > 0) {
        await confirmUploadedAssets({
          assetIds: uploadedAssetIds,
          entityType: 'user_profile',
          entityId: firebaseUser.uid,
          replacedUrls,
        });
      }

      setProfPhotoUrls(nextPhotoUrl ? [nextPhotoUrl] : []);
      setProfPhotoFiles([]);
      await refreshProfile();
      showToast('success', 'Farmer profile updated');
    } catch (err) {
      if (uploadedAssetIds.length > 0) {
        await rollbackUploadedAssets(uploadedAssetIds);
      }
      showToast('error', 'Profile update failed', formatFriendlyError(err));
    } finally {
      setSavingProfile(false);
      setProfUploadProgress(null);
    }
  };

  const handleDeleteAccount = async () => {
    setBusyDelete(true);
    try {
      await deleteAccount();
      showToast('success', 'Account deleted');
    } catch (err) {
      showToast('error', 'Account deletion failed', formatFriendlyError(err));
    } finally {
      setBusyDelete(false);
      setDeleteAcctOpen(false);
    }
  };

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'listings',
      label: 'My Listings',
      icon: <Package className="w-4 h-4" />,
      badge: products.length,
    },
    {
      id: 'enquiries',
      label: 'Buyer Enquiries',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: enquiries.filter((e) => e.status === 'pending').length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadCount,
    },
    { id: 'profile', label: 'Profile Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <DashboardLayout
      title={`Welcome, ${profName || 'Farmer'}`}
      subtitle={`${profCounty} County · Farmer Workspace`}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {loadError && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0E3A26] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Listings', value: products.length },
              { label: 'Active Listings', value: activeListingsCount },
              { label: 'Enquiries Received', value: enquiries.length },
              { label: 'Consultations', value: consultations.length },
              { label: 'Unread Alerts', value: unreadCount },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl bg-white border border-[#dce4de] p-4"
              >
                <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
                <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                  {loading ? '—' : kpi.value}
                </div>
              </div>
            ))}
          </div>

          {/* Profile Completion + Quick Actions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl bg-white border border-[#dce4de] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#17201b]">Quick Actions</h2>
                <span className="font-mono-tabular text-xs font-semibold text-[#1A6B3C]">
                  Profile {profileCompletion}% complete
                </span>
              </div>
              <progress
                value={profileCompletion}
                max={100}
                aria-label="Profile completion"
                className="w-full h-2 rounded-full overflow-hidden accent-[#1A6B3C]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <button
                  type="button"
                  onClick={openNewListing}
                  className="flex items-center justify-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
                >
                  <Plus className="w-4 h-4" />
                  New Produce Listing
                </button>
                <Link
                  to="/consultations"
                  className="flex items-center justify-center gap-2 rounded-lg border border-[#0E3A26] px-4 py-2.5 text-xs font-semibold text-[#0E3A26] hover:bg-[#e9f2ec]"
                >
                  <MessageSquare className="w-4 h-4" />
                  Consult an Expert
                </Link>
                <Link
                  to="/knowledge"
                  className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <BookOpen className="w-4 h-4" />
                  Farm Resources
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-white border border-[#dce4de] p-5">
              <h2 className="text-base font-bold text-[#17201b] mb-3">
                Platform Announcements
              </h2>
              {announcements.length === 0 ? (
                <p className="text-xs text-slate-500">No active announcements at the moment.</p>
              ) : (
                <div className="space-y-3">
                  {announcements.slice(0, 3).map((a) => (
                    <div key={a.id} className="border-t border-slate-100 pt-2.5 first:border-t-0 first:pt-0">
                      <div className="text-xs font-bold text-[#0E3A26]">{a.title}</div>
                      <p className="text-xs text-slate-600 mt-0.5">{a.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Enquiries & Notifications */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[#17201b]">Recent Buyer Enquiries</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('enquiries')}
                  className="text-xs font-semibold text-[#1A6B3C]"
                >
                  View all →
                </button>
              </div>
              {enquiries.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Enquiries from interested buyers will appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {enquiries.slice(0, 3).map((enq) => (
                    <div key={enq.id} className="border-t border-slate-100 pt-2.5 first:border-t-0 first:pt-0">
                      <div className="flex justify-between text-xs">
                        <span className="font-bold text-[#17201b]">{enq.productName}</span>
                        <span className="capitalize text-amber-800 font-medium">{enq.status}</span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {enq.buyerName} · Qty: {enq.requestedQuantity}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[#17201b]">Recent Consultations</h2>
                <Link to="/consultations" className="text-xs font-semibold text-[#1A6B3C]">
                  Open Consultations →
                </Link>
              </div>
              {consultations.length === 0 ? (
                <p className="text-xs text-slate-500">No expert consultations submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {consultations.slice(0, 3).map((c) => (
                    <div key={c.id} className="border-t border-slate-100 pt-2.5 first:border-t-0 first:pt-0">
                      <div className="flex justify-between text-xs">
                        <span className="font-bold text-[#17201b]">{c.title}</span>
                        <span className="font-semibold text-[#1A6B3C]">{c.status}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{c.topic}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* County Market Price Snapshot & Recommended Agronomy Guides */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl bg-white border border-[#dce4de] p-5">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-base font-bold text-[#17201b]">
                  County Market Price Snapshot
                </h2>
                <Link to="/market-prices" className="text-xs font-semibold text-[#1A6B3C]">
                  Compare All Markets →
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Commodity</th>
                      <th className="py-2 px-3">Market / County</th>
                      <th className="py-2 pl-3 text-right">Price (KSh)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...marketPrices]
                      .sort((a, b) => (a.county === profCounty ? -1 : b.county === profCounty ? 1 : 0))
                      .slice(0, 5)
                      .map((row) => (
                        <tr key={row.id}>
                          <td className="py-2.5 pr-3 font-semibold text-[#17201b]">
                            {row.commodity}
                            <span className="block text-[11px] font-normal text-slate-500">
                              per {row.unit}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {row.marketLocation}, {row.county}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono-tabular font-bold text-[#0E3A26]">
                            {formatKsh(row.priceKsh)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-white border border-[#dce4de] p-5">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="text-base font-bold text-[#17201b]">Field Agronomy Guides</h2>
                <Link to="/knowledge" className="text-xs font-semibold text-[#1A6B3C]">
                  All Guides →
                </Link>
              </div>
              <div className="space-y-3">
                {KENYAN_AGRI_REFERENCE_GUIDES.slice(0, 3).map((guide) => (
                  <Link
                    key={guide.id}
                    to={`/knowledge?article=${encodeURIComponent(guide.id)}`}
                    className="block border-t border-slate-100 pt-2.5 first:border-t-0 first:pt-0 hover:text-[#1A6B3C]"
                  >
                    <div className="text-[11px] font-medium text-[#1A6B3C]">
                      {guide.section} · {guide.readTimeMinutes} min read
                    </div>
                    <div className="text-xs font-bold text-[#17201b] mt-0.5 line-clamp-1">
                      {guide.title}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'listings' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#17201b]">
                My Produce Listings
              </h2>
              <p className="text-xs text-slate-600">
                Create, update, mark sold, or remove your farm listings.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewListing}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
            >
              <Plus className="w-4 h-4" />
              Create Produce Listing
            </button>
          </div>

          {showListingForm && (
            <form
              onSubmit={(e) => void handleSaveListing(e)}
              className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#17201b]">
                  {editingProduct ? `Edit: ${editingProduct.name}` : 'New Produce Listing'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowListingForm(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="e.g. Dry White Maize"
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
                    Quantity Available *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={pQuantity}
                    onChange={(e) => setPQuantity(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Measurement Unit *
                  </label>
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
                    Asking Price (KSh per unit) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    County *
                  </label>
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
                    placeholder="e.g. Molo Town"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {editingProduct && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Availability Status
                    </label>
                    <select
                      value={pStatus}
                      onChange={(e) => setPStatus(e.target.value as ProductStatus)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="available">Available</option>
                      <option value="reserved">Reserved</option>
                      <option value="sold">Sold</option>
                    </select>
                  </div>
                )}
              </div>

              <ImageUploader
                label="Product Photos (Up to 5)"
                maxFiles={5}
                existingUrls={pExistingUrls}
                onChangeExistingUrls={setPExistingUrls}
                pendingFiles={pFiles}
                onChangePendingFiles={setPFiles}
                uploading={savingProduct}
                uploadProgress={pUploadProgress}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description (Quality, Grade, Harvest Info) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
                >
                  {savingProduct ? 'Saving...' : editingProduct ? 'Update Listing' : 'Publish Listing'}
                </button>
              </div>
            </form>
          )}

          {/* Filter & Search */}
          <div className="rounded-xl bg-white border border-[#dce4de] p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                value={searchListing}
                onChange={(e) => setSearchListing(e.target.value)}
                placeholder="Search my listings..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ProductStatus)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="reserved">Reserved</option>
              <option value="sold">Sold</option>
            </select>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#dce4de] p-10 text-center">
              <Package className="w-9 h-9 text-slate-300 mx-auto mb-2" />
              <p className="text-sm text-slate-600">
                You have no produce listings yet. Click "Create Produce Listing" to publish your
                first harvest.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProducts.slice(0, visibleCount).map((prod) => (
                  <div
                    key={prod.id}
                    className="rounded-xl bg-white border border-[#dce4de] overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[4/3] bg-slate-100">
                        <SafeImage
                          src={sanitizeImageUrl(
                            prod.imageUrls?.[0],
                            getFallbackImageForCategory(prod.category, prod.name)
                          )}
                          fallbackSrc={getFallbackImageForCategory(prod.category, prod.name)}
                          alt={prod.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4">
                        <div className="flex justify-between text-xs text-slate-500">
                          <span>{prod.category}</span>
                          <span className="capitalize font-semibold text-[#0E3A26]">
                            {prod.status}
                          </span>
                        </div>
                        <h3 className="mt-1 text-base font-bold text-[#17201b]">{prod.name}</h3>
                        <p className="mt-1 font-mono-tabular text-sm font-bold text-[#0E3A26]">
                          {formatKsh(prod.priceKsh)} / {prod.unit} · {prod.quantity} left
                        </p>
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditListing(prod)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {prod.status !== 'sold' && (
                        <button
                          type="button"
                          onClick={() => void handleMarkSold(prod)}
                          className="inline-flex items-center gap-1 rounded border border-emerald-300 px-2.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Sold
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(prod)}
                        className="inline-flex items-center gap-1 rounded border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {filteredProducts.length > visibleCount && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((v) => v + 6)}
                    className="rounded-lg border border-[#0E3A26] px-4 py-2 text-xs font-semibold text-[#0E3A26]"
                  >
                    Load More Listings
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {activeTab === 'enquiries' && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#17201b]">
            Buyer Purchase Enquiries
          </h2>
          {enquiries.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#dce4de] p-8 text-center text-sm text-slate-600">
              No buyer enquiries received yet.
            </div>
          ) : (
            enquiries.map((enq) => (
              <div
                key={enq.id}
                className="rounded-xl bg-white border border-[#dce4de] p-5 space-y-3"
              >
                <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <span>
                    Product: <strong className="text-[#17201b]">{enq.productName}</strong> ·{' '}
                    {formatFirestoreDate(enq.createdAt)}
                  </span>
                  <span className="capitalize font-semibold text-[#1A6B3C]">{enq.status}</span>
                </div>
                <p className="text-sm text-slate-800">{enq.message}</p>
                <div className="text-xs text-slate-600">
                  Buyer: <strong>{enq.buyerName}</strong> · Contact: <strong>{enq.buyerContact}</strong> · Requested: <strong>{enq.requestedQuantity}</strong>
                </div>
                {enq.sellerReply ? (
                  <div className="rounded-lg bg-[#e9f2ec] p-3 text-xs text-[#0E3A26]">
                    <strong>Your Reply:</strong> {enq.sellerReply}
                  </div>
                ) : (
                  enq.id && (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={replyMap[enq.id] || ''}
                        onChange={(e) =>
                          setReplyMap((prev) => ({ ...prev, [enq.id!]: e.target.value }))
                        }
                        placeholder="Reply with pickup location, availability, or price..."
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSendEnquiryReply(enq)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Reply
                      </button>
                    </div>
                  )
                )}
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#17201b]">Notifications</h2>
          {notifications.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#dce4de] p-8 text-center text-sm text-slate-600">
              You are all caught up. No notifications yet.
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-4 flex items-start justify-between gap-4 ${
                    n.read ? 'bg-white border-[#dce4de]' : 'bg-[#e9f2ec] border-emerald-300'
                  }`}
                >
                  <div>
                    <div className="text-sm font-bold text-[#17201b]">{n.title}</div>
                    <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                    <span className="text-[11px] text-slate-400 mt-1 block">
                      {formatFirestoreDate(n.createdAt)}
                    </span>
                  </div>
                  {!n.read && n.id && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await markNotificationRead(n.id!);
                          await loadDashboard();
                        } catch (err) {
                          showToast('error', 'Update failed', formatFriendlyError(err));
                        }
                      }}
                      className="text-xs font-semibold text-[#0E3A26] hover:underline shrink-0"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <div className="max-w-2xl space-y-6">
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4"
          >
            <h2 className="font-display text-2xl font-bold text-[#17201b]">
              Farmer Profile Settings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  required
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">County</label>
                <select
                  value={profCounty}
                  onChange={(e) => setProfCounty(e.target.value)}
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sub-County</label>
                <input
                  type="text"
                  required
                  value={profSubCounty}
                  onChange={(e) => setProfSubCounty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Farming Category
                </label>
                <select
                  value={profCategory}
                  onChange={(e) => setProfCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {FARMING_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Farm Size (Acres)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={profSize}
                  onChange={(e) => setProfSize(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Farm Bio</label>
              <textarea
                rows={3}
                value={profBio}
                onChange={(e) => setProfBio(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <ImageUploader
              label="Profile Photo (Optional)"
              maxFiles={1}
              existingUrls={profPhotoUrls}
              onChangeExistingUrls={setProfPhotoUrls}
              pendingFiles={profPhotoFiles}
              onChangePendingFiles={setProfPhotoFiles}
              uploading={savingProfile}
              uploadProgress={profUploadProgress}
            />

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          <div className="rounded-xl bg-white border border-red-200 p-6">
            <h3 className="text-base font-bold text-red-900">Delete Account</h3>
            <p className="mt-1 text-xs text-slate-600">
              Permanently remove your Mkulima Smart profile and authentication access.
            </p>
            <button
              type="button"
              onClick={() => setDeleteAcctOpen(true)}
              className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
            >
              Delete My Account
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Produce Listing?"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete Listing"
        destructive
        busy={busyDelete}
        onConfirm={() => void confirmDeleteListing()}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={deleteAcctOpen}
        title="Delete Your Account?"
        message="This permanently removes your profile data and account access. You may need to have signed in recently to complete deletion."
        confirmLabel="Delete Account"
        destructive
        busy={busyDelete}
        onConfirm={() => void handleDeleteAccount()}
        onCancel={() => setDeleteAcctOpen(false)}
      />
    </DashboardLayout>
  );
};
