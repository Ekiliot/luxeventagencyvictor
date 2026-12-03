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
    // ignore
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
      .single();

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

  // 2. Check local file
  await ensureDir();
  try {
    const raw = await fs.readFile(VAPID_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed?.publicKey && parsed?.privateKey) {
      cachedVapid = parsed;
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

    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map((row: any) => ({
        id: row.id,
        endpoint: row.endpoint,
        keys: row.keys,
        userAgent: row.user_agent || '',
        createdAt: row.created_at,
      }));
    }
  } catch {
    // fallback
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
): Promise<void> {
  const id = `push_${Buffer.from(sub.endpoint).toString('base64url').slice(-24)}`;
  const record: PushSubscriptionRecord = {
    id,
    endpoint: sub.endpoint,
    keys: sub.keys,
    userAgent: userAgent || '',
    createdAt: new Date().toISOString(),
  };

  try {
    await supabase.from('push_subscriptions').upsert(
      {
        id,
        endpoint: sub.endpoint,
        keys: sub.keys,
        user_agent: record.userAgent,
      },
      { onConflict: 'endpoint' }
    );
  } catch {
    // fallback
  }

  await ensureDir();
  const existing = await getPushSubscriptions();
  const filtered = existing.filter((s) => s.endpoint !== sub.endpoint);
  filtered.unshift(record);
  await fs.writeFile(SUBS_FILE, JSON.stringify(filtered, null, 2), 'utf-8').catch(() => {});
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  try {
    await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
  } catch {
    // ignore
  }

  await ensureDir();
  const existing = await getPushSubscriptions();
  const filtered = existing.filter((s) => s.endpoint !== endpoint);
  await fs.writeFile(SUBS_FILE, JSON.stringify(filtered, null, 2), 'utf-8').catch(() => {});
}

/**
 * Broadcasts a Web Push notification to all subscribed admin browsers (Windows, Android, iOS PWA).
 */
export async function sendAdminPushNotification(payload: {
  title: string;
  body: string;
  url?: string;
}): Promise<{ sent: number; failed: number }> {
  const subs = await getPushSubscriptions();
  if (subs.length === 0) return { sent: 0, failed: 0 };

  const vapid = await getOrCreateVapidKeys();
  setVapidDetails(
    'mailto:Luxeeventagency@gmail.com',
    vapid.publicKey,
    vapid.privateKey
  );

  let sent = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          {
            endpoint: s.endpoint,
            keys: s.keys,
          },
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            url: payload.url || '/logadmin',
          })
        );
        sent += 1;
      } catch (err: any) {
        failed += 1;
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          await removePushSubscription(s.endpoint);
        }
      }
    })
  );

  return { sent, failed };
}
