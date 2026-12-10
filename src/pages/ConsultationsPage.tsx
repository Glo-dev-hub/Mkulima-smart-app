import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, MessageSquare, Send, ShieldCheck, Upload } from 'lucide-react';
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
import { uploadImageToStorage } from '../services/storageService';
import {
  CONSULTATION_TOPICS,
  Consultation,
  ConsultationResponse,
  ExpertProfile,
  KENYA_COUNTIES,
} from '../types';
import { formatFirestoreDate, sanitizeImageUrl } from '../utils/formatters';
import { formatFriendlyError } from '../firebase/errors';
import { SafeImage } from '../components/SafeImage';

export const ConsultationsPage: React.FC = () => {
  const { firebaseUser, userAccount, isAdmin, isVerifiedExpert } = useAuth();
  const { showToast } = useToast();

  const [experts, setExperts] = useState<ExpertProfile[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [selected, setSelected] = useState<Consultation | null>(null);
  const [responses, setResponses] = useState<ConsultationResponse[]>([]);
  const [loading, setLoading] = useState(true);

  // New question form
  const [topic, setTopic] = useState(CONSULTATION_TOPICS[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [county, setCounty] = useState(userAccount?.county || 'Nakuru');
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Reply box
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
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
    if (!item.id) return;
    try {
      const msgs = await listConsultationResponses(
        item.id,
        !isAdmin && !isVerifiedExpert ? item.farmerId : undefined
      );
      setResponses(msgs);
    } catch (err) {
      showToast('error', 'Could not load responses', formatFriendlyError(err));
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
    try {
      const imageUrls: string[] = [];
      for (const file of photos.slice(0, 3)) {
        const url = await uploadImageToStorage('consultations', firebaseUser.uid, file);
        imageUrls.push(url);
      }

      await createConsultation({
        farmerId: firebaseUser.uid,
        farmerName: userAccount?.fullName || firebaseUser.displayName || 'Farmer',
        county,
        topic,
        title: title.trim(),
        description: description.trim(),
        imageUrls,
      });

      setTitle('');
      setDescription('');
      setPhotos([]);
      showToast('success', 'Consultation submitted', 'Your question is now Pending expert review.');
      await loadData();
    } catch (err) {
      showToast('error', 'Submission failed', formatFriendlyError(err));
    } finally {
      setSubmitting(false);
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
          are private between you, verified experts, and administrators.
        </p>
      </div>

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

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Attach Photos (Up to 3, max 5MB each)
                  </label>
                  <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 px-3.5 py-2.5 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                    <Upload className="w-4 h-4 text-[#1A6B3C]" />
                    <span>
                      {photos.length > 0
                        ? `${photos.length} photo(s) selected`
                        : 'Select leaf, pest, or soil photos'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => setPhotos(Array.from(e.target.files || []).slice(0, 3))}
                    />
                  </label>
                </div>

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
            <div className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4">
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

              <p className="text-sm text-slate-700 whitespace-pre-line">{selected.description}</p>

              {selected.imageUrls && selected.imageUrls.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {selected.imageUrls.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200">
                      <SafeImage
                        src={sanitizeImageUrl(url, '')}
                        alt={`Consultation attachment ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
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
