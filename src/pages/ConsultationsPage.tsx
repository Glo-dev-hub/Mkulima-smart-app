import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  addConsultationResponse,
  createConsultation,
  listConsultationResponses,
  listExpertConsultations,
  listFarmerConsultations,
  listVerifiedExperts,
  updateConsultationStatus,
} from '../services/firestoreService';
import {
  MediaUploadProgress,
  confirmUploadedAssets,
  isPrivateSupabaseMediaUrl,
  resolvePrivateMediaUrls,
  rollbackUploadedAssets,
  uploadMultipleImagesToSupabase,
} from '../services/supabaseMediaService';
import {
  CONSULTATION_TOPICS,
  Consultation,
  ConsultationResponse,
  ConsultationStatus,
  ExpertProfile,
  KENYA_COUNTIES,
} from '../types';
import { formatFirestoreDate, sanitizeImageUrl } from '../utils/formatters';
import { formatFriendlyError } from '../firebase/errors';
import { SafeImage } from '../components/SafeImage';
import { ImageUploader } from '../components/ImageUploader';

const STATUS_STEPS: ConsultationStatus[] = [
  'Pending',
  'Assigned',
  'In Progress',
  'Answered',
  'Closed',
];

export const ConsultationsPage: React.FC = () => {
  const { firebaseUser, userAccount, isAdmin, isVerifiedExpert } = useAuth();
  const { showToast } = useToast();
  const threadRef = useRef<HTMLDivElement>(null);

  const [experts, setExperts] = useState<ExpertProfile[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [selected, setSelected] = useState<Consultation | null>(null);
  const [responses, setResponses] = useState<ConsultationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // New question form
  const [topic, setTopic] = useState(CONSULTATION_TOPICS[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [county, setCounty] = useState(userAccount?.county || 'Nakuru');
  const [existingPhotoUrls, setExistingPhotoUrls] = useState<string[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<MediaUploadProgress | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resolvedImageMap, setResolvedImageMap] = useState<Record<string, string>>({});
  const [loadingAttachments, setLoadingAttachments] = useState(false);

  // Reply box
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const exp = await listVerifiedExperts().catch(() => []);
      setExperts(exp);

      if (firebaseUser && firebaseUser.emailVerified) {
        const list =
          isAdmin || isVerifiedExpert
            ? await listExpertConsultations()
            : await listFarmerConsultations(firebaseUser.uid);
        setConsultations(list);
      } else {
        setConsultations([]);
      }
    } catch {
      setLoadError('Could not load consultations right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, isAdmin, isVerifiedExpert]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (userAccount?.county) setCounty(userAccount.county);
  }, [userAccount]);

  const openThread = async (item: Consultation) => {
    setSelected(item);
    setResolvedImageMap({});
    setTimeout(() => {
      if (window.innerWidth < 1024 && threadRef.current) {
        threadRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);

    if (!item.id) return;
    try {
      const hasPrivateUrls = (item.imageUrls || []).some((u) => isPrivateSupabaseMediaUrl(u));
      if (hasPrivateUrls) {
        setLoadingAttachments(true);
      }

      const [msgs, signedMap] = await Promise.all([
        listConsultationResponses(
          item.id,
          !isAdmin && !isVerifiedExpert ? item.farmerId : undefined
        ),
        item.imageUrls && item.imageUrls.length > 0
          ? resolvePrivateMediaUrls(item.id, item.imageUrls).catch(() => ({}))
          : Promise.resolve({}),
      ]);

      setResponses(msgs);
      setResolvedImageMap(signedMap);
    } catch (err) {
      showToast('error', 'Could not load responses', formatFriendlyError(err));
    } finally {
      setLoadingAttachments(false);
    }
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.emailVerified) {
      showToast('warning', 'Please sign in with a verified email first.');
      return;
    }
    if (title.trim().length < 5 || description.trim().length < 10) {
      showToast('error', 'Please enter a descriptive title and full problem description.');
      return;
    }
    setSubmitting(true);
    setUploadProgress(null);
    const uploadedAssetIds: string[] = [];
    try {
      const uploaded = await uploadMultipleImagesToSupabase(
        'consultation',
        photos.slice(0, 3),
        setUploadProgress
      );
      uploadedAssetIds.push(...uploaded.map((u) => u.assetId));
      const imageUrls = [...existingPhotoUrls, ...uploaded.map((u) => u.canonicalUrl)].slice(0, 3);

      const consultationId = await createConsultation({
        farmerId: firebaseUser.uid,
        farmerName: userAccount?.fullName || firebaseUser.displayName || 'Farmer',
        county,
        topic,
        title: title.trim(),
        description: description.trim(),
        imageUrls,
      });

      if (uploadedAssetIds.length > 0) {
        await confirmUploadedAssets({
          assetIds: uploadedAssetIds,
          entityType: 'consultation',
          entityId: consultationId,
        });
      }

      setTitle('');
      setDescription('');
      setExistingPhotoUrls([]);
      setPhotos([]);
      showToast('success', 'Consultation submitted', 'Your question is now Pending expert review.');
      await loadData();
    } catch (err) {
      if (uploadedAssetIds.length > 0) {
        await rollbackUploadedAssets(uploadedAssetIds);
      }
      showToast('error', 'Submission failed', formatFriendlyError(err));
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected?.id || !firebaseUser || !replyText.trim()) return;
    setReplying(true);
    try {
      const role = isAdmin ? 'admin' : isVerifiedExpert ? 'expert' : 'farmer';
      await addConsultationResponse(
        {
          consultationId: selected.id,
          farmerId: selected.farmerId,
          authorId: firebaseUser.uid,
          authorName: userAccount?.fullName || firebaseUser.displayName || 'User',
          authorRole: role,
          message: replyText.trim(),
        },
        selected.title
      );

      if ((role === 'expert' || role === 'admin') && selected.status !== 'Answered') {
        await updateConsultationStatus(
          selected.id,
          {
            status: 'Answered',
            assignedExpertId: firebaseUser.uid,
            assignedExpertName: userAccount?.fullName || 'Agricultural Expert',
          },
          selected.farmerId,
          selected.title
        );
        setSelected((prev) =>
          prev && prev.id === selected.id ? { ...prev, status: 'Answered' } : prev
        );
      }

      setReplyText('');
      const msgs = await listConsultationResponses(
        selected.id,
        !isAdmin && !isVerifiedExpert ? selected.farmerId : undefined
      );
      setResponses(msgs);
      await loadData();
      showToast('success', 'Response posted');
    } catch (err) {
      showToast('error', 'Could not post reply', formatFriendlyError(err));
    } finally {
      setReplying(false);
    }
  };

  const handleCloseConsultation = async (item: Consultation) => {
    if (!item.id) return;
    try {
      await updateConsultationStatus(item.id, { status: 'Closed' }, item.farmerId, item.title);
      showToast('success', 'Consultation marked as Closed');
      await loadData();
      setSelected((prev) => (prev && prev.id === item.id ? { ...prev, status: 'Closed' } : prev));
    } catch (err) {
      showToast('error', 'Update failed', formatFriendlyError(err));
    }
  };

  const selectedStepIndex = selected ? STATUS_STEPS.indexOf(selected.status) : -1;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="pb-6 border-b border-[#dce4de]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
          Agricultural Expert Consultation
        </p>
        <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-[#17201b]">
          Ask Verified Agronomists &amp; Livestock Specialists
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
          Submit crop pest, disease, soil, or livestock questions with field photos. Consultations
          and uploaded attachments remain private between you, verified experts, and administrators.
        </p>
      </div>

      {loadError && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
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

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Submit Question & Verified Experts */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl bg-white border border-[#dce4de] p-6">
            <h2 className="font-display text-2xl font-bold text-[#17201b]">
              Submit a Farm Question
            </h2>
            {!firebaseUser ? (
              <div className="mt-4 space-y-3">
                <p className="text-sm text-slate-600">
                  Sign in as a Farmer to submit a private consultation and attach crop or livestock
                  photos.
                </p>
                <Link
                  to="/auth?mode=login&redirect=/consultations"
                  className="inline-flex items-center justify-center rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C]"
                >
                  Sign In to Consult an Expert
                </Link>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmitQuestion(e)} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Topic *
                  </label>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {CONSULTATION_TOPICS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    County *
                  </label>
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
                    Question Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Yellowing lower leaves on 3-week-old maize"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Describe Symptoms &amp; Field Conditions *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Include crop age, rainfall/irrigation, recent sprays or fertilizers..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <ImageUploader
                  label="Attach Private Field Photos (Up to 3)"
                  maxFiles={3}
                  existingUrls={existingPhotoUrls}
                  onChangeExistingUrls={setExistingPhotoUrls}
                  pendingFiles={photos}
                  onChangePendingFiles={setPhotos}
                  uploading={submitting}
                  uploadProgress={uploadProgress}
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0E3A26] py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Submitting...' : 'Submit Consultation'}
                </button>
              </form>
            )}
          </div>

          {/* Verified Experts Directory */}
          <div className="rounded-xl bg-white border border-[#dce4de] p-6">
            <h3 className="text-base font-bold text-[#17201b] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1A6B3C]" />
              Verified Agricultural Experts
            </h3>
            {experts.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                Verified agricultural experts appear here once approved by platform administration.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {experts.map((ex) => (
                  <div key={ex.uid} className="border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#17201b]">{ex.fullName}</span>
                      <span className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {ex.specialty} · {ex.county}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{ex.qualifications}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Consultation List & Thread */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl bg-white border border-[#dce4de] p-6">
            <h2 className="font-display text-2xl font-bold text-[#17201b]">
              {isVerifiedExpert || isAdmin ? 'Assigned & Open Consultations' : 'My Consultations'}
            </h2>

            {!firebaseUser ? (
              <p className="mt-3 text-sm text-slate-600">
                Sign in to view your submitted consultations and expert replies.
              </p>
            ) : loading ? (
              <div className="mt-4 space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-20 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : consultations.length === 0 ? (
              <div className="mt-6 py-8 text-center">
                <MessageSquare className="w-9 h-9 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-600">
                  No consultations submitted yet. Use the form to ask an agricultural expert.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {consultations.map((c) => {
                  const active = selected?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => void openThread(c)}
                      className={`w-full text-left rounded-xl border p-4 transition-colors ${
                        active
                          ? 'border-[#0E3A26] bg-[#e9f2ec]'
                          : 'border-[#dce4de] bg-white hover:border-[#1A6B3C]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {c.topic} · {c.county} · {formatFirestoreDate(c.createdAt)}
                        </span>
                        <span
                          className={`font-semibold ${
                            c.status === 'Answered'
                              ? 'text-emerald-800'
                              : c.status === 'Closed'
                              ? 'text-slate-500'
                              : 'text-amber-800'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                      <div className="mt-1 text-base font-bold text-[#17201b]">{c.title}</div>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{c.description}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {selected && (
            <div
              ref={threadRef}
              className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">
                    {selected.topic} · Farmer: {selected.farmerName} ({selected.county}) · Status:{' '}
                    <strong className="text-[#0E3A26]">{selected.status}</strong>
                  </div>
                  <h3 className="mt-1 text-lg font-bold text-[#17201b]">{selected.title}</h3>
                </div>
                {selected.status !== 'Closed' && (
                  <button
                    type="button"
                    onClick={() => void handleCloseConsultation(selected)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Mark Closed
                  </button>
                )}
              </div>

              {/* 5-step progress indicator */}
              <div className="grid grid-cols-5 gap-1.5 py-2">
                {STATUS_STEPS.map((step, idx) => {
                  const completed = selectedStepIndex >= idx;
                  const isCurrent = selected.status === step;
                  return (
                    <div key={step} className="space-y-1">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          completed ? 'bg-[#1A6B3C]' : 'bg-slate-200'
                        }`}
                      />
                      <span
                        className={`block text-[10px] sm:text-[11px] truncate ${
                          isCurrent
                            ? 'font-bold text-[#0E3A26]'
                            : completed
                            ? 'font-medium text-slate-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {step}
                      </span>
                    </div>
                  );
                })}
              </div>

              <p className="text-sm text-slate-700 whitespace-pre-line">{selected.description}</p>

              {selected.imageUrls && selected.imageUrls.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Lock className="w-3.5 h-3.5 text-[#1A6B3C]" />
                    <span>Protected field attachment — temporary signed access</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {selected.imageUrls.map((url, idx) => {
                      const isPrivate = isPrivateSupabaseMediaUrl(url);
                      const displayUrl = isPrivate ? resolvedImageMap[url] || '' : url;
                      return (
                        <div
                          key={`${url}-${idx}`}
                          className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-50"
                        >
                          {isPrivate && loadingAttachments && !displayUrl ? (
                            <div className="w-full h-full animate-pulse bg-slate-100" />
                          ) : (
                            <SafeImage
                              src={sanitizeImageUrl(displayUrl, '')}
                              alt={`Consultation attachment ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Consultation Thread ({responses.length})
                </h4>
                {responses.length === 0 ? (
                  <p className="text-xs text-slate-500">No responses recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {responses.map((r) => (
                      <div
                        key={r.id}
                        className={`rounded-lg p-3.5 text-sm border ${
                          r.authorRole === 'farmer'
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-[#e9f2ec] border-emerald-200'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                          <span className="font-bold text-[#0E3A26]">
                            {r.authorName} ({r.authorRole})
                          </span>
                          <span>{formatFirestoreDate(r.createdAt)}</span>
                        </div>
                        <p className="text-slate-800 whitespace-pre-line leading-relaxed">
                          {r.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {selected.status !== 'Closed' && (
                  <form onSubmit={(e) => void handleReply(e)} className="pt-2 flex gap-2">
                    <input
                      type="text"
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a follow-up or expert recommendation..."
                      className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#1A6B3C] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={replying}
                      className="rounded-lg bg-[#0E3A26] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
                    >
                      {replying ? 'Sending...' : 'Reply'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
