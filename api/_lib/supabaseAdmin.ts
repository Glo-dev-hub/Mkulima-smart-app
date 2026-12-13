import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { HttpError } from './http.js';

export type MediaCategory = 'product' | 'profile' | 'article' | 'consultation';
export type EntityType = 'product' | 'user_profile' | 'article' | 'consultation';
export type OwnerRole = 'farmer' | 'buyer' | 'expert' | 'admin';
export type MediaStatus = 'pending' | 'active' | 'replaced' | 'deleted';
export type MediaAuditAction = 'sign_upload' | 'activate' | 'replace' | 'delete' | 'orphan_purge';

export const PUBLIC_MEDIA_BUCKET = 'mkulima-public-media';
export const PRIVATE_MEDIA_BUCKET = 'mkulima-private-media';
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

interface CategoryConfig {
  bucketId: typeof PUBLIC_MEDIA_BUCKET | typeof PRIVATE_MEDIA_BUCKET;
  folder: string;
  defaultEntityType: EntityType;
}

export const MEDIA_CATEGORY_CONFIG: Record<MediaCategory, CategoryConfig> = {
  product: {
    bucketId: PUBLIC_MEDIA_BUCKET,
    folder: 'products',
    defaultEntityType: 'product',
  },
  profile: {
    bucketId: PUBLIC_MEDIA_BUCKET,
    folder: 'profiles',
    defaultEntityType: 'user_profile',
  },
  article: {
    bucketId: PUBLIC_MEDIA_BUCKET,
    folder: 'articles',
    defaultEntityType: 'article',
  },
  consultation: {
    bucketId: PRIVATE_MEDIA_BUCKET,
    folder: 'consultations',
    defaultEntityType: 'consultation',
  },
};

export interface MediaAssetRow {
  id: string;
  owner_uid: string;
  owner_role: OwnerRole;
  media_category: MediaCategory;
  entity_type: EntityType;
  entity_id: string | null;
  bucket_id: string;
  storage_path: string;
  public_url: string | null;
  original_filename: string | null;
  mime_type: AllowedImageMimeType;
  size_bytes: number;
  status: MediaStatus;
}

let cachedClient: SupabaseClient | null = null;
let cachedSupabaseUrl = '';

export function getSupabaseUrl(): string {
  const raw = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw || !raw.startsWith('https://')) {
    throw new HttpError(
      503,
      'Supabase storage backend is not configured. Set SUPABASE_URL in server environment variables.'
    );
  }
  return raw;
}

export function getSupabaseAdmin(): { client: SupabaseClient; supabaseUrl: string } {
  const supabaseUrl = getSupabaseUrl();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!serviceRoleKey) {
    throw new HttpError(
      503,
      'Supabase storage backend is not configured. Set SUPABASE_SERVICE_ROLE_KEY in server environment variables.'
    );
  }

  if (!cachedClient || cachedSupabaseUrl !== supabaseUrl) {
    cachedSupabaseUrl = supabaseUrl;
    cachedClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return { client: cachedClient, supabaseUrl };
}

export function isValidMediaCategory(value: unknown): value is MediaCategory {
  return (
    value === 'product' ||
    value === 'profile' ||
    value === 'article' ||
    value === 'consultation'
  );
}

export function isValidEntityType(value: unknown): value is EntityType {
  return (
    value === 'product' ||
    value === 'user_profile' ||
    value === 'article' ||
    value === 'consultation'
  );
}

export function normalizeImageMimeType(rawMime: unknown, fileName: unknown): AllowedImageMimeType {
  const mime = typeof rawMime === 'string' ? rawMime.trim().toLowerCase() : '';
  if (mime === 'image/jpg' || mime === 'image/jpeg') return 'image/jpeg';
  if (mime === 'image/png') return 'image/png';
  if (mime === 'image/webp') return 'image/webp';

  if (mime === '' && typeof fileName === 'string') {
    const lower = fileName.trim().toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.webp')) return 'image/webp';
  }

  throw new HttpError(400, 'Unsupported image format. Only JPG, PNG, and WebP images are allowed.');
}

export function extensionForMime(mime: AllowedImageMimeType): 'jpg' | 'png' | 'webp' {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

export function sanitizeFilename(rawName: unknown, fallbackExt: string): string {
  const raw = typeof rawName === 'string' ? rawName.trim() : '';
  const base = raw
    .replace(/[/\\]/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 140);
  return base || `upload.${fallbackExt}`;
}

export function sanitizeSafeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function buildCanonicalMediaUrl(
  client: SupabaseClient,
  supabaseUrl: string,
  bucketId: string,
  storagePath: string
): string {
  if (bucketId === PUBLIC_MEDIA_BUCKET) {
    const { data } = client.storage.from(bucketId).getPublicUrl(storagePath);
    return data.publicUrl;
  }
  return `${supabaseUrl}/storage/v1/object/authenticated/${bucketId}/${storagePath}`;
}

export function extractStorageLocationFromUrl(
  supabaseUrl: string,
  rawUrl: string
): { bucketId: string; storagePath: string } | null {
  try {
    const expectedOrigin = new URL(supabaseUrl).origin;
    const parsed = new URL(rawUrl.trim());
    if (parsed.origin !== expectedOrigin) {
      return null;
    }

    const publicPrefix = `/storage/v1/object/public/${PUBLIC_MEDIA_BUCKET}/`;
    const authPrefix = `/storage/v1/object/authenticated/${PRIVATE_MEDIA_BUCKET}/`;

    if (parsed.pathname.startsWith(publicPrefix)) {
      const storagePath = decodeURIComponent(parsed.pathname.slice(publicPrefix.length));
      if (!storagePath || storagePath.includes('..') || storagePath.startsWith('/')) return null;
      return { bucketId: PUBLIC_MEDIA_BUCKET, storagePath };
    }

    if (parsed.pathname.startsWith(authPrefix)) {
      const storagePath = decodeURIComponent(parsed.pathname.slice(authPrefix.length));
      if (!storagePath || storagePath.includes('..') || storagePath.startsWith('/')) return null;
      return { bucketId: PRIVATE_MEDIA_BUCKET, storagePath };
    }

    return null;
  } catch {
    return null;
  }
}

export async function recordMediaAuditLog(
  client: SupabaseClient,
  entry: {
    assetId?: string | null;
    actorUid: string;
    action: MediaAuditAction;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    const payload = {
      asset_id: entry.assetId ?? null,
      actor_uid: entry.actorUid,
      action: entry.action,
      details: entry.details ?? {},
    };
    const { error } = await client.from('media_audit_logs').insert(payload);
    if (error) {
      // Fallback if schema uses metadata instead of details, or omits details column
      if (error.code === '42703' || error.code === 'PGRST204') {
        const retry = await client.from('media_audit_logs').insert({
          asset_id: entry.assetId ?? null,
          actor_uid: entry.actorUid,
          action: entry.action,
        });
        if (retry.error) {
          console.warn('[media_audit_logs] insert warning:', retry.error.message);
        }
      } else {
        console.warn('[media_audit_logs] insert warning:', error.message);
      }
    }
  } catch (err) {
    console.warn('[media_audit_logs] unexpected error:', err);
  }
}
