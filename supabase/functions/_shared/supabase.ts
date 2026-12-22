import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { env } from './env.ts';
import { HttpError } from './http.ts';

let adminClient: SupabaseClient | null = null;

/** Service-role client: bypasses RLS, server use only. */
export function db(): SupabaseClient {
  if (!adminClient) {
    adminClient = createClient(env.supabaseUrl(), env.serviceRoleKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

export interface RequestUser {
  id: string;
  email: string | null;
  role: 'admin' | 'staff' | 'customer';
}

/**
 * Resolves the signed-in user from the Authorization header, or null for a
 * guest (the anon key is not a user token).
 */
export async function getRequestUser(req: Request): Promise<RequestUser | null> {
  const header = req.headers.get('Authorization') ?? '';
  const token = header.replace(/^Bearer\s+/i, '');
  if (!token) return null;

  const { data, error } = await db().auth.getUser(token);
  if (error || !data?.user) return null;

  const { data: profile } = await db()
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();

  const role = profile?.role === 'admin' || profile?.role === 'staff' ? profile.role : 'customer';
  return { id: data.user.id, email: data.user.email ?? null, role };
}

export async function requireAdmin(req: Request): Promise<RequestUser> {
  const user = await getRequestUser(req);
  if (!user || (user.role !== 'admin' && user.role !== 'staff')) {
    throw new HttpError(403, 'FORBIDDEN', 'Administrator access required');
  }
  return user;
}

export async function addOrderHistory(
  orderId: string,
  previousStatus: string | null,
  newStatus: string,
  comment: string,
  changedBy: string | null = null
) {
  const { error } = await db().from('order_status_history').insert({
    order_id: orderId,
    previous_status: previousStatus,
    new_status: newStatus,
    changed_by: changedBy,
    comment,
  });
  if (error) console.error('Unable to write order history', error.message);
}
