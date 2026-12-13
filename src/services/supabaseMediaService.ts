import { auth } from '../firebase/config';

export type MediaCategory = 'product' | 'profile' | 'article' | 'consultation';
export type MediaEntityType = 'product' | 'user_profile' | 'article' | 'consultation';

export interface MediaUploadProgress {
  fileIndex: number;
  totalFiles: number;
  fileName: string;
  percent: number;
}

export interface UploadedMediaResult {
  assetId: string;
  bucketId: string;
  storagePath: string;
  canonicalUrl: string;
}

interface SignUploadResponse {
  assetId: string;
  bucketId: string;
  storagePath: string;
  signedUrl: string;
  token: string;
  canonicalUrl: string;
}

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

export function formatBytesToMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isPrivateSupabaseMediaUrl(url: string | undefined): boolean {
  if (!url) return false;
  return url.includes('/storage/v1/object/authenticated/mkulima-private-media/');
}

export function isSupabaseMediaUrl(url: string | undefined): boolean {
  if (!url) return false;
  return (
    url.includes('/storage/v1/object/public/mkulima-public-media/') ||
    url.includes('/storage/v1/object/authenticated/mkulima-private-media/')
  );
}

export function validateImageFile(file: File): string | null {
  if (!file) {
    return 'No file selected.';
  }
  if (file.size === 0) {
    return `"${file.name}" is empty (0 bytes). Please choose a valid image file.`;
  }
  const mime = file.type.toLowerCase();
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime =
    (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime) || mime === 'image/jpg';

  if (!hasAllowedMime && !(mime === '' && hasAllowedExt)) {
    return `"${file.name}" is not a supported image format. Please upload a JPG, PNG, or WebP image.`;
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `"${file.name}" is ${formatBytesToMb(file.size)}, which exceeds the 5 MB limit.`;
  }
  return null;
}

function normalizeClientMimeType(file: File): 'image/jpeg' | 'image/png' | 'image/webp' {
  const mime = file.type.trim().toLowerCase();
  if (mime === 'image/png') return 'image/png';
  if (mime === 'image/webp') return 'image/webp';
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'image/jpeg';

  const lower = file.name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

async function getVerifiedIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('You must be signed in to upload or access protected media.');
  }
  if (!user.emailVerified) {
    throw new Error('Please verify your email address before uploading media.');
  }
  return user.getIdToken();
}

async function postAuthorizedJson<TResponse>(
  endpoint: string,
  payload: Record<string, unknown>
): Promise<TResponse> {
  const idToken = await getVerifiedIdToken();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(payload),
  });

  const rawText = await response.text().catch(() => '');
  let parsed: { error?: string } & Record<string, unknown> = {};
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as { error?: string } & Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }

  if (!response.ok) {
    const jsonErr = typeof parsed.error === 'string' && parsed.error.trim() ? parsed.error.trim() : '';
    const plainTextSnippet =
      !jsonErr && rawText && !rawText.trim().startsWith('<')
        ? rawText.trim().replace(/\s+/g, ' ').slice(0, 180)
        : '';
    throw new Error(
      jsonErr ||
        (plainTextSnippet
          ? `Media request failed (HTTP ${response.status}): ${plainTextSnippet}`
          : `Media request failed (HTTP ${response.status}).`)
    );
  }

  return parsed as TResponse;
}

function mapStorageUploadError(status: number, rawResponseText: string): string {
  let message = '';
  try {
    const parsed = JSON.parse(rawResponseText) as { message?: string; error?: string };
    message = (parsed.message || parsed.error || '').trim();
  } catch {
    message = rawResponseText.trim();
  }

  const lower = message.toLowerCase();
  if (status === 413 || lower.includes('payload too large') || lower.includes('size')) {
    return 'Image exceeds the maximum 5 MB upload size limit.';
  }
  if (status === 415 || lower.includes('mime') || lower.includes('content-type')) {
    return 'Unsupported image format. Please upload a valid JPG, PNG, or WebP file.';
  }
  if (status === 401 || status === 403 || lower.includes('token') || lower.includes('expired')) {
    return 'Upload authorization expired or was rejected. Please retry your upload.';
  }
  if (status === 409 || lower.includes('already exists')) {
    return 'A storage path collision occurred. Please retry the upload.';
  }
  return message ? `Supabase upload failed: ${message}` : `Supabase upload failed (HTTP ${status}).`;
}

function uploadFileDirectToSignedUrl(
  signedUrl: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('cacheControl', '3600');
    formData.append('', file);

    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl);
    xhr.timeout = 45000;
    xhr.setRequestHeader('x-upsert', 'false');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && onProgress) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }
      reject(new Error(mapStorageUploadError(xhr.status, xhr.responseText || '')));
    };

    xhr.onerror = () => {
      reject(
        new Error(
          'Network error while uploading image to Supabase Storage. Check your connection and retry.'
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error('Image upload timed out. Try a smaller photo or a stronger connection.'));
    };

    xhr.send(formData);
  });
}

