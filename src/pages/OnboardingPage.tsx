import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, ShoppingBag, Tractor } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createUserAccount,
  saveBuyerProfile,
  saveExpertProfile,
  saveFarmerProfile,
} from '../services/firestoreService';
import {
  MediaUploadProgress,
  confirmUploadedAssets,
  rollbackUploadedAssets,
  uploadImageToSupabase,
} from '../services/supabaseMediaService';
import { ImageUploader } from '../components/ImageUploader';
import { FARMING_CATEGORIES, KENYA_COUNTIES } from '../types';
import { formatFriendlyError } from '../firebase/errors';

type OnboardingRole = 'farmer' | 'buyer' | 'expert';

export const OnboardingPage: React.FC = () => {
  const { firebaseUser, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState<OnboardingRole>('farmer');
  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [county, setCounty] = useState('Nakuru');
  const [subCounty, setSubCounty] = useState('');
  const [farmingCategory, setFarmingCategory] = useState(FARMING_CATEGORIES[0]);
  const [farmSizeAcres, setFarmSizeAcres] = useState('2');
  const [existingPhotoUrls, setExistingPhotoUrls] = useState<string[]>(() =>
    firebaseUser?.photoURL ? [firebaseUser.photoURL] : []
  );
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<MediaUploadProgress | null>(null);

  // Buyer fields
  const [businessName, setBusinessName] = useState('');
  const [operatingLocation, setOperatingLocation] = useState('');
  const [producePurchased, setProducePurchased] = useState('');

  // Expert fields
  const [specialty, setSpecialty] = useState('');
  const [qualifications, setQualifications] = useState('');
  const [yearsExperience, setYearsExperience] = useState('3');
  const [bio, setBio] = useState('');

  const [saving, setSaving] = useState(false);

  if (!firebaseUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || phone.trim().length < 7) {
      showToast('error', 'Valid phone number required');
      return;
    }

    setSaving(true);
    setUploadProgress(null);
    const uploadedAssetIds: string[] = [];
    try {
      let photoUrl = existingPhotoUrls[0] || '';
      if (photoFiles.length > 0) {
        const file = photoFiles[0];
        const uploaded = await uploadImageToSupabase(
          'profile',
          file,
          (percent) =>
            setUploadProgress({
              fileIndex: 0,
              totalFiles: 1,
              fileName: file.name,
              percent,
            }),
          { entityId: firebaseUser.uid, onboardingRole: role }
        );
        photoUrl = uploaded.canonicalUrl;
        uploadedAssetIds.push(uploaded.assetId);
      }

      const displayName =
        role === 'buyer' ? businessName.trim() || fullName.trim() : fullName.trim();

      await createUserAccount(firebaseUser.uid, {
        fullName: displayName,
        email: firebaseUser.email || '',
        phone: phone.trim(),
        role,
        county,
        subCounty: subCounty.trim() || operatingLocation.trim() || undefined,
        photoUrl: photoUrl || undefined,
        profileCompleted: true,
      });

      if (role === 'farmer') {
        await saveFarmerProfile(
          firebaseUser.uid,
          {
            fullName: fullName.trim(),
            phone: phone.trim(),
            county,
            subCounty: subCounty.trim(),
            farmingCategory,
            farmSizeAcres: Number(farmSizeAcres) || 1,
            photoUrl: photoUrl || undefined,
          },
          false
        );
      } else if (role === 'buyer') {
        await saveBuyerProfile(
          firebaseUser.uid,
          {
            businessName: businessName.trim(),
            phone: phone.trim(),
            county,
            operatingLocation: operatingLocation.trim(),
            producePurchased: producePurchased.trim(),
          },
          false
        );
      } else {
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
          false
        );
      }

      if (uploadedAssetIds.length > 0) {
        await confirmUploadedAssets({
          assetIds: uploadedAssetIds,
          entityType: 'user_profile',
          entityId: firebaseUser.uid,
        });
      }

      await refreshProfile();
      showToast('success', 'Profile completed', 'Welcome to Mkulima Smart.');
      navigate(`/dashboard/${role}`, { replace: true });
    } catch (err) {
      if (uploadedAssetIds.length > 0) {
        await rollbackUploadedAssets(uploadedAssetIds);
      }
      showToast('error', 'Could not save profile', formatFriendlyError(err));
    } finally {
      setSaving(false);
      setUploadProgress(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <div className="rounded-xl bg-white border border-[#dce4de] p-6 sm:p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#1A6B3C]">
          Account Onboarding
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-[#17201b]">
          Complete Your Mkulima Smart Profile
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Select how you will use Mkulima Smart. Administrator privileges are granted separately by
          verified platform administrators.
        </p>

        {/* Role Selector */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'farmer' as const,
              title: 'Farmer',
              desc: 'List produce, track prices & consult experts',
              icon: <Tractor className="w-5 h-5" />,
            },
            {
              id: 'buyer' as const,
              title: 'Produce Buyer',
              desc: 'Source farm produce & send enquiries',
              icon: <ShoppingBag className="w-5 h-5" />,
            },
            {
              id: 'expert' as const,
              title: 'Agri Expert',
              desc: 'Respond to farmer questions (requires verification)',
              icon: <Award className="w-5 h-5" />,
            },
          ].map((option) => {
            const active = role === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setRole(option.id)}
                className={`text-left rounded-xl border p-4 transition-colors ${
                  active
                    ? 'border-[#0E3A26] bg-[#e9f2ec] text-[#0E3A26]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="mb-2">{option.icon}</div>
                <div className="text-sm font-bold">{option.title}</div>
                <div className="text-xs text-slate-600 mt-0.5 leading-snug">{option.desc}</div>
              </button>
            );
          })}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {role === 'buyer' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Name or Business Name *
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="e.g. Rift Fresh Aggregators"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+254 712 345 678"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                disabled
                value={firebaseUser.email || ''}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">County *</label>
              <select
                value={county}
                onChange={(e) => setCounty(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none bg-white"
              >
                {KENYA_COUNTIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {role === 'farmer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sub-County or Locality *
                </label>
                <input
                  type="text"
                  required
                  value={subCounty}
                  onChange={(e) => setSubCounty(e.target.value)}
                  placeholder="e.g. Molo / Njoro"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Farming Category *
                </label>
                <select
                  value={farmingCategory}
                  onChange={(e) => setFarmingCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none bg-white"
                >
                  {FARMING_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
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
                  value={farmSizeAcres}
                  onChange={(e) => setFarmSizeAcres(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                />
              </div>
            </div>
          )}

          {role === 'buyer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Operating Location / Market *
                </label>
                <input
                  type="text"
                  required
                  value={operatingLocation}
                  onChange={(e) => setOperatingLocation(e.target.value)}
                  placeholder="e.g. Wakulima Market, Nairobi"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Produce You Purchase *
                </label>
                <input
                  type="text"
                  required
                  value={producePurchased}
                  onChange={(e) => setProducePurchased(e.target.value)}
                  placeholder="e.g. Maize, Avocados, Tomatoes"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                />
              </div>
            </div>
          )}

          {role === 'expert' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Area of Specialty *
                  </label>
                  <input
                    type="text"
                    required
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="e.g. Crop Pathology & Horticulture"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Qualifications / Registration *
                  </label>
                  <input
                    type="text"
                    required
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="e.g. BSc Agronomy, Egerton University"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Years of Field Experience
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Advisory Bio
                  </label>
                  <input
                    type="text"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Brief background for farmers"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1A6B3C] focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Expert accounts start with pending verification. An administrator will review and
                verify your credentials before you can publish guides or respond to consultations.
              </p>
            </div>
          )}

          <ImageUploader
            label="Profile Photo (Optional)"
            maxFiles={1}
            existingUrls={existingPhotoUrls}
            onChangeExistingUrls={setExistingPhotoUrls}
            pendingFiles={photoFiles}
            onChangePendingFiles={setPhotoFiles}
            uploading={saving}
            uploadProgress={uploadProgress}
          />

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-[#0E3A26] py-3 text-sm font-semibold text-white hover:bg-[#1A6B3C] transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving Profile...' : 'Save & Continue to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
