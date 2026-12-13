import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  BookOpen,
  Lock,
  MessageSquare,
  RefreshCw,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { DashboardLayout, SidebarNavItem } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  addConsultationResponse,
  createArticle,
  listConsultationResponses,
  listExpertConsultations,
  saveExpertProfile,
  updateConsultationStatus,
} from '../services/firestoreService';
import {
  Consultation,
  ConsultationResponse,
  ConsultationStatus,
  KENYA_COUNTIES,
  KNOWLEDGE_SECTIONS,
  KnowledgeSection,
} from '../types';
import { formatFirestoreDate, sanitizeImageUrl } from '../utils/formatters';
import { formatFriendlyError } from '../firebase/errors';
import {
  MediaUploadProgress,
  confirmUploadedAssets,
  isPrivateSupabaseMediaUrl,
  resolvePrivateMediaUrls,
  rollbackUploadedAssets,
  uploadImageToSupabase,
} from '../services/supabaseMediaService';
import { ImageUploader } from '../components/ImageUploader';
import { SafeImage } from '../components/SafeImage';
import { KENYAN_AGRI_REFERENCE_GUIDES } from '../data/kenyanAgriGuides';

export const ExpertDashboard: React.FC = () => {
  const { firebaseUser, expertProfile, isVerifiedExpert, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const threadRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState('consultations');
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Consultation | null>(null);
  const [responses, setResponses] = useState<ConsultationResponse[]>([]);
  const [replyText, setReplyText] = useState('');
  const [statusUpdate, setStatusUpdate] = useState<ConsultationStatus>('In Progress');

  // Publish guide form
  const [artTitle, setArtTitle] = useState('');
  const [artSection, setArtSection] = useState<KnowledgeSection>('Crop Production');
  const [artTopic, setArtTopic] = useState('');
  const [artSummary, setArtSummary] = useState('');
  const [artContent, setArtContent] = useState('');
  const [artExistingImageUrls, setArtExistingImageUrls] = useState<string[]>([]);
  const [artImageFiles, setArtImageFiles] = useState<File[]>([]);
  const [artUploadProgress, setArtUploadProgress] = useState<MediaUploadProgress | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [resolvedImageMap, setResolvedImageMap] = useState<Record<string, string>>({});
  const [loadingAttachments, setLoadingAttachments] = useState(false);

  // Profile
  const [fullName, setFullName] = useState(expertProfile?.fullName || '');
  const [specialty, setSpecialty] = useState(expertProfile?.specialty || '');
  const [qualifications, setQualifications] = useState(expertProfile?.qualifications || '');
  const [county, setCounty] = useState(expertProfile?.county || 'Nakuru');
  const [yearsExperience, setYearsExperience] = useState(String(expertProfile?.yearsExperience ?? 2));
  const [bio, setBio] = useState(expertProfile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadConsultations = useCallback(async () => {
    if (!isVerifiedExpert) {
      setConsultations([]);
      setLoadError(null);
      return;
    }
    setLoadError(null);
    try {
      const items = await listExpertConsultations();
      setConsultations(items);
    } catch {
      setConsultations([]);
      setLoadError('Could not load farmer consultations right now.');
    }
  }, [isVerifiedExpert]);

  useEffect(() => {
    void loadConsultations();
  }, [loadConsultations]);

  useEffect(() => {
    if (expertProfile) {
      setFullName(expertProfile.fullName);
      setSpecialty(expertProfile.specialty);
      setQualifications(expertProfile.qualifications);
      setCounty(expertProfile.county);
      setYearsExperience(String(expertProfile.yearsExperience ?? 2));
      setBio(expertProfile.bio || '');
    }
  }, [expertProfile]);

  const openThread = async (item: Consultation) => {
    setSelected(item);
    setStatusUpdate(item.status);
    setResolvedImageMap({});
    setTimeout(() => {
      if (window.innerWidth < 1024 && threadRef.current) {
        threadRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
    if (!item.id) return;
    const hasPrivateUrls = (item.imageUrls || []).some((u) => isPrivateSupabaseMediaUrl(u));
    if (hasPrivateUrls) {
      setLoadingAttachments(true);
    }
    try {
      const [msgs, signedMap] = await Promise.all([
        listConsultationResponses(item.id),
        item.imageUrls && item.imageUrls.length > 0
          ? resolvePrivateMediaUrls(item.id, item.imageUrls).catch(() => ({}))
          : Promise.resolve({}),
      ]);
      setResponses(msgs);
      setResolvedImageMap(signedMap);
    } catch (err) {
      showToast('error', 'Could not load consultation details', formatFriendlyError(err));
    } finally {
      setLoadingAttachments(false);
    }
  };

  const handleSendResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected?.id || !firebaseUser || !replyText.trim()) return;
    try {
      await addConsultationResponse(
        {
          consultationId: selected.id,
          farmerId: selected.farmerId,
          authorId: firebaseUser.uid,
          authorName: expertProfile?.fullName || 'Agricultural Expert',
          authorRole: 'expert',
          message: replyText.trim(),
        },
        selected.title
      );
      await updateConsultationStatus(
        selected.id,
        {
          status: statusUpdate,
          assignedExpertId: firebaseUser.uid,
          assignedExpertName: expertProfile?.fullName || 'Agricultural Expert',
        },
        selected.farmerId,
        selected.title
      );
      setReplyText('');
      showToast('success', 'Response sent to farmer');
      await loadConsultations();
      const msgs = await listConsultationResponses(selected.id).catch(() => []);
      setResponses(msgs);
    } catch (err) {
      showToast('error', 'Response failed', formatFriendlyError(err));
    }
  };

  const handlePublishGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isVerifiedExpert) return;
    setPublishing(true);
    setArtUploadProgress(null);
    const uploadedAssetIds: string[] = [];
    try {
      let imageUrl: string | undefined = artExistingImageUrls[0] || undefined;
      if (artImageFiles.length > 0) {
        const file = artImageFiles[0];
        const uploaded = await uploadImageToSupabase('article', file, (percent) =>
          setArtUploadProgress({
            fileIndex: 0,
            totalFiles: 1,
            fileName: file.name,
            percent,
          })
        );
        imageUrl = uploaded.canonicalUrl;
        uploadedAssetIds.push(uploaded.assetId);
      }

      const articleId = await createArticle({
        title: artTitle.trim(),
        section: artSection,
        topic: artTopic.trim(),
        summary: artSummary.trim(),
        content: artContent.trim(),
        imageUrl,
        authorId: firebaseUser.uid,
        authorName: expertProfile?.fullName || 'Agricultural Expert',
        published: true,
        readTimeMinutes: Math.max(2, Math.round(artContent.trim().split(/\s+/).length / 150)),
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
      setArtExistingImageUrls([]);
      setArtImageFiles([]);
      showToast('success', 'Educational guide published to Knowledge Centre');
    } catch (err) {
      if (uploadedAssetIds.length > 0) {
        await rollbackUploadedAssets(uploadedAssetIds);
      }
      showToast('error', 'Failed to publish guide', formatFriendlyError(err));
    } finally {
      setPublishing(false);
      setArtUploadProgress(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setSavingProfile(true);
    try {
      await saveExpertProfile(
        firebaseUser.uid,
        {
          fullName: fullName.trim(),
          specialty: specialty.trim(),
          qualifications: qualifications.trim(),
          county,
          yearsExperience: Number(yearsExperience) || 1,
          bio: bio.trim() || undefined,
        },
        Boolean(expertProfile)
      );
      await refreshProfile();
      showToast('success', 'Expert profile updated');
    } catch (err) {
      showToast('error', 'Update failed', formatFriendlyError(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems: SidebarNavItem[] = [
    {
      id: 'consultations',
      label: 'Consultations',
      icon: <MessageSquare className="w-4 h-4" />,
      badge: consultations.filter((c) => c.status !== 'Closed').length,
    },
    { id: 'publish', label: 'Publish Guide', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'profile', label: 'Expert Profile', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <DashboardLayout
      title={`Expert Portal · ${expertProfile?.fullName || 'Agronomist'}`}
      subtitle={isVerifiedExpert ? 'Verified Agricultural Expert' : 'Verification Pending'}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {!isVerifiedExpert && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-950">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
          <div>
            <strong>Pending Administrative Verification:</strong> Your expert credentials are awaiting
            review by an administrator. Once verified, you will gain full access to answer farmer
            consultations and publish Knowledge Centre guides.
          </div>
        </div>
      )}

      {loadError && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadConsultations()}
            className="inline-flex items-center gap-1.5 font-semibold text-[#0E3A26] hover:underline"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {activeTab === 'consultations' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#17201b]">
              Farmer Consultations
            </h2>
            {!isVerifiedExpert ? (
              <p className="text-sm text-slate-600">
                Verification required before viewing farmer consultations.
              </p>
            ) : consultations.length === 0 ? (
              <p className="text-sm text-slate-600">No farmer consultations submitted yet.</p>
            ) : (
              consultations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => void openThread(c)}
                  className={`w-full text-left rounded-xl border p-4 ${
                    selected?.id === c.id
                      ? 'border-[#0E3A26] bg-[#e9f2ec]'
                      : 'border-[#dce4de] bg-white'
                  }`}
                >
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>
                      {c.topic} · {c.county}
                    </span>
                    <span className="font-semibold text-[#0E3A26]">{c.status}</span>
                  </div>
                  <div className="mt-1 font-bold text-sm text-[#17201b]">{c.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Farmer: {c.farmerName}</div>
                </button>
              ))
            )}
          </div>

          <div ref={threadRef} className="lg:col-span-7">
            {selected ? (
              <div className="rounded-xl bg-white border border-[#dce4de] p-6 space-y-4">
                <h3 className="text-lg font-bold text-[#17201b]">{selected.title}</h3>
                <p className="text-sm text-slate-700 whitespace-pre-line">{selected.description}</p>
                {selected.imageUrls && selected.imageUrls.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Lock className="w-3.5 h-3.5 text-[#1A6B3C]" />
                      <span>Protected field attachment — temporary signed access</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {selected.imageUrls.map((url, idx) => {
                        const isPrivate = isPrivateSupabaseMediaUrl(url);
                        const displayUrl = isPrivate ? resolvedImageMap[url] || '' : url;
                        return (
                          <div
                            key={`${url}-${idx}`}
                            className="aspect-square rounded-lg overflow-hidden border border-[#dce4de] bg-slate-50"
                          >
                            {isPrivate && loadingAttachments && !displayUrl ? (
                              <div className="w-full h-full animate-pulse bg-slate-100" />
                            ) : (
                              <SafeImage
                                src={sanitizeImageUrl(displayUrl, '')}
                                alt={`Crop photo ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  {responses.map((r) => (
                    <div key={r.id} className="rounded-lg bg-[#f7f9f7] border border-[#dce4de] p-3 text-xs">
                      <div className="font-bold text-[#0E3A26]">
                        {r.authorName} · {formatFirestoreDate(r.createdAt)}
                      </div>
                      <p className="mt-1 text-slate-700">{r.message}</p>
                    </div>
                  ))}
                </div>

                {selected.status !== 'Closed' && (
                  <form onSubmit={(e) => void handleSendResponse(e)} className="space-y-3 pt-2">
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-semibold text-slate-700">Set Status:</label>
                      <select
                        value={statusUpdate}
                        onChange={(e) => setStatusUpdate(e.target.value as ConsultationStatus)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                      >
                        <option value="Assigned">Assigned</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Answered">Answered</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write practical agronomic or veterinary guidance..."
                      className="w-full rounded-lg border border-slate-300 p-3 text-sm"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-[#0E3A26] px-5 py-2 text-sm font-semibold text-white"
                    >
                      Send Expert Response
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-white border border-[#dce4de] p-8 text-center text-sm text-slate-500">
                  Select a farmer consultation on the left to review attached field photos and post recommendations.
                </div>
                <div className="rounded-xl bg-white border border-[#dce4de] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#17201b]">
                      Field Diagnostic Reference Library
                    </h3>
                    <Link to="/knowledge" className="text-xs font-semibold text-[#1A6B3C]">
                      Open Knowledge Centre →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {KENYAN_AGRI_REFERENCE_GUIDES.slice(0, 4).map((g) => (
                      <Link
                        key={g.id}
                        to={`/knowledge?article=${encodeURIComponent(g.id)}`}
                        className="rounded-lg border border-[#dce4de] p-3 hover:border-[#1A6B3C] transition-colors"
                      >
                        <div className="text-[11px] font-medium text-[#1A6B3C]">
                          {g.section} · {g.topic}
                        </div>
                        <div className="text-xs font-bold text-[#17201b] mt-0.5 line-clamp-2">
                          {g.title}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'publish' && (
        <div className="max-w-2xl rounded-xl bg-white border border-[#dce4de] p-6">
          <h2 className="font-display text-2xl font-bold text-[#17201b]">
            Publish Agricultural Guide
          </h2>
          {!isVerifiedExpert ? (
            <p className="mt-2 text-sm text-slate-600">
              Only verified experts can publish educational content.
            </p>
          ) : (
            <form onSubmit={(e) => void handlePublishGuide(e)} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={artTitle}
                  onChange={(e) => setArtTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Topic *</label>
                  <input
                    type="text"
                    required
                    value={artTopic}
                    onChange={(e) => setArtTopic(e.target.value)}
                    placeholder="e.g. Drip Irrigation"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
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
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Guide Content *
                </label>
                <textarea
                  rows={6}
                  required
                  value={artContent}
                  onChange={(e) => setArtContent(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <ImageUploader
                label="Guide Cover Image (Optional)"
                maxFiles={1}
                existingUrls={artExistingImageUrls}
                onChangeExistingUrls={setArtExistingImageUrls}
                pendingFiles={artImageFiles}
                onChangePendingFiles={setArtImageFiles}
                uploading={publishing}
                uploadProgress={artUploadProgress}
              />
              <button
                type="submit"
                disabled={publishing}
                className="rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {publishing ? 'Publishing...' : 'Publish Guide'}
              </button>
            </form>
          )}
        </div>
      )}

      {activeTab === 'profile' && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="max-w-2xl rounded-xl bg-white border border-[#dce4de] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-[#17201b]">Expert Profile</h2>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1A6B3C]">
              <Award className="w-4 h-4" />
              {isVerifiedExpert ? 'Verified' : 'Pending Review'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Specialty</label>
              <input
                type="text"
                required
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Qualifications</label>
              <input
                type="text"
                required
                value={qualifications}
                onChange={(e) => setQualifications(e.target.value)}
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
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Years Experience
            </label>
            <input
              type="number"
              min="0"
              value={yearsExperience}
              onChange={(e) => setYearsExperience(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1A6B3C] disabled:opacity-60"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}
    </DashboardLayout>
  );
};
