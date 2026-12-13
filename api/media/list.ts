import { verifyCallerContext } from '../_lib/firebaseAuth.js';
import { ApiRequest, ApiResponse, HttpError, handlePreflight, handleRouteError, readJsonBody, sendJson } from '../_lib/http.js';
import { MediaAssetRow, PUBLIC_MEDIA_BUCKET, getSupabaseAdmin } from '../_lib/supabaseAdmin.js';

export interface MediaAuditLogRow {
  id?: string | number;
  asset_id: string | null;
  actor_uid: string;
  action: string;
  details?: Record<string, unknown> | null;
  created_at?: string;
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (handlePreflight(req, res, ['POST'])) return;

  try {
    const auth = await verifyCallerContext(req);
    if (!auth.isAdmin) {
      throw new HttpError(403, 'Administrator privileges are required to list platform media assets.');
    }

    const body = await readJsonBody<{
      category?: unknown;
      status?: unknown;
      limit?: unknown;
    }>(req);

    const category =
      typeof body.category === 'string' && body.category !== 'all' ? body.category.trim() : '';
    const status =
      typeof body.status === 'string' && body.status !== 'all' ? body.status.trim() : '';
    const requestedLimit = Number(body.limit);
    const limit = Number.isFinite(requestedLimit)
      ? Math.min(Math.max(10, Math.round(requestedLimit)), 150)
      : 80;

    const { client } = getSupabaseAdmin();

    let query = client
      .from('media_assets')
      .select('*')
      .neq('status', 'deleted')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (category) {
      query = query.eq('media_category', category);
    }
    if (status) {
      query = query.eq('status', status);
    }

    const [{ data: assetRows, error: assetErr }, { data: logRows, error: logErr }] = await Promise.all([
      query,
      client
        .from('media_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    if (assetErr) {
      throw new HttpError(500, `Failed to load media assets: ${assetErr.message}`);
    }

    const assets = (assetRows || []) as (MediaAssetRow & { created_at?: string; updated_at?: string })[];

    // Generate short-lived preview URLs for private consultation assets when viewed by admin
    const enrichedAssets = await Promise.all(
      assets.map(async (row) => {
        if (row.bucket_id === PUBLIC_MEDIA_BUCKET) {
          return { ...row, previewUrl: row.public_url };
        }
        try {
          const { data } = await client.storage
            .from(row.bucket_id)
            .createSignedUrl(row.storage_path, 300);
          return { ...row, previewUrl: data?.signedUrl || null };
        } catch {
          return { ...row, previewUrl: null };
        }
      })
    );

    const auditLogs: MediaAuditLogRow[] = logErr
      ? []
      : ((logRows || []) as MediaAuditLogRow[]);

    sendJson(res, 200, {
      assets: enrichedAssets,
      auditLogs,
    });
  } catch (err) {
    handleRouteError(res, err);
  }
}
