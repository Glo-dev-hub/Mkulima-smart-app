import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  LayoutDashboard,
  MessageSquare,
  RefreshCw,
  Settings,
  ShoppingBasket,
} from 'lucide-react';
import { DashboardLayout, SidebarNavItem } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  closeEnquiry,
  listActiveAnnouncements,
  listBuyerEnquiries,
  listPublicProducts,
  listUserNotifications,
  markNotificationRead,
  saveBuyerProfile,
  updateUserAccount,
} from '../services/firestoreService';
import {
  Announcement,
  Enquiry,
  KENYA_COUNTIES,
  NotificationItem,
  Product,
} from '../types';
import { formatFirestoreDate, formatKsh, sanitizeImageUrl } from '../utils/formatters';
import { formatFriendlyError } from '../firebase/errors';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SafeImage } from '../components/SafeImage';
import { getFallbackImageForCategory } from '../utils/assets';
import {
  mergeWithBaselineAnnouncements,
  mergeWithBaselineProducts,
} from '../data/kenyanPresentationCatalog';

export const BuyerDashboard: React.FC = () => {
  const { firebaseUser, userAccount, buyerProfile, refreshProfile, deleteAccount } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [featuredProduce, setFeaturedProduce] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState(buyerProfile?.businessName || userAccount?.fullName || '');
  const [phone, setPhone] = useState(buyerProfile?.phone || userAccount?.phone || '');
  const [county, setCounty] = useState(buyerProfile?.county || userAccount?.county || 'Nairobi');
  const [operatingLocation, setOperatingLocation] = useState(buyerProfile?.operatingLocation || '');
  const [producePurchased, setProducePurchased] = useState(buyerProfile?.producePurchased || '');
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setLoadError(null);
    try {
      const results = await Promise.allSettled([
        listBuyerEnquiries(firebaseUser.uid),
        listUserNotifications(firebaseUser.uid),
        listActiveAnnouncements(),
        listPublicProducts(),
      ]);
      const [enqRes, notifRes, annRes, prodRes] = results;
      setEnquiries(enqRes.status === 'fulfilled' ? enqRes.value : []);
      setNotifications(notifRes.status === 'fulfilled' ? notifRes.value : []);
      setAnnouncements(
        mergeWithBaselineAnnouncements(annRes.status === 'fulfilled' ? annRes.value : [])
      );
      setFeaturedProduce(
        mergeWithBaselineProducts(prodRes.status === 'fulfilled' ? prodRes.value : [])
      );
      if (results.some((r) => r.status === 'rejected')) {
        setLoadError('Some dashboard data could not be loaded. Try refreshing.');
      }
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (buyerProfile) {
      setBusinessName(buyerProfile.businessName);
      setPhone(buyerProfile.phone);
      setCounty(buyerProfile.county);
      setOperatingLocation(buyerProfile.operatingLocation);
      setProducePurchased(buyerProfile.producePurchased);
    }
  }, [buyerProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSaving(true);
    try {
      await updateUserAccount(firebaseUser.uid, {
        fullName: businessName.trim(),
        phone: phone.trim(),
        county,
        subCounty: operatingLocation.trim(),
        profileCompleted: true,
      });
      await saveBuyerProfile(
        firebaseUser.uid,
        {
          businessName: businessName.trim(),
          phone: phone.trim(),
          county,
          operatingLocation: operatingLocation.trim(),
          producePurchased: producePurchased.trim(),
        },
        Boolean(buyerProfile)
      );
      await refreshProfile();
      showToast('success', 'Buyer profile updated');
    } catch (err) {
      showToast('error', 'Failed to update profile', formatFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const unread = notifications.filter((n) => !n.read).length;

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'enquiries',
      label: 'Enquiry History',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: enquiries.length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badge: unread,
    },
    { id: 'profile', label: 'Buyer Profile', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <DashboardLayout
      title={`Buyer Hub · ${businessName || 'Buyer'}`}
      subtitle={`${county} · Source Direct Farm Produce`}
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
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0E3A26] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <div className="text-xs text-slate-500">Enquiries Sent</div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                {loading ? '—' : enquiries.length}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <div className="text-xs text-slate-500">Farmer Replies</div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                {loading ? '—' : enquiries.filter((e) => e.status === 'responded').length}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <div className="text-xs text-slate-500">Unread Alerts</div>
              <div className="mt-1 font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                {loading ? '—' : unread}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white border border-[#dce4de] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#17201b]">Discover Fresh Produce</h2>
              <p className="text-xs text-slate-600 mt-1">
                Filter available harvests by Kenyan county, category, and asking price in KSh.
              </p>
            </div>
            <div className="flex gap-3">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
              >
                <ShoppingBasket className="w-4 h-4" />
                Explore Marketplace
              </Link>
              <Link
                to="/market-prices"
                className="inline-flex items-center rounded-lg border border-[#0E3A26] px-4 py-2.5 text-xs font-semibold text-[#0E3A26]"
              >
                Check Market Prices
              </Link>
            </div>
          </div>

          {featuredProduce.length > 0 && (
            <div className="rounded-xl bg-white border border-[#dce4de] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#17201b]">
                  Available Produce Across Kenya
                </h3>
                <Link to="/marketplace" className="text-xs font-semibold text-[#1A6B3C]">
                  View All Listings →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {featuredProduce.slice(0, 3).map((item) => {
                  const fallback = getFallbackImageForCategory(item.category, item.name);
                  return (
                    <Link
                      key={item.id}
                      to={`/marketplace/${item.id}`}
                      state={{ product: item }}
                      className="group rounded-lg border border-[#dce4de] overflow-hidden hover:border-[#1A6B3C] transition-colors flex flex-col"
                    >
                      <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                        <SafeImage
                          src={sanitizeImageUrl(item.imageUrls?.[0], fallback)}
                          fallbackSrc={fallback}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-3.5">
                        <div className="text-[11px] text-slate-500">
                          {item.location}, {item.county}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-[#17201b] group-hover:text-[#1A6B3C] line-clamp-1">
                          {item.name}
                        </div>
                        <div className="mt-1.5 font-mono-tabular text-xs font-bold text-[#0E3A26]">
                          {formatKsh(item.priceKsh)} / {item.unit}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {announcements.length > 0 && (
            <div className="rounded-xl bg-white border border-[#dce4de] p-5">
              <h3 className="text-sm font-bold text-[#17201b] mb-2">Platform Advisories</h3>
              {announcements.map((a) => (
                <div key={a.id} className="border-t border-slate-100 pt-2.5 mt-2.5 first:border-t-0 first:pt-0 first:mt-0">
                  <div className="text-xs font-bold text-[#0E3A26]">{a.title}</div>
                  <p className="text-xs text-slate-600 mt-0.5">{a.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'enquiries' && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#17201b]">
            My Purchase Enquiries
          </h2>
          {enquiries.length === 0 ? (
            <div className="rounded-xl bg-white border border-[#dce4de] p-8 text-center text-sm text-slate-600">
              You have not sent any purchase enquiries yet. Browse the{' '}
              <Link to="/marketplace" className="text-[#0E3A26] font-semibold underline">
                Marketplace
              </Link>{' '}
              to connect with farmers.
            </div>
          ) : (
            enquiries.map((enq) => (
              <div
                key={enq.id}
                className="rounded-xl bg-white border border-[#dce4de] p-5 space-y-2.5"
              >
                <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                  <span>
                    <strong className="text-[#17201b]">{enq.productName}</strong> · Seller:{' '}
                    {enq.sellerName} · {formatFirestoreDate(enq.createdAt)}
                  </span>
                  <span className="capitalize font-semibold text-[#1A6B3C]">{enq.status}</span>
                </div>
                <p className="text-sm text-slate-700">{enq.message}</p>
                <p className="text-xs text-slate-500">Requested: {enq.requestedQuantity}</p>
                {enq.sellerReply && (
                  <div className="rounded-lg bg-[#e9f2ec] p-3 text-xs text-[#0E3A26]">
                    <strong>Farmer Reply:</strong> {enq.sellerReply}
                  </div>
                )}
                {enq.status !== 'closed' && enq.id && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await closeEnquiry(enq.id!);
                        showToast('success', 'Enquiry closed');
                        await loadData();
                      } catch (err) {
                        showToast('error', 'Could not close enquiry', formatFriendlyError(err));
                      }
                    }}
                    className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Mark Closed
                  </button>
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
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-xl border p-4 flex justify-between gap-4 ${
                  n.read ? 'bg-white border-[#dce4de]' : 'bg-[#e9f2ec] border-emerald-300'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-[#17201b]">{n.title}</div>
                  <p className="text-xs text-slate-600">{n.message}</p>
                </div>
                {!n.read && n.id && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await markNotificationRead(n.id!);
                        await loadData();
                      } catch (err) {
                        showToast('error', 'Update failed', formatFriendlyError(err));
                      }
                    }}
                    className="text-xs font-semibold text-[#0E3A26]"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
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
              Buyer Profile Settings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Name / Business Name
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">County</label>
                <select
                  value={county}
                  onChange={(e) => setCounty(e.target.value)}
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
                  Operating Location
                </label>
                <input
                  type="text"
                  required
                  value={operatingLocation}
                  onChange={(e) => setOperatingLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Produce Purchased
              </label>
              <input
                type="text"
                required
                value={producePurchased}
                onChange={(e) => setProducePurchased(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C]"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>

          <div className="rounded-xl bg-white border border-red-200 p-6">
            <h3 className="text-base font-bold text-red-900">Delete Account</h3>
            <p className="mt-1 text-xs text-slate-600">
              Permanently remove your buyer profile and authentication account.
            </p>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
            >
              Delete My Account
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Buyer Account?"
        message="This permanently removes your buyer profile and access."
        confirmLabel="Delete Account"
        destructive
        busy={busyDelete}
        onConfirm={async () => {
          setBusyDelete(true);
          try {
            await deleteAccount();
            showToast('success', 'Account deleted');
          } catch (err) {
            showToast('error', 'Could not delete account', formatFriendlyError(err));
          } finally {
            setBusyDelete(false);
            setDeleteOpen(false);
          }
        }}
        onCancel={() => setDeleteOpen(false)}
      />
    </DashboardLayout>
  );
};