export async function uploadImageToSupabase(
  category: MediaCategory,
  file: File,
  onProgress?: (percent: number) => void,
  options?: { entityId?: string; onboardingRole?: 'farmer' | 'buyer' | 'expert' }
): Promise<UploadedMediaResult> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  onProgress?.(5);

  const signed = await postAuthorizedJson<SignUploadResponse>('/api/media/sign-upload', {
    category,
    mimeType: normalizeClientMimeType(file),
    sizeBytes: file.size,
    fileName: file.name,
    entityId: options?.entityId,
    onboardingRole: options?.onboardingRole,
  });

  try {
    await uploadFileDirectToSignedUrl(signed.signedUrl, file, (pct) => {
      // Scale XHR upload between 10% and 99% since signing already succeeded
      const scaled = Math.max(10, Math.min(99, pct));
      onProgress?.(scaled);
    });
    onProgress?.(100);
  } catch (err) {
    // Clean up pending media_assets row if direct upload failed
    await rollbackUploadedAssets([signed.assetId]);
    throw err;
  }

  return {
    assetId: signed.assetId,
    bucketId: signed.bucketId,
    storagePath: signed.storagePath,
    canonicalUrl: signed.canonicalUrl,
  };
}

export async function uploadMultipleImagesToSupabase(
  category: MediaCategory,
  files: File[],
  onProgress?: (progress: MediaUploadProgress) => void,
  options?: { entityId?: string; onboardingRole?: 'farmer' | 'buyer' | 'expert' }
): Promise<UploadedMediaResult[]> {
  if (files.length === 0) return [];

  for (const file of files) {
    const err = validateImageFile(file);
    if (err) throw new Error(err);
  }

  const results: UploadedMediaResult[] = [];
  try {
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const uploaded = await uploadImageToSupabase(
        category,
        file,
        (filePct) => {
          if (onProgress) {
            const overall = Math.round(((i + filePct / 100) / files.length) * 100);
            onProgress({
              fileIndex: i,
              totalFiles: files.length,
              fileName: file.name,
              percent: overall,
            });
          }
        },
        options
      );
      results.push(uploaded);
    }
    return results;
  } catch (err) {
    if (results.length > 0) {
      await rollbackUploadedAssets(results.map((r) => r.assetId));
    }
    throw err;
  }
}

export async function confirmUploadedAssets(params: {
  assetIds: string[];
  entityType: MediaEntityType;
  entityId: string;
  replacedUrls?: string[];
}): Promise<void> {
  const uniqueReplaced = (params.replacedUrls || []).filter((url) => isSupabaseMediaUrl(url));
  if (params.assetIds.length === 0 && uniqueReplaced.length === 0) {
    return;
  }
  await postAuthorizedJson('/api/media/confirm', {
    assetIds: params.assetIds,
    entityType: params.entityType,
    entityId: params.entityId,
    replacedUrls: uniqueReplaced,
  });
}

export async function rollbackUploadedAssets(assetIds: string[]): Promise<void> {
  const cleanIds = assetIds.filter(Boolean);
  if (cleanIds.length === 0) return;
  try {
    await postAuthorizedJson('/api/media/delete', {
      assetIds: cleanIds,
      isRollback: true,
    });
  } catch (err) {
    console.warn('[supabaseMediaService] rollback cleanup warning:', err);
  }
}

export async function deleteMediaByUrls(urls: string[]): Promise<void> {
  const targetUrls = urls.filter((url) => isSupabaseMediaUrl(url));
  if (targetUrls.length === 0) return;
  try {
    await postAuthorizedJson('/api/media/delete', {
      urls: targetUrls,
      isRollback: false,
    });
  } catch (err) {
    console.warn('[supabaseMediaService] media delete warning:', err);
  }
}

export async function resolvePrivateMediaUrls(
  consultationId: string,
  urls: string[]
): Promise<Record<string, string>> {
  const cleanUrls = urls.filter(Boolean);
  if (!consultationId || cleanUrls.length === 0) return {};

  const privateUrls = cleanUrls.filter((u) => isPrivateSupabaseMediaUrl(u));
  if (privateUrls.length === 0) {
    return Object.fromEntries(cleanUrls.map((u) => [u, u]));
  }

  const result = await postAuthorizedJson<{ signedUrls: Record<string, string> }>(
    '/api/media/sign-read',
    {
      consultationId,
      urls: cleanUrls,
    }
  );

  return result.signedUrls || {};
}

export interface AdminMediaAsset {
  id: string;
  owner_uid: string;
  owner_role: string;
  media_category: MediaCategory;
  entity_type: MediaEntityType;
  entity_id: string | null;
  bucket_id: string;
  storage_path: string;
  public_url: string | null;
  previewUrl?: string | null;
  original_filename: string | null;
  mime_type: string;
  size_bytes: number;
  status: 'pending' | 'active' | 'replaced' | 'deleted';
  created_at?: string;
}

export interface AdminMediaAuditLog {
  id?: string | number;
  asset_id: string | null;
  actor_uid: string;
  action: string;
  details?: Record<string, unknown> | null;
  created_at?: string;
}

export async function listAdminMediaAssets(options?: {
  category?: string;
  status?: string;
  limit?: number;
}): Promise<{ assets: AdminMediaAsset[]; auditLogs: AdminMediaAuditLog[] }> {
  return postAuthorizedJson<{ assets: AdminMediaAsset[]; auditLogs: AdminMediaAuditLog[] }>(
    '/api/media/list',
    {
      category: options?.category || 'all',
      status: options?.status || 'all',
      limit: options?.limit || 80,
    }
  );
}

export async function deleteMediaByAssetIds(assetIds: string[]): Promise<string[]> {
  const cleanIds = assetIds.filter(Boolean);
  if (cleanIds.length === 0) return [];
  const res = await postAuthorizedJson<{ deletedIds?: string[] }>('/api/media/delete', {
    assetIds: cleanIds,
    isRollback: false,
  });
  return res.deletedIds || [];
}

