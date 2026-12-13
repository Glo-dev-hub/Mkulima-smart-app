import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ImagePlus, RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  MediaUploadProgress,
  formatBytesToMb,
  validateImageFile,
} from '../services/supabaseMediaService';
import { SafeImage } from './SafeImage';

interface ImageUploaderProps {
  label: string;
  helperText?: string;
  maxFiles?: number;
  existingUrls: string[];
  onChangeExistingUrls: (urls: string[]) => void;
  pendingFiles: File[];
  onChangePendingFiles: (files: File[]) => void;
  uploading?: boolean;
  uploadProgress?: MediaUploadProgress | null;
  disabled?: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  label,
  helperText = 'JPG, PNG, or WebP · max 5 MB per image',
  maxFiles = 5,
  existingUrls,
  onChangeExistingUrls,
  pendingFiles,
  onChangePendingFiles,
  uploading = false,
  uploadProgress = null,
  disabled = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const filePreviews = useMemo(
    () =>
      pendingFiles.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    [pendingFiles]
  );

  useEffect(() => {
    return () => {
      filePreviews.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [filePreviews]);

  const handleFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValidationError(null);
    const chosen = Array.from(e.target.files || []);
    e.target.value = '';
    if (chosen.length === 0) return;

    const validFiles: File[] = [];
    const errors: string[] = [];

    for (const file of chosen) {
      const err = validateImageFile(file);
      if (err) {
        errors.push(err);
      } else {
        validFiles.push(file);
      }
    }

    if (errors.length > 0) {
      setValidationError(errors[0]);
    }

    if (validFiles.length === 0) return;

    if (maxFiles === 1) {
      // Single-image mode: selecting a new file cleanly stages a replacement
      onChangePendingFiles([validFiles[0]]);
      return;
    }

    const remainingSlots = Math.max(0, maxFiles - existingUrls.length - pendingFiles.length);
    if (remainingSlots === 0) {
      setValidationError(
        `Maximum of ${maxFiles} images reached. Remove an existing photo to add or replace one.`
      );
      return;
    }

    const accepted = validFiles.slice(0, remainingSlots);
    if (validFiles.length > remainingSlots) {
      setValidationError(`Only ${remainingSlots} more image(s) could be added (max ${maxFiles}).`);
    }
    onChangePendingFiles([...pendingFiles, ...accepted]);
  };

  const removeExistingUrl = (index: number) => {
    setValidationError(null);
    onChangeExistingUrls(existingUrls.filter((_, idx) => idx !== index));
  };

  const removePendingFile = (index: number) => {
    setValidationError(null);
    onChangePendingFiles(pendingFiles.filter((_, idx) => idx !== index));
  };

  const totalCount =
    maxFiles === 1
      ? pendingFiles.length > 0
        ? 1
        : existingUrls.length
      : existingUrls.length + pendingFiles.length;

  const canAddMore = maxFiles === 1 || totalCount < maxFiles;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-slate-700">{label}</label>
        <span className="text-[11px] text-slate-500">
          {totalCount}/{maxFiles} · {helperText}
        </span>
      </div>

      {/* Existing saved images */}
      {(existingUrls.length > 0 || filePreviews.length > 0) && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {existingUrls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative rounded-lg border border-[#dce4de] bg-slate-50 overflow-hidden group"
            >
              <div className="aspect-[4/3]">
                <SafeImage src={url} alt={`Saved photo ${idx + 1}`} className="w-full h-full object-cover" />
              </div>
              <div className="px-2 py-1 bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-emerald-800 truncate">
                  {maxFiles === 1 && pendingFiles.length > 0 ? 'Will be replaced' : 'Saved'}
                </span>
                <button
                  type="button"
                  disabled={uploading || disabled}
                  onClick={() => removeExistingUrl(idx)}
                  aria-label={`Remove saved image ${idx + 1}`}
                  className="text-red-600 hover:text-red-800 p-0.5 disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}

          {filePreviews.map((item, idx) => (
            <div
              key={`${item.file.name}-${idx}`}
              className="relative rounded-lg border border-[#1A6B3C]/50 bg-[#e9f2ec]/40 overflow-hidden"
            >
              <div className="aspect-[4/3]">
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="px-2 py-1 bg-white border-t border-slate-100 flex items-center justify-between gap-1">
                <span className="text-[10px] text-slate-600 truncate" title={item.file.name}>
                  {formatBytesToMb(item.file.size)}
                </span>
                <button
                  type="button"
                  disabled={uploading || disabled}
                  onClick={() => removePendingFile(idx)}
                  aria-label={`Remove selected file ${item.file.name}`}
                  className="text-red-600 hover:text-red-800 p-0.5 disabled:opacity-40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload / Replace Picker */}
      {canAddMore && (
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={maxFiles > 1}
            disabled={uploading || disabled}
            onChange={handleFileSelection}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading || disabled}
            onClick={() => inputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 px-4 py-2.5 text-xs font-medium text-slate-700 hover:border-[#1A6B3C] hover:bg-[#e9f2ec]/40 transition-colors disabled:opacity-50"
          >
            {maxFiles === 1 && (existingUrls.length > 0 || pendingFiles.length > 0) ? (
              <>
                <RefreshCw className="w-4 h-4 text-[#1A6B3C]" />
                <span>Replace Image (JPG, PNG, WebP)</span>
              </>
            ) : maxFiles > 1 ? (
              <>
                <ImagePlus className="w-4 h-4 text-[#1A6B3C]" />
                <span>
                  {totalCount > 0 ? 'Add or Replace Photos' : 'Select Photos (JPG, PNG, WebP)'}
                </span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 text-[#1A6B3C]" />
                <span>Select Image (JPG, PNG, WebP)</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Upload Progress */}
      {uploading && (
        <div className="rounded-lg border border-[#dce4de] bg-[#f7f9f7] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#0E3A26] font-medium">
            <span className="truncate">
              {uploadProgress
                ? `Uploading ${uploadProgress.fileIndex + 1}/${uploadProgress.totalFiles}: ${uploadProgress.fileName}`
                : 'Uploading image securely...'}
            </span>
            <span className="font-mono-tabular shrink-0">
              {uploadProgress ? `${uploadProgress.percent}%` : '...'}
            </span>
          </div>
          <progress
            value={uploadProgress?.percent ?? 15}
            max={100}
            className="w-full h-2 rounded-full overflow-hidden accent-[#1A6B3C]"
          />
        </div>
      )}

      {/* Validation Error */}
      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{validationError}</span>
        </div>
      )}
    </div>
  );
};
