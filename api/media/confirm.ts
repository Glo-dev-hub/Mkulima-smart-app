import { verifyCallerContext } from '../_lib/firebaseAuth.js';
import { ApiRequest, ApiResponse, HttpError, handlePreflight, handleRouteError, readJsonBody, sendJson } from '../_lib/http.js';
import {
  MediaAssetRow,
  MediaCategory,
  EntityType,
  extractStorageLocationFromUrl,
  getSupabaseAdmin,
  isValidEntityType,
  recordMediaAuditLog,
} from '../_lib/supabaseAdmin.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CATEGORY_TO_ENTITY_TYPE: Record<MediaCategory, EntityType> = {
  product: 'product',
  profile: 'user_profile',
  article: 'article',
  consultation: 'consultation',
};

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (handlePreflight(req, res, ['POST'])) return;

  try {
    const auth = await verifyCallerContext(req);
    const body = await readJsonBody<{
      assetIds?: unknown;
      entityType?: unknown;
      entityId?: unknown;
      replacedUrls?: unknown;
    }>(req);

    if (!isValidEntityType(body.entityType)) {
      throw new HttpError(
        400,
        'Invalid entityType. Must be one of: product, user_profile, article, consultation.'
      );
    }

    const entityId = typeof body.entityId === 'string' ? body.entityId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(entityId)) {
      throw new HttpError(400, 'Invalid or missing entityId.');
    }

    const rawAssetIds = Array.isArray(body.assetIds) ? body.assetIds : [];
    const assetIds = Array.from(
      new Set(
        rawAssetIds
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim())
          .filter(Boolean)
      )
    );

    if (assetIds.length > 10) {
      throw new HttpError(400, 'Too many assetIds in one request (max 10).');
    }
    for (const id of assetIds) {
      if (!UUID_REGEX.test(id)) {
        throw new HttpError(400, `Invalid assetId format: ${id}`);
      }
    }

    const rawReplacedUrls = Array.isArray(body.replacedUrls) ? body.replacedUrls : [];
    const replacedUrls = Array.from(
      new Set(
        rawReplacedUrls
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim())
          .filter(Boolean)
      )
    ).slice(0, 10);

    if (assetIds.length === 0 && replacedUrls.length === 0) {
      sendJson(res, 200, { confirmedAssetIds: [], replacedCount: 0 });
      return;
    }

    const { client, supabaseUrl } = getSupabaseAdmin();
    const confirmedAssetIds: string[] = [];

    if (assetIds.length > 0) {
      const { data: rows, error: fetchErr } = await client
        .from('media_assets')
        .select('*')
        .in('id', assetIds);

      if (fetchErr) {
        throw new HttpError(500, `Failed to load media metadata: ${fetchErr.message}`);
      }

      const assets = (rows || []) as MediaAssetRow[];
      if (assets.length !== assetIds.length) {
        throw new HttpError(404, 'One or more uploaded media assets could not be found.');
      }

      for (const asset of assets) {
        if (!auth.isAdmin && asset.owner_uid !== auth.uid) {
          throw new HttpError(403, 'You are not authorized to confirm one or more media assets.');
        }
        if (CATEGORY_TO_ENTITY_TYPE[asset.media_category] !== body.entityType) {
          throw new HttpError(
            400,
            `Media category "${asset.media_category}" does not match entityType "${body.entityType}".`
          );
        }
        if (asset.status === 'deleted') {
          throw new HttpError(400, 'Cannot activate a deleted media asset.');
        }
      }

      const { error: updateErr } = await client
        .from('media_assets')
        .update({
          status: 'active',
          entity_type: body.entityType,
          entity_id: entityId,
        })
        .in('id', assetIds);

      if (updateErr) {
        throw new HttpError(500, `Could not activate media assets: ${updateErr.message}`);
      }

      for (const asset of assets) {
        confirmedAssetIds.push(asset.id);
        await recordMediaAuditLog(client, {
          assetId: asset.id,
          actorUid: auth.uid,
          action: 'activate',
          details: {
            entity_type: body.entityType,
            entity_id: entityId,
            bucket_id: asset.bucket_id,
            storage_path: asset.storage_path,
          },
        });
      }
    }

    // Handle replaced/removed Supabase assets safely
    let replacedCount = 0;
    if (replacedUrls.length > 0) {
      const storageLocs = replacedUrls
        .map((url) => extractStorageLocationFromUrl(supabaseUrl, url))
        .filter((loc): loc is { bucketId: string; storagePath: string } => loc !== null);

      const candidatePaths = storageLocs.map((loc) => loc.storagePath);
      if (candidatePaths.length > 0) {
        const { data: oldRows, error: oldFetchErr } = await client
          .from('media_assets')
          .select('*')
          .in('storage_path', candidatePaths)
          .neq('status', 'deleted');

        if (!oldFetchErr && oldRows && oldRows.length > 0) {
          const authorizedOld = (oldRows as MediaAssetRow[]).filter(
            (row) =>
              !confirmedAssetIds.includes(row.id) &&
              (auth.isAdmin || row.owner_uid === auth.uid)
          );

          if (authorizedOld.length > 0) {
            const byBucket = new Map<string, string[]>();
            for (const row of authorizedOld) {
              const list = byBucket.get(row.bucket_id) || [];
              list.push(row.storage_path);
              byBucket.set(row.bucket_id, list);
            }

            for (const [bucketId, paths] of byBucket.entries()) {
              const { error: removeErr } = await client.storage.from(bucketId).remove(paths);
              if (removeErr) {
                console.warn('[media/confirm] storage cleanup warning:', removeErr.message);
              }
            }

            const oldIds = authorizedOld.map((r) => r.id);
            await client
              .from('media_assets')
              .update({ status: 'replaced' })
              .in('id', oldIds);

            for (const row of authorizedOld) {
              replacedCount += 1;
              await recordMediaAuditLog(client, {
                assetId: row.id,
                actorUid: auth.uid,
                action: 'replace',
                details: {
                  entity_type: body.entityType,
                  entity_id: entityId,
                  replaced_storage_path: row.storage_path,
                },
              });
            }
          }
        }
      }
    }

    sendJson(res, 200, {
      confirmedAssetIds,
      replacedCount,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
}
