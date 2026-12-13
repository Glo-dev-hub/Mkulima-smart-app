import { verifyCallerContext } from '../_lib/firebaseAuth.js';
import { ApiRequest, ApiResponse, HttpError, handlePreflight, handleRouteError, readJsonBody, sendJson } from '../_lib/http.js';
import {
  MediaAssetRow,
  extractStorageLocationFromUrl,
  getSupabaseAdmin,
  recordMediaAuditLog,
} from '../_lib/supabaseAdmin.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (handlePreflight(req, res, ['POST'])) return;

  try {
    const auth = await verifyCallerContext(req);
    const body = await readJsonBody<{
      assetIds?: unknown;
      urls?: unknown;
      isRollback?: unknown;
    }>(req);

    const assetIds = Array.from(
      new Set(
        (Array.isArray(body.assetIds) ? body.assetIds : [])
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim())
          .filter(Boolean)
      )
    );

    for (const id of assetIds) {
      if (!UUID_REGEX.test(id)) {
        throw new HttpError(400, `Invalid assetId format: ${id}`);
      }
    }

    const urls = Array.from(
      new Set(
        (Array.isArray(body.urls) ? body.urls : [])
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.trim())
          .filter(Boolean)
      )
    );

    const maxDeleteBatch = auth.isAdmin ? 25 : 10;
    if (assetIds.length > maxDeleteBatch || urls.length > maxDeleteBatch) {
      throw new HttpError(400, `Too many media items specified for deletion (max ${maxDeleteBatch}).`);
    }

    if (assetIds.length === 0 && urls.length === 0) {
      sendJson(res, 200, { deletedIds: [] });
      return;
    }

    const { client, supabaseUrl } = getSupabaseAdmin();
    const matchedMap = new Map<string, MediaAssetRow>();

    if (assetIds.length > 0) {
      const { data, error } = await client
        .from('media_assets')
        .select('*')
        .in('id', assetIds)
        .neq('status', 'deleted');

      if (error) {
        throw new HttpError(500, `Failed to query media assets: ${error.message}`);
      }
      for (const row of (data || []) as MediaAssetRow[]) {
        matchedMap.set(row.id, row);
      }
    }

    if (urls.length > 0) {
      const storagePaths = urls
        .map((u) => extractStorageLocationFromUrl(supabaseUrl, u)?.storagePath || null)
        .filter((p): p is string => p !== null);

      if (storagePaths.length > 0) {
        const { data, error } = await client
          .from('media_assets')
          .select('*')
          .in('storage_path', storagePaths)
          .neq('status', 'deleted');

        if (error) {
          throw new HttpError(500, `Failed to query media assets by path: ${error.message}`);
        }
        for (const row of (data || []) as MediaAssetRow[]) {
          matchedMap.set(row.id, row);
        }
      }
    }

    const matchedRows = Array.from(matchedMap.values());
    if (matchedRows.length === 0) {
      sendJson(res, 200, { deletedIds: [] });
      return;
    }

    for (const row of matchedRows) {
      if (!auth.isAdmin && row.owner_uid !== auth.uid) {
        throw new HttpError(403, 'You are not authorized to delete one or more media files.');
      }
    }

    const byBucket = new Map<string, string[]>();
    for (const row of matchedRows) {
      const list = byBucket.get(row.bucket_id) || [];
      list.push(row.storage_path);
      byBucket.set(row.bucket_id, list);
    }

    for (const [bucketId, paths] of byBucket.entries()) {
      const { error: removeErr } = await client.storage.from(bucketId).remove(paths);
      if (removeErr) {
        console.warn('[media/delete] storage removal warning:', removeErr.message);
      }
    }

    const deletedIds = matchedRows.map((r) => r.id);
    const { error: updateErr } = await client
      .from('media_assets')
      .update({ status: 'deleted' })
      .in('id', deletedIds);

    if (updateErr) {
      throw new HttpError(500, `Failed to update media deletion status: ${updateErr.message}`);
    }

    const isRollback = body.isRollback === true;
    for (const row of matchedRows) {
      await recordMediaAuditLog(client, {
        assetId: row.id,
        actorUid: auth.uid,
        action: 'delete',
        details: {
          reason: isRollback ? 'rollback' : 'user_delete',
          bucket_id: row.bucket_id,
          storage_path: row.storage_path,
        },
      });
    }

    sendJson(res, 200, { deletedIds });
  } catch (err) {
    handleRouteError(res, err);
  }
}
