import { randomUUID } from 'node:crypto';
import { verifyCallerContext } from '../_lib/firebaseAuth.js';
import { ApiRequest, ApiResponse, HttpError, handlePreflight, handleRouteError, readJsonBody, sendJson } from '../_lib/http.js';
import {
  MAX_IMAGE_SIZE_BYTES,
  MEDIA_CATEGORY_CONFIG,
  OwnerRole,
  buildCanonicalMediaUrl,
  extensionForMime,
  getSupabaseAdmin,
  isValidMediaCategory,
  normalizeImageMimeType,
  recordMediaAuditLog,
  sanitizeFilename,
  sanitizeSafeSegment,
} from '../_lib/supabaseAdmin.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (handlePreflight(req, res, ['POST'])) return;

  try {
    const auth = await verifyCallerContext(req);
    const body = await readJsonBody<{
      category?: unknown;
      mimeType?: unknown;
      sizeBytes?: unknown;
      fileName?: unknown;
      entityId?: unknown;
      onboardingRole?: unknown;
    }>(req);

    if (!isValidMediaCategory(body.category)) {
      throw new HttpError(
        400,
        'Invalid media category. Must be one of: product, profile, article, consultation.'
      );
    }

    const mimeType = normalizeImageMimeType(body.mimeType, body.fileName);
    const sizeBytes = Number(body.sizeBytes);
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_IMAGE_SIZE_BYTES) {
      throw new HttpError(400, 'Image size must be greater than 0 bytes and at most 5 MB.');
    }

    const ext = extensionForMime(mimeType);
    const originalFilename = sanitizeFilename(body.fileName, ext);

    let ownerRole: OwnerRole;
    if (auth.isAdmin) {
      ownerRole = 'admin';
    } else if (auth.userRole) {
      ownerRole = auth.userRole;
    } else if (body.category === 'profile') {
      // Allow verified users completing OnboardingPage before users/{uid} exists in Firestore
      const requestedRole = body.onboardingRole;
      ownerRole =
        requestedRole === 'buyer' || requestedRole === 'expert' || requestedRole === 'farmer'
          ? requestedRole
          : 'farmer';
    } else {
      throw new HttpError(403, 'Complete your Mkulima Smart profile before uploading media.');
    }

    // Category-specific role authorization matching firestore.rules
    if (body.category === 'article' && !auth.isAdmin && !auth.isVerifiedExpert) {
      throw new HttpError(403, 'Only administrators and verified agricultural experts can upload guide images.');
    }
    if (body.category === 'product' && !auth.isAdmin && ownerRole !== 'farmer') {
      throw new HttpError(403, 'Only farmers and administrators can upload produce listing photos.');
    }
    if (body.category === 'consultation' && !auth.hasUserProfile && !auth.isAdmin) {
      throw new HttpError(403, 'Complete your profile before uploading consultation photos.');
    }

    let entityId: string | null = null;
    if (typeof body.entityId === 'string' && body.entityId.trim()) {
      const cleanEntityId = body.entityId.trim();
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanEntityId)) {
        throw new HttpError(400, 'Invalid entityId format.');
      }
      entityId = cleanEntityId;
    }

    const config = MEDIA_CATEGORY_CONFIG[body.category];
    const safeUid = sanitizeSafeSegment(auth.uid) || 'user';
    const storagePath = `${config.folder}/${safeUid}/${Date.now()}_${randomUUID().slice(0, 8)}.${ext}`;

    const { client, supabaseUrl } = getSupabaseAdmin();

    const { data: signedData, error: signError } = await client.storage
      .from(config.bucketId)
      .createSignedUploadUrl(storagePath);

    if (signError || !signedData?.signedUrl || !signedData?.token) {
      throw new HttpError(
        502,
        `Could not prepare Supabase upload URL: ${signError?.message || 'Unknown storage error'}`
      );
    }

    const canonicalUrl = buildCanonicalMediaUrl(client, supabaseUrl, config.bucketId, storagePath);
    if (canonicalUrl.length > 600) {
      throw new HttpError(400, 'Generated media reference URL exceeds Firestore 600-character limit.');
    }

    const assetId = randomUUID();
    const { error: insertError } = await client.from('media_assets').insert({
      id: assetId,
      owner_uid: auth.uid,
      owner_role: ownerRole,
      media_category: body.category,
      entity_type: config.defaultEntityType,
      entity_id: entityId,
      bucket_id: config.bucketId,
      storage_path: storagePath,
      public_url: canonicalUrl,
      original_filename: originalFilename,
      mime_type: mimeType,
      size_bytes: Math.round(sizeBytes),
      status: 'pending',
    });

    if (insertError) {
      throw new HttpError(500, `Could not register media upload metadata: ${insertError.message}`);
    }

    await recordMediaAuditLog(client, {
      assetId,
      actorUid: auth.uid,
      action: 'sign_upload',
      details: {
        category: body.category,
        bucket_id: config.bucketId,
        storage_path: storagePath,
        mime_type: mimeType,
        size_bytes: Math.round(sizeBytes),
      },
    });

    sendJson(res, 200, {
      assetId,
      bucketId: config.bucketId,
      storagePath,
      signedUrl: signedData.signedUrl,
      token: signedData.token,
      canonicalUrl,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
}
