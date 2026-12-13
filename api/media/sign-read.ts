import { fetchFirestoreDocument, verifyCallerContext } from '../_lib/firebaseAuth.js';
import { ApiRequest, ApiResponse, HttpError, handlePreflight, handleRouteError, readJsonBody, sendJson } from '../_lib/http.js';
import {
  PRIVATE_MEDIA_BUCKET,
  extractStorageLocationFromUrl,
  getSupabaseAdmin,
} from '../_lib/supabaseAdmin.js';

const SIGNED_READ_EXPIRY_SECONDS = 300; // 5 minutes

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (handlePreflight(req, res, ['POST'])) return;

  try {
    const auth = await verifyCallerContext(req);
    const body = await readJsonBody<{
      consultationId?: unknown;
      urls?: unknown;
    }>(req);

    const consultationId = typeof body.consultationId === 'string' ? body.consultationId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(consultationId)) {
      throw new HttpError(400, 'Invalid consultationId.');
    }

    const requestedUrls = Array.from(
      new Set(
        (Array.isArray(body.urls) ? body.urls : [])
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim())
          .filter(Boolean)
      )
    );

    if (requestedUrls.length === 0) {
      sendJson(res, 200, { signedUrls: {}, expiresInSeconds: SIGNED_READ_EXPIRY_SECONDS });
      return;
    }
    if (requestedUrls.length > 5) {
      throw new HttpError(400, 'Too many URLs requested in a single batch (max 5).');
    }

    // Fetch parent consultation using caller's Firebase ID token so Firestore rules also enforce access
    const consultationDoc = await fetchFirestoreDocument(
      `consultations/${consultationId}`,
      auth.idToken
    );

    if (!consultationDoc) {
      throw new HttpError(404, 'Consultation record not found.');
    }

    const farmerId = typeof consultationDoc.farmerId === 'string' ? consultationDoc.farmerId : '';
    const assignedExpertId =
      typeof consultationDoc.assignedExpertId === 'string' ? consultationDoc.assignedExpertId : '';

    const canAccessConsultation =
      auth.isAdmin ||
      auth.isVerifiedExpert ||
      farmerId === auth.uid ||
      (Boolean(assignedExpertId) && assignedExpertId === auth.uid);

    if (!canAccessConsultation) {
      throw new HttpError(403, 'You are not authorized to view attachments for this consultation.');
    }

    const attachedUrls = new Set(
      Array.isArray(consultationDoc.imageUrls)
        ? consultationDoc.imageUrls.filter((v): v is string => typeof v === 'string').map((v) => v.trim())
        : []
    );

    const { client, supabaseUrl } = getSupabaseAdmin();
    const signedUrls: Record<string, string> = {};

    for (const rawUrl of requestedUrls) {
      if (!attachedUrls.has(rawUrl)) {
        throw new HttpError(403, 'Requested attachment does not belong to this consultation.');
      }

      const loc = extractStorageLocationFromUrl(supabaseUrl, rawUrl);
      if (!loc || loc.bucketId !== PRIVATE_MEDIA_BUCKET) {
        // Legacy public attachment or external HTTPS URL — pass through unchanged
        signedUrls[rawUrl] = rawUrl;
        continue;
      }

      const { data, error } = await client.storage
        .from(PRIVATE_MEDIA_BUCKET)
        .createSignedUrl(loc.storagePath, SIGNED_READ_EXPIRY_SECONDS);

      if (error || !data?.signedUrl) {
        throw new HttpError(
          502,
          `Could not create signed consultation attachment URL: ${error?.message || 'Storage error'}`
        );
      }

      signedUrls[rawUrl] = data.signedUrl;
    }

    sendJson(res, 200, {
      signedUrls,
      expiresInSeconds: SIGNED_READ_EXPIRY_SECONDS,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
}
