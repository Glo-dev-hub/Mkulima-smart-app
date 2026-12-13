import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Calculator, Flag, MapPin, RefreshCw, Send, User } from 'lucide-react';
import { getFallbackImageForCategory } from '../utils/assets';
import { createEnquiry, flagProduct, getProductById } from '../services/firestoreService';
import { BASELINE_MARKETPLACE_PRODUCTS } from '../data/kenyanPresentationCatalog';
import { Product } from '../types';
import { formatFirestoreDate, formatKsh, sanitizeImageUrl } from '../utils/formatters';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatFriendlyError } from '../firebase/errors';

export const ProductDetailsPage: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const location = useLocation();
  const stateProduct = (location.state as { product?: Product } | null)?.product;

  const { firebaseUser, userAccount, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [product, setProduct] = useState<Product | null>(stateProduct || null);
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [loading, setLoading] = useState(!stateProduct);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [estimatedUnits, setEstimatedUnits] = useState<string>('1');
  const [buyerContact, setBuyerContact] = useState(userAccount?.phone || firebaseUser?.email || '');
  const [requestedQuantity, setRequestedQuantity] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const [flagOpen, setFlagOpen] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [flagging, setFlagging] = useState(false);

  useEffect(() => {
    if (userAccount?.phone && !buyerContact) {
      setBuyerContact(userAccount.phone);
    }
  }, [userAccount, buyerContact]);

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    setLoading(!stateProduct);
    setLoadError(null);
    const baselineMatch = BASELINE_MARKETPLACE_PRODUCTS.find((p) => p.id === productId) || null;
    try {
      const item = await getProductById(productId);
      setProduct(item || baselineMatch || stateProduct || null);
    } catch {
      if (baselineMatch) {
        setProduct(baselineMatch);
      } else if (!stateProduct) {
        setLoadError('Could not load this produce listing right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [productId, stateProduct]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const handleEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !product.id) return;
    if (!firebaseUser) {
      showToast('warning', 'Sign in required', 'Please sign in to send an enquiry to the farmer.');
      return;
    }
    if (firebaseUser.uid === product.sellerId) {
      showToast('warning', 'You cannot send an enquiry on your own listing.');
      return;
    }
    if (!firebaseUser.emailVerified) {
      showToast('warning', 'Verify your email first');
      return;
    }
    if (requestedQuantity.trim().length < 1 || message.trim().length < 5) {
      showToast('error', 'Please enter requested quantity and a clear message.');
      return;
    }

    setSending(true);
    try {
      await createEnquiry({
        productId: product.id,
        productName: product.name,
        sellerId: product.sellerId,
        sellerName: product.sellerName,
        buyerId: firebaseUser.uid,
        buyerName: userAccount?.fullName || firebaseUser.displayName || 'Buyer',
        buyerContact: buyerContact.trim() || firebaseUser.email || 'Contact via dashboard',
        requestedQuantity: requestedQuantity.trim(),
        message: message.trim(),
      });
      setRequestedQuantity('');
      setMessage('');
      showToast('success', 'Purchase enquiry sent', 'The farmer has been notified in their dashboard.');
    } catch (err) {
      showToast('error', 'Failed to send enquiry', formatFriendlyError(err));
    } finally {
      setSending(false);
    }
  };

  const handleFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !product.id || !firebaseUser) return;
    if (flagReason.trim().length < 5) {
      showToast('error', 'Please provide a brief reason for reporting.');
      return;
    }
    setFlagging(true);
    try {
      await flagProduct(product, firebaseUser.uid, flagReason.trim());
      setFlagOpen(false);
      setFlagReason('');
      showToast('success', 'Listing reported for admin review');
    } catch (err) {
      showToast('error', 'Report failed', formatFriendlyError(err));
    } finally {
      setFlagging(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="h-96 rounded-xl bg-slate-200 animate-pulse" />
      </div>
    );
  }

  if (loadError && !product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertCircle className="w-10 h-10 text-red-600 mx-auto mb-3" />
        <h1 className="font-display text-2xl font-bold text-[#17201b]">Could Not Load Listing</h1>
        <p className="mt-2 text-sm text-slate-600">{loadError}</p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => void loadProduct()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-sm font-semibold text-white"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
          <Link
            to="/marketplace"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
          >
            Back to Marketplace
          </Link>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-[#17201b]">Listing Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">
          This produce listing may have been removed by the farmer or administrator.
        </p>
        <Link
          to="/marketplace"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#0E3A26] px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Marketplace
        </Link>
      </div>
    );
  }

  const fallbackImg = getFallbackImageForCategory(product.category, product.name);
  const gallery =
    product.imageUrls && product.imageUrls.length > 0 ? product.imageUrls : [fallbackImg];
  const isOwner = Boolean(firebaseUser && firebaseUser.uid === product.sellerId);
  const isCatalogReference = Boolean(product.id?.startsWith('catalog-'));
  const parsedUnits = Math.max(0, Number(estimatedUnits) || 0);
  const estimatedTotal = parsedUnits * product.priceKsh;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Link
        to="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0E3A26] hover:text-[#1A6B3C] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Marketplace
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Product Gallery & Details */}
        <div className="lg:col-span-7 space-y-5">
          <div className="overflow-hidden rounded-xl border border-[#dce4de] bg-white aspect-[4/3]">
            <SafeImage
              src={sanitizeImageUrl(gallery[activeImgIndex], fallbackImg)}
              fallbackSrc={fallbackImg}
              alt={product.name}
              className="w-full h-full object-cover"
              loading="eager"
            />
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImgIndex(idx)}
                  className={`h-16 w-20 shrink-0 rounded-lg overflow-hidden border-2 ${
                    idx === activeImgIndex ? 'border-[#0E3A26]' : 'border-transparent'
                  }`}
                >
                  <SafeImage
                    src={sanitizeImageUrl(imgUrl, fallbackImg)}
                    fallbackSrc={fallbackImg}
                    alt={`${product.name} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="rounded-xl bg-white border border-[#dce4de] p-6">
            <div className="text-xs text-slate-500">
              {product.category} · Posted {formatFirestoreDate(product.createdAt)}
            </div>
            <h1 className="mt-1.5 font-display text-3xl font-bold text-[#17201b]">
              {product.name}
            </h1>

            <div className="mt-4 flex flex-wrap gap-6 py-4 border-y border-slate-100">
              <div>
                <span className="text-xs text-slate-500 block">Asking Price</span>
                <span className="font-mono-tabular text-2xl font-bold text-[#0E3A26]">
                  {formatKsh(product.priceKsh)}
                </span>
                <span className="text-xs text-slate-500"> / {product.unit}</span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Available Quantity</span>
                <span className="font-mono-tabular text-lg font-bold text-[#17201b]">
                  {product.quantity} {product.unit}s
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Availability</span>
                <span
                  className={`text-sm font-bold capitalize ${
                    product.status === 'available'
                      ? 'text-emerald-800'
                      : product.status === 'reserved'
                      ? 'text-amber-700'
                      : 'text-slate-600'
                  }`}
                >
                  {product.status}
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-sm text-slate-700 leading-relaxed">
              <h2 className="font-bold text-[#17201b] text-base">Produce Description</h2>
              <p className="whitespace-pre-line">{product.description}</p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#1A6B3C]" />
                  {product.sellerName}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#1A6B3C]" />
                  {product.location}, {product.county}
                </span>
              </div>

              {firebaseUser && !isOwner && !isCatalogReference && (
                <button
                  type="button"
                  onClick={() => setFlagOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-red-700"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report Listing
                </button>
              )}
            </div>

            {flagOpen && (
              <form
                onSubmit={(e) => void handleFlag(e)}
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 space-y-2"
              >
                <label className="block text-xs font-semibold text-red-900">
                  Why are you reporting this listing?
                </label>
                <input
                  type="text"
                  required
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder="Describe inaccurate info or policy issue..."
                  className="w-full rounded border border-red-300 bg-white px-3 py-2 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFlagOpen(false)}
                    className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={flagging}
                    className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {flagging ? 'Sending...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Contact Farmer / Cost Estimator / Send Purchase Enquiry */}
        <div className="lg:col-span-5 space-y-5">
          {/* Interactive Order Cost Estimator */}
          <div className="rounded-xl bg-[#f7f9f7] border border-[#dce4de] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
              <Calculator className="w-4 h-4" />
              Order Cost Estimator
            </div>
            <div className="mt-3 flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Quantity ({product.unit}s)
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, product.quantity)}
                  value={estimatedUnits}
                  onChange={(e) => setEstimatedUnits(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono-tabular focus:border-[#1A6B3C] focus:outline-none"
                />
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-slate-500">Estimated Total</span>
                <span className="font-mono-tabular text-lg font-bold text-[#0E3A26]">
                  {formatKsh(estimatedTotal)}
                </span>
              </div>
            </div>
            {parsedUnits > product.quantity && (
              <p className="mt-2 text-xs text-amber-700">
                Note: Exceeds currently listed stock ({product.quantity} {product.unit}s). Ask the
                seller about upcoming harvest batches.
              </p>
            )}
          </div>

          <div className="rounded-xl bg-white border border-[#dce4de] p-6 sticky top-24">
            <h2 className="font-display text-2xl font-bold text-[#17201b]">
              Send Purchase Enquiry
            </h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Contact the farmer directly to confirm quality, transport, and pickup terms. Mkulima
              Smart does not process online payments; agree on delivery and payment directly.
            </p>

            {isCatalogReference ? (
              <div className="mt-5 rounded-lg border border-[#dce4de] bg-[#f7f9f7] p-4 space-y-3">
                <p className="text-sm font-semibold text-[#17201b]">
                  Regional Cooperative Listing
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Use the Order Cost Estimator above to calculate batch pricing in KSh. Direct
                  in-app purchase enquiries are available on active grower-submitted batches
                  managed through the marketplace.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to="/marketplace"
                    className="inline-flex items-center justify-center rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
                  >
                    Browse Marketplace
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/dashboard/admin"
                      className="inline-flex items-center justify-center rounded-lg border border-[#0E3A26] px-4 py-2 text-xs font-semibold text-[#0E3A26] hover:bg-white"
                    >
                      Sync Catalog in Admin Panel
                    </Link>
                  )}
                </div>
              </div>
            ) : isOwner ? (
              <div className="mt-5 rounded-lg border border-[#dce4de] bg-[#f7f9f7] p-4 space-y-3">
                <p className="text-sm font-semibold text-[#17201b]">
                  This is your own produce listing.
                </p>
                <p className="text-xs text-slate-600">
                  Manage quantity, pricing, status, or photos from your dashboard.
                </p>
                <Link
                  to={isAdmin ? '/dashboard/admin' : '/dashboard/farmer'}
                  className="inline-flex items-center justify-center rounded-lg bg-[#0E3A26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A6B3C]"
                >
                  Manage Listing in Dashboard
                </Link>
              </div>
            ) : !firebaseUser ? (
              <div className="mt-5 space-y-3">
                <p className="text-xs text-slate-600">
                  Sign in as a Buyer or Farmer to send an enquiry and track seller responses.
                </p>
                <Link
                  to={`/auth?mode=login&redirect=${encodeURIComponent(`/marketplace/${product.id}`)}`}
                  className="w-full inline-flex items-center justify-center rounded-lg bg-[#0E3A26] py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C]"
                >
                  Sign In to Send Enquiry
                </Link>
              </div>
            ) : (
              <form onSubmit={(e) => void handleEnquiry(e)} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Your Phone or Contact Email *
                  </label>
                  <input
                    type="text"
                    required
                    value={buyerContact}
                    onChange={(e) => setBuyerContact(e.target.value)}
                    placeholder="+254 712 345 678"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1A6B3C] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Quantity Needed *
                    </label>
                    {parsedUnits > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRequestedQuantity(
                            `${parsedUnits} ${product.unit}${parsedUnits === 1 ? '' : 's'}`
                          )
                        }
                        className="text-[11px] font-semibold text-[#1A6B3C] hover:underline"
                      >
                        Use {parsedUnits} {product.unit}
                        {parsedUnits === 1 ? '' : 's'}
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={requestedQuantity}
                    onChange={(e) => setRequestedQuantity(e.target.value)}
                    placeholder={`e.g. 10 ${product.unit}s`}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1A6B3C] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Message to Farmer *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Ask about harvest date, moisture/grade, pickup location, or price for bulk order..."
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1A6B3C] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sending || product.status === 'sold'}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0E3A26] py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] transition-colors disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {product.status === 'sold'
                    ? 'Marked as Sold'
                    : sending
                    ? 'Sending Enquiry...'
                    : 'Send Purchase Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
