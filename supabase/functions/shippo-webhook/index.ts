// Shippo webhook (event: track_updated).
// Shippo does not sign webhooks: the URL carries a secret token
// (?token=SHIPPO_WEBHOOK_TOKEN), and the tracking data is re-read from the
// Shippo API instead of trusting the payload.
import { env } from '../_shared/env.ts';
import { safeEqual, sha256 } from '../_shared/http.ts';
import { db } from '../_shared/supabase.ts';
import { shippo, type ShippoTrack } from '../_shared/shippo.ts';
import { applyTracking } from '../_shared/labels.ts';

const text = (status: number, body: string) => new Response(body, { status });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return text(405, 'Method not allowed');

  const token = new URL(req.url).searchParams.get('token') ?? '';
  if (!safeEqual(token, env.shippoWebhookToken())) return text(401, 'Unauthorized');

  let body: { event?: string; data?: Partial<ShippoTrack> };
  try {
    body = await req.json();
  } catch {
    return text(400, 'Invalid JSON');
  }
  if (body.event !== 'track_updated') return text(200, 'Ignored');

  const carrier = body.data?.carrier?.toLowerCase();
  const trackingNumber = body.data?.tracking_number;
  if (!carrier || !trackingNumber) return text(200, 'Ignored');

  const { data: shipment } = await db()
    .from('shipments')
    .select('id')
    .eq('tracking_number', trackingNumber)
    .maybeSingle();
  if (!shipment) return text(200, 'Unknown shipment');

  // Authoritative state from the API.
  let track: ShippoTrack;
  try {
    track = await shippo.getTrack(carrier, trackingNumber);
  } catch (err) {
    console.error('[shippo-webhook] tracking fetch failed', err);
    return text(503, 'Tracking unavailable'); // Shippo retries
  }

  const status = track.tracking_status;
  const eventId = await sha256(`${carrier}|${trackingNumber}|${status?.status ?? ''}|${status?.status_date ?? ''}`);
  const { error: dupError } = await db().from('webhook_events').insert({
    provider: 'shippo',
    external_event_id: eventId,
    event_type: 'track_updated',
  });
  if (dupError) {
    const { data: existing } = await db()
      .from('webhook_events')
      .select('processing_status')
      .eq('provider', 'shippo')
      .eq('external_event_id', eventId)
      .maybeSingle();
    if (existing?.processing_status === 'processed') return text(200, 'Already processed');
  }

  try {
    await applyTracking(shipment.id, track);
    await db()
      .from('webhook_events')
      .update({ processing_status: 'processed', processed_at: new Date().toISOString(), error: null })
      .eq('provider', 'shippo')
      .eq('external_event_id', eventId);
    return text(200, 'ok');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[shippo-webhook] processing failed', message);
    await db()
      .from('webhook_events')
      .update({ processing_status: 'failed', error: message.slice(0, 1000) })
      .eq('provider', 'shippo')
      .eq('external_event_id', eventId);
    return text(500, 'Processing failed');
  }
});
