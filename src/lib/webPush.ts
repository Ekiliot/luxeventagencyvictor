import fs from 'fs/promises';
import path from 'path';
import { generateVAPIDKeys, setVapidDetails, sendNotification } from 'web-push';
import { supabase } from './supabase';
import { PushSubscriptionRecord } from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const VAPID_FILE = path.join(DATA_DIR, 'vapid.json');
const SUBS_FILE = path.join(DATA_DIR, 'push_subscriptions.json');

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

let cachedVapid: VapidKeys | null = null;

async function ensureDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
  } catch {
    // ignore on read-only serverless FS
  }
}

/**
 * Checks whether the Supabase push tables exist and are writable.
 */
export async function checkPushSupabaseReady(): Promise<{ ready: boolean; error?: string }> {
  try {
    const { error: subErr } = await supabase
      .from('push_subscriptions')
      .select('id')
      .limit(1);
    if (subErr) return { ready: false, error: subErr.message };

    const { error: setErr } = await supabase
      .from('app_settings')
      .select('key')
      .limit(1);
    if (setErr) return { ready: false, error: setErr.message };

    return { ready: true };
  } catch (err: any) {
    return { ready: false, error: err?.message || 'Supabase error' };
  }
}

/**
 * Returns stable VAPID keys (from env -> Supabase app_settings -> local file -> auto-generated).
 */
export async function getOrCreateVapidKeys(): Promise<VapidKeys> {
  if (cachedVapid) return cachedVapid;

  if (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    cachedVapid = {
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    };
    return cachedVapid;
  }

  // 1. Check Supabase app_settings
  try {
    const { data, error } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'vapid_keys')
      .maybeSingle();

    if (!error && data?.value?.publicKey && data?.value?.privateKey) {
      cachedVapid = {
        publicKey: data.value.publicKey,
        privateKey: data.value.privateKey,
      };
      return cachedVapid;
    }
  } catch {
    // ignore
  }

  // 2. Check local file (works in local dev)
  await ensureDir();
  try {
    const raw = await fs.readFile(VAPID_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed?.publicKey && parsed?.privateKey) {
      cachedVapid = parsed;
      // Also mirror to Supabase if table exists
      await supabase
        .from('app_settings')
        .upsert({
          key: 'vapid_keys',
          value: parsed,
          updated_at: new Date().toISOString(),
        })
        .then(() => {}, () => {});
      return parsed;
    }
  } catch {
    // generate new below
  }

  // 3. Generate new VAPID keys and persist everywhere
  const generated = generateVAPIDKeys();
  cachedVapid = generated;

  try {
    await supabase.from('app_settings').upsert({
      key: 'vapid_keys',
      value: generated,
      updated_at: new Date().toISOString(),
    });
  } catch {
    // ignore
  }

  await fs.writeFile(VAPID_FILE, JSON.stringify(generated, null, 2), 'utf-8').catch(() => {});
  return generated;
}

export async function getPushSubscriptions(): Promise<PushSubscriptionRecord[]> {
  try {
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((row: any) => ({
        id: row.id,
        endpoint: row.endpoint,
        keys: row.keys,
        userAgent: row.user_agent || '',
        createdAt: row.created_at,
      }));
    }
  } catch {
    // fallback to local file
  }

  await ensureDir();
  try {
    const raw = await fs.readFile(SUBS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function savePushSubscription(
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  userAgent?: string
): Promise<{ persistedToSupabase: boolean; error?: string }> {
  const id = `push_${Buffer.from(sub.endpoint).toString('base64url').slice(-24)}`;
  const record: PushSubscriptionRecord = {
    id,
    endpoint: sub.endpoint,
    keys: sub.keys,
    userAgent: userAgent || '',
    createdAt: new Date().toISOString(),
  };

  let persistedToSupabase = false;
  let dbError: string | undefined;

  try {
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        id,
        endpoint: sub.endpoint,
        keys: sub.keys,
        user_agent: record.userAgent,
      },
      { onConflict: 'endpoint' }
    );
    if (!error) {
      persistedToSupabase = true;
    } else {
      dbError = error.message;
    }
  } catch (err: any) {
    dbError = err?.message || 'Supabase upsert failed';
  }

  await ensureDir();
  try {
    const existing = await getPushSubscriptions();
    const filtered = existing.filter((s) => s.endpoint !== sub.endpoint);
    filtered.unshift(record);
    await fs.writeFile(SUBS_FILE, JSON.stringify(filtered, null, 2), 'utf-8');
  } catch {
    // ignore on read-only serverless FS
  }

  return { persistedToSupabase, error: dbError };
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  try {
    await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
  } catch {
    // ignore
  }

  await ensureDir();
  try {
    const existing = await getPushSubscriptions();
    const filtered = existing.filter((s) => s.endpoint !== endpoint);
    await fs.writeFile(SUBS_FILE, JSON.stringify(filtered, null, 2), 'utf-8');
  } catch {
    // ignore
  }
}

export function parseDeviceLabel(ua = ''): string {
  const s = ua.toLowerCase();
  const os = s.includes('iphone')
    ? 'iPhone'
    : s.includes('ipad')
      ? 'iPad'
      : s.includes('android')
        ? 'Android'
        : s.includes('windows')
          ? 'Windows PC'
          : s.includes('mac os') || s.includes('macintosh')
            ? 'Mac'
            : s.includes('linux')
              ? 'Linux'
              : 'Device';

  const browser = s.includes('edg/')
    ? 'Edge'
    : s.includes('opr/') || s.includes('opera')
      ? 'Opera'
      : s.includes('firefox')
        ? 'Firefox'
        : s.includes('chrome') || s.includes('crios')
          ? 'Chrome'
          : s.includes('safari')
            ? 'Safari'
            : 'Browser';

  return `${os} · ${browser}`;
}

export interface PushDeliveryDetail {
  id: string;
  device: string;
  ok: boolean;
  statusCode?: number;
  error?: string;
}

/**
 * Broadcasts a Web Push notification to all subscribed admin browsers (Windows, Android, iOS PWA).
 */
export async function sendAdminPushNotification(payload: {
  title: string;
  body: string;
  url?: string;
}): Promise<{
  sent: number;
  failed: number;
  lastError?: string;
  results: PushDeliveryDetail[];
}> {
  const subs = await getPushSubscriptions();
  if (subs.length === 0) return { sent: 0, failed: 0, results: [] };

  const vapid = await getOrCreateVapidKeys();
  setVapidDetails(
    'mailto:Luxeeventagency@gmail.com',
    vapid.publicKey,
    vapid.privateKey
  );

  let sent = 0;
  let failed = 0;
  let lastError: string | undefined;
  const results: PushDeliveryDetail[] = [];

  await Promise.all(
    subs.map(async (s) => {
      const device = parseDeviceLabel(s.userAgent);
      try {
        const res = await sendNotification(
          {
            endpoint: s.endpoint,
            keys: s.keys,
          },
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            url: payload.url || '/logadmin',
          }),
          { TTL: 86400, urgency: 'high', timeout: 6000 }
        );
        sent += 1;
        results.push({ id: s.id, device, ok: true, statusCode: res.statusCode });
      } catch (err: any) {
        failed += 1;
        const errMsg = err?.body || err?.message || `HTTP ${err?.statusCode || 'error'}`;
        lastError = errMsg;
        results.push({
          id: s.id,
          device,
          ok: false,
          statusCode: err?.statusCode,
          error: errMsg,
        });
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await removePushSubscription(s.endpoint);
        }
      }
    })
  );

  return { sent, failed, lastError, results };
}
