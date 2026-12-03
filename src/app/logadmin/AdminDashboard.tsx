'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Users,
  Tag,
  TrendingUp,
  LogOut,
  ExternalLink,
  Search,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  Clock,
  AlertCircle,
  RefreshCw,
  Phone,
  Eye,
  EyeOff,
  Globe,
  Smartphone,
  X,
  Layers,
  Copy,
  Check,
  MessageSquare,
  Upload,
  BookOpen,
  Calendar,
  Send,
  Wallet,
  DollarSign,
  Percent,
  ArrowUpRight,
  PiggyBank,
  Receipt,
  Image as ImageIcon,
  UserPlus,
  Download,
  Database,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Building2,
  Loader2,
  Bell,
  BellRing,
  BellOff,
  Gift,
  Play,
} from 'lucide-react';
import {
  Currency,
  Lead,
  LeadStatus,
  CatalogData,
  CatalogCategory,
  CatalogItem,
  PortfolioItem,
  B2BItem,
  BundleItem,
  ReviewItem,
  LocalizedString,
  AnalyticsData,
  ClientDossier,
} from '@/lib/types';
import { adminDict, AdminLang } from '@/lib/adminDict';
import {
  formatPrice,
  formatMoney,
  formatAmountNumber,
  convertCurrencyAmount,
  formatSecondaryEquivalent,
  parsePriceFields,
  parseClientFinancials,
  localizeBundleBadge,
  sumAmountsInText,
} from '@/lib/formatPrice';
import styles from './admin.module.css';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface AdminDashboardProps {
  onLogout: () => void;
  lang: AdminLang;
  onLangChange: (l: AdminLang) => void;
}

type AdminTab = 'dashboard' | 'leads' | 'clients' | 'catalog' | 'bundles' | 'portfolio' | 'reviews' | 'b2b' | 'analytics';
type ClientSort = 'newest' | 'eventDate' | 'budget';

interface ToastMsg {
  id: string;
  text: string;
}

/** Optimizes an image File on HTML5 Canvas to crisp, lightweight JPEG Base64 */
function optimizeFileToBase64(file: File, callback: (base64: string) => void) {
  const reader = new FileReader();
  reader.onload = (event) => {
    const rawDataUrl = event.target?.result as string;
    if (!rawDataUrl) return;

    const img = new Image();
    img.onload = () => {
      const MAX_DIM = 1600;
      let { width, height } = img;
      if (width > MAX_DIM || height > MAX_DIM) {
        if (width > height) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        callback(canvas.toDataURL('image/jpeg', 0.84));
      } else {
        callback(rawDataUrl);
      }
    };
    img.onerror = () => callback(rawDataUrl);
    img.src = rawDataUrl;
  };
  reader.readAsDataURL(file);
}

export function AdminDashboard({ onLogout, lang, onLangChange }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Data states
  const [leads, setLeads] = useState<Lead[]>([]);
  const [clients, setClients] = useState<ClientDossier[]>([]);
  const [catalog, setCatalog] = useState<CatalogData>({ categories: [], items: [] });
  const [bundles, setBundles] = useState<BundleItem[]>([]);
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<Partial<ReviewItem> | null>(null);
  const [isExtractingReview, setIsExtractingReview] = useState(false);
  const [b2bItems, setB2bItems] = useState<B2BItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  // Dashboard report currency & EUR -> MDL exchange rate (auto-fetched from BNM)
  const [reportCurrency, setReportCurrency] = useState<Currency>('EUR');
  const [eurToMdlRate, setEurToMdlRate] = useState<number>(19.5);
  const [bnmDate, setBnmDate] = useState<string>('');
  const [isFetchingBnm, setIsFetchingBnm] = useState<boolean>(false);

  // Filters & Sorts
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<string>('all');
  const [leadNotesDraft, setLeadNotesDraft] = useState<Record<string, string>>({});

  const [clientSearch, setClientSearch] = useState('');
  const [clientStatusFilter, setClientStatusFilter] = useState<string>('all');
  const [clientSort, setClientSort] = useState<ClientSort>('newest');

  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>('all');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const [confirmState, setConfirmState] = useState<{
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Modals
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Partial<ClientDossier> | null>(null);
  const [convertingLeadId, setConvertingLeadId] = useState<string | null>(null);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Partial<CatalogItem> | null>(null);
  const [itemFeaturesDraft, setItemFeaturesDraft] = useState({ ru: '', ro: '', en: '' });
  const [itemDragActive, setItemDragActive] = useState(false);

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState({ ru: '', ro: '', en: '' });
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatDraft, setEditingCatDraft] = useState({ ru: '', ro: '', en: '' });

  const [bundleModalOpen, setBundleModalOpen] = useState(false);
  const [editingBundle, setEditingBundle] = useState<Partial<BundleItem> | null>(null);

  // Multi-select & bulk edit state (Catalog, Bundles, Leads)
  const [selectedCatalogIds, setSelectedCatalogIds] = useState<string[]>([]);
  const [selectedBundleIds, setSelectedBundleIds] = useState<string[]>([]);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkBundleDiscount, setBulkBundleDiscount] = useState<string>('15');
  const [bulkEditCatalogOpen, setBulkEditCatalogOpen] = useState(false);
  const [bulkCatalogForm, setBulkCatalogForm] = useState<{
    categoryId: string;
    currency: '' | Currency;
    priceFrom: '' | 'true' | 'false';
    priceMode: 'none' | 'percent' | 'fixed';
    priceValue: string;
    costValue: string;
  }>({
    categoryId: '',
    currency: '',
    priceFrom: '',
    priceMode: 'none',
    priceValue: '',
    costValue: '',
  });

  const [portfolioModalOpen, setPortfolioModalOpen] = useState(false);
  const [editingPortfolio, setEditingPortfolio] = useState<Partial<PortfolioItem> | null>(null);
  const [portDragActive, setPortDragActive] = useState(false);

  const [b2bModalOpen, setB2bModalOpen] = useState(false);
  const [editingB2B, setEditingB2B] = useState<Partial<B2BItem> | null>(null);
  const [b2bFeaturesDraft, setB2bFeaturesDraft] = useState({ ru: '', ro: '', en: '' });
  const [b2bDragActive, setB2bDragActive] = useState(false);

  // Browser Web Push state (Windows / Android / iOS PWA)
  const [pushModalOpen, setPushModalOpen] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBlocked, setPushBlocked] = useState(false);
  const [pushDevicesCount, setPushDevicesCount] = useState(0);
  const [pushDevices, setPushDevices] = useState<
    Array<{ id: string; endpoint: string; label: string; createdAt: string; isCurrent: boolean }>
  >([]);
  const [pushTestResults, setPushTestResults] = useState<
    Array<{ id: string; device: string; ok: boolean; statusCode?: number; error?: string }>
  >([]);
  const [pushSupabaseReady, setPushSupabaseReady] = useState(true);
  const [pushStatusNote, setPushStatusNote] = useState('');
  const [swPushConfirmedAt, setSwPushConfirmedAt] = useState<string>('');
  const [pushBusy, setPushBusy] = useState(false);
  const [isIosDevice, setIsIosDevice] = useState(false);
  const [isStandalonePwa, setIsStandalonePwa] = useState(false);
  const vapidPublicKeyRef = useRef<string>('');
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const knownLeadIdsRef = useRef<Set<string> | null>(null);

  const t = adminDict[lang] || adminDict.ru;
  const dateLocale = lang === 'ro' ? 'ro-RO' : 'ru-RU';

  const showToast = useCallback((text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2800);
  }, []);

  const askConfirm = (message: string, onConfirm: () => void) => {
    setConfirmState({ message, onConfirm });
  };

  // Close open modals on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmState) setConfirmState(null);
        else if (pushModalOpen) setPushModalOpen(false);
        else if (bundleModalOpen) setBundleModalOpen(false);
        else if (itemModalOpen) setItemModalOpen(false);
        else if (categoryModalOpen) setCategoryModalOpen(false);
        else if (clientModalOpen) setClientModalOpen(false);
        else if (portfolioModalOpen) setPortfolioModalOpen(false);
        else if (b2bModalOpen) setB2bModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    confirmState,
    pushModalOpen,
    bundleModalOpen,
    itemModalOpen,
    categoryModalOpen,
    clientModalOpen,
    portfolioModalOpen,
    b2bModalOpen,
  ]);

  const fetchOfficialBnmRate = useCallback(
    async (forceRefresh = false, notify = false) => {
      setIsFetchingBnm(true);
      try {
        const res = await fetch(
          forceRefresh ? '/api/exchange-rate?refresh=1' : '/api/exchange-rate'
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.rate && Number(data.rate) > 10) {
            const official = Number(data.rate);
            setEurToMdlRate(official);
            if (data.date) setBnmDate(data.date);
            localStorage.setItem('luxe_eur_mdl_rate', String(official));
            if (notify) {
              showToast(`${t.push.bnmUpdatedToast}: 1 € = ${official} ${t.dashboard.mdlUnit}`);
            }
          }
        }
      } catch {
        // ignore network error
      } finally {
        setIsFetchingBnm(false);
      }
    },
    [showToast, t.push.bnmUpdatedToast, t.dashboard.mdlUnit]
  );

  useEffect(() => {
    const savedCurr = localStorage.getItem('luxe_report_currency');
    if (savedCurr === 'EUR' || savedCurr === 'MDL') {
      setReportCurrency(savedCurr);
    }
    // Automatically load official National Bank EUR rate
    fetchOfficialBnmRate(false, false);
  }, [fetchOfficialBnmRate]);

  const playNotificationChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [880, 1174.66]; // A5 -> D6 chime
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.13);
        gain.gain.setValueAtTime(0.001, now + idx * 0.13);
        gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.13 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.13 + 0.38);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.13);
        osc.stop(now + idx * 0.13 + 0.4);
      });
    } catch {
      // ignore audio context restrictions
    }
  }, []);

  // Check Web Push support, pre-cache VAPID key (for iOS user gesture), and auto-sync subscription with Supabase
  const syncPushStatus = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const ua = navigator.userAgent || '';
    const ios =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIosDevice(ios);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalonePwa(standalone);

    const supported =
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    setPushSupported(supported);

    let localSub: PushSubscription | null = null;
    if (supported) {
      setPushBlocked(Notification.permission === 'denied');
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
        reg.update().catch(() => {});
        swRegRef.current = reg;
        localSub = await reg.pushManager.getSubscription();
      } catch {
        // ignore
      }
    }

    try {
      const endpointQuery = localSub?.endpoint
        ? `?endpoint=${encodeURIComponent(localSub.endpoint)}`
        : '';
      const res = await fetch(`/api/admin/push${endpointQuery}`);
      if (res.ok) {
        const data = await res.json();
        if (data.publicKey) {
          vapidPublicKeyRef.current = data.publicKey;
        }
        setPushDevicesCount(Number(data.subscriptionsCount) || 0);
        setPushDevices(Array.isArray(data.devices) ? data.devices : []);
        setPushSupabaseReady(data.supabaseReady !== false);

        if (localSub && data.publicKey) {
          // Verify VAPID key match if browser exposes options.applicationServerKey
          let keyMatches = true;
          if (localSub.options?.applicationServerKey) {
            const expected = urlBase64ToUint8Array(data.publicKey);
            const actual = new Uint8Array(localSub.options.applicationServerKey);
            if (expected.length !== actual.length) {
              keyMatches = false;
            } else {
              for (let i = 0; i < expected.length; i++) {
                if (expected[i] !== actual[i]) {
                  keyMatches = false;
                  break;
                }
              }
            }
          }

          if (!keyMatches) {
            await localSub.unsubscribe().catch(() => {});
            setPushEnabled(false);
          } else if (!data.deviceRegisteredInDb) {
            // Auto-sync valid browser subscription into Supabase
            const saveRes = await fetch('/api/admin/push', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ subscription: localSub.toJSON() }),
            });
            if (saveRes.ok) {
              setPushEnabled(true);
              setPushDevicesCount((c) => c + 1);
            }
          } else {
            setPushEnabled(true);
          }
        } else {
          setPushEnabled(false);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    syncPushStatus();
  }, [syncPushStatus]);

  // Listen for instant broadcast from /sw.js whenever a real Web Push arrives
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'LUXE_PUSH_RECEIVED') {
        const p = event.data.payload || {};
        playNotificationChime();
        setSwPushConfirmedAt(new Date().toLocaleTimeString());
        if (p.title) {
          showToast(`🔔 ${p.title}: ${p.body || ''}`);
        }
        // Refresh leads list if an order arrived
        fetch('/api/admin/leads')
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (Array.isArray(d?.leads)) {
              setLeads(d.leads);
              knownLeadIdsRef.current = new Set(d.leads.map((l: Lead) => l.id));
            }
          })
          .catch(() => {});
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [playNotificationChime, showToast]);

  const showLocalBrowserAlert = useCallback(async (title: string, body: string) => {
    playNotificationChime();
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/badge-96.png',
          tag: 'luxe-live-' + Date.now(),
        });
        return;
      }
    } catch {
      // fallback to Notification constructor
    }
    try {
      new Notification(title, { body, icon: '/icon-192.png' });
    } catch {
      // ignore
    }
  }, [playNotificationChime]);

  // Poll for new incoming leads every 15s while admin panel is open so orders always alert live
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch('/api/admin/leads');
        if (!res.ok) return;
        const data = await res.json();
        const freshLeads: Lead[] = data.leads || [];
        if (knownLeadIdsRef.current === null) {
          knownLeadIdsRef.current = new Set(freshLeads.map((l) => l.id));
          return;
        }
        const newlyArrived = freshLeads.filter((l) => !knownLeadIdsRef.current!.has(l.id));
        if (newlyArrived.length > 0) {
          for (const l of newlyArrived) {
            knownLeadIdsRef.current.add(l.id);
          }
          setLeads(freshLeads);
          const first = newlyArrived[0];
          showToast(`🔔 Новая заявка: ${first.name} (${first.phone})`);
          showLocalBrowserAlert(
            `Новая заявка: ${first.name}`,
            `${first.phone} — ${first.service || 'Новый заказ с сайта'}`
          );
        }
      } catch {
        // ignore transient network errors
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [showToast, showLocalBrowserAlert]);

  const handleEnablePush = async () => {
    if (!pushSupported) return;
    setPushBusy(true);
    setPushStatusNote('');
    try {
      // Step 1: Request permission IMMEDIATELY inside user tap gesture (critical for iOS Safari PWA!)
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushBlocked(permission === 'denied');
        return;
      }
      setPushBlocked(false);

      // Step 2: Use pre-registered SW & pre-cached VAPID key so pushManager.subscribe keeps user gesture on iOS!
      const reg =
        swRegRef.current ||
        (await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }));
      await navigator.serviceWorker.ready;

      let pubKey = vapidPublicKeyRef.current;
      if (!pubKey) {
        const keyRes = await fetch('/api/admin/push');
        const keyData = await keyRes.json();
        pubKey = keyData?.publicKey || '';
        vapidPublicKeyRef.current = pubKey;
        setPushSupabaseReady(keyData?.supabaseReady !== false);
      }
      if (!pubKey) {
        throw new Error('Missing VAPID public key');
      }

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(pubKey),
        });
      }

      const saveRes = await fetch('/api/admin/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });

      if (saveRes.ok) {
        const saveData = await saveRes.json();
        setPushEnabled(true);
        if (saveData?.persistedToSupabase === false) {
          setPushSupabaseReady(false);
          setPushStatusNote(
            lang === 'ro'
              ? 'Atenție: tabelele push_subscriptions / app_settings lipsesc în Supabase. Rulați supabase-schema.sql pentru notificări în fundal.'
              : 'Внимание: в Supabase не созданы таблицы push_subscriptions и app_settings. Выполните supabase-schema.sql в SQL Editor, чтобы уведомления приходили даже при закрытой вкладке.'
          );
        }
        await syncPushStatus();
        showToast(t.push.enabledToast);
      }
    } catch (err: any) {
      console.error('Enable push error:', err);
      setPushStatusNote(err?.message || 'Push error');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushStatusNote('');
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await fetch(
            `/api/admin/push?endpoint=${encodeURIComponent(sub.endpoint)}`,
            { method: 'DELETE' }
          );
          await sub.unsubscribe();
        }
      }
      setPushEnabled(false);
      await syncPushStatus();
      showToast(t.push.disabledToast);
    } catch (err) {
      console.error('Disable push error:', err);
    } finally {
      setPushBusy(false);
    }
  };

  const handleRemovePushDevice = async (endpoint: string) => {
    setPushBusy(true);
    try {
      await fetch(`/api/admin/push?endpoint=${encodeURIComponent(endpoint)}`, {
        method: 'DELETE',
      });
      await syncPushStatus();
      showToast(t.push.disabledToast);
    } catch {
      // ignore
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    setPushStatusNote('');
    setPushTestResults([]);
    try {
      const res = await fetch('/api/admin/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test' }),
      });
      const data = await res.json();
      if (res.ok) {
        if (Array.isArray(data.results)) {
          setPushTestResults(data.results);
        }
        if ((data.sent || 0) > 0) {
          showToast(`${t.push.testSentToast} (${data.sent})`);
        } else {
          const msg =
            data.lastError ||
            (lang === 'ro'
              ? 'Nu s-au găsit abonamente salvate în Supabase. Verificați supabase-schema.sql și reactivați notificările.'
              : 'Нет сохранённых подписок в базе Supabase (0 отправлено). Выполните supabase-schema.sql в Supabase и нажмите «Включить уведомления» повторно.');
          setPushStatusNote(msg);
          showToast(msg);
        }
      }
    } catch (err: any) {
      console.error('Test push error:', err);
      setPushStatusNote(err?.message || 'Test error');
    } finally {
      setPushBusy(false);
    }
  };

  const handleRateChange = (val: string) => {
    const num = parseFloat(val);
    if (Number.isFinite(num) && num > 0) {
      setEurToMdlRate(num);
      localStorage.setItem('luxe_eur_mdl_rate', String(num));
    }
  };

  const handleReportCurrencyChange = (curr: Currency) => {
    setReportCurrency(curr);
    localStorage.setItem('luxe_report_currency', curr);
  };

  const convertToReportCurrency = useCallback(
    (amount: number, from: Currency): number => {
      if (from === reportCurrency) return amount;
      if (from === 'EUR' && reportCurrency === 'MDL') return amount * eurToMdlRate;
      if (from === 'MDL' && reportCurrency === 'EUR')
        return eurToMdlRate > 0 ? amount / eurToMdlRate : amount;
      return amount;
    },
    [reportCurrency, eurToMdlRate]
  );

  const getLoc = (obj: any): string => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj['ru'] || obj['ro'] || obj['en'] || '';
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showToast(t.toasts.copied);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [leadsRes, clientsRes, catRes, bundlesRes, portRes, reviewsRes, b2bRes, analyticsRes] =
        await Promise.all([
          fetch('/api/admin/leads'),
          fetch('/api/admin/clients'),
          fetch('/api/admin/catalog'),
          fetch('/api/admin/bundles'),
          fetch('/api/admin/portfolio'),
          fetch('/api/admin/reviews'),
          fetch('/api/admin/b2b'),
          fetch('/api/admin/analytics'),
        ]);

      if (leadsRes.ok) {
        const data = await leadsRes.json();
        const loadedLeads: Lead[] = data.leads || [];
        setLeads(loadedLeads);
        if (knownLeadIdsRef.current === null) {
          knownLeadIdsRef.current = new Set(loadedLeads.map((l) => l.id));
        } else {
          for (const l of loadedLeads) knownLeadIdsRef.current.add(l.id);
        }
      }
      if (clientsRes.ok) {
        const data = await clientsRes.json();
        setClients(data.clients || []);
      }
      if (catRes.ok) {
        const data = await catRes.json();
        setCatalog(data || { categories: [], items: [] });
      }
      if (bundlesRes.ok) {
        const data = await bundlesRes.json();
        setBundles(data.items || data.bundles || []);
      }
      if (portRes.ok) {
        const data = await portRes.json();
        setPortfolio(data.items || []);
      }
      if (reviewsRes.ok) {
        const data = await reviewsRes.json();
        setReviews(data.items || []);
      }
      if (b2bRes.ok) {
        const data = await b2bRes.json();
        setB2bItems(data.items || []);
      }
      if (analyticsRes.ok) {
        const data = await analyticsRes.json();
        setAnalytics(data);
      }
    } catch (err) {
      console.error('Failed to load dashboard data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSyncSupabase = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/admin/sync', { method: 'POST' });
      if (res.ok) {
        showToast(t.toasts.syncSuccess);
        fetchData();
      } else {
        showToast(t.toasts.syncError);
      }
    } catch {
      showToast(t.toasts.syncError);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    onLogout();
  };

  // Shared financial estimator for a Lead (revenue, currency, expenses/cost, event date)
  const computeLeadFinancials = useCallback(
    (lead: Lead) => {
      const dateMatch = lead.message?.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
      const haystack = `${lead.service || ''}\n${lead.message || ''}`.toLowerCase();

      const matched = new Map<string, { item: CatalogItem; qty: number }>();
      const sortedItems = [...(catalog.items || [])].sort((a, b) => {
        const lenA = Math.max(
          a.title?.ru?.length || 0,
          a.title?.ro?.length || 0,
          a.title?.en?.length || 0
        );
        const lenB = Math.max(
          b.title?.ru?.length || 0,
          b.title?.ro?.length || 0,
          b.title?.en?.length || 0
        );
        return lenB - lenA;
      });

      for (const item of sortedItems) {
        const titles = [item.title?.ru, item.title?.ro, item.title?.en]
          .map((s) => (s || '').trim().toLowerCase())
          .filter(Boolean);
        const title = titles.find((tt) => haystack.includes(tt));
        if (!title) continue;
        const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const qtyMatch = haystack.match(new RegExp(`${escaped}\\s*[×x]\\s*(\\d+)`));
        matched.set(item.id, { item, qty: qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1 });
      }

      const matchedBundles: BundleItem[] = [];
      for (const b of bundles || []) {
        const bTitles = [b.title?.ru, b.title?.ro, b.title?.en]
          .map((s) => (s || '').trim().toLowerCase())
          .filter(Boolean);
        if (bTitles.some((tt) => haystack.includes(tt))) {
          matchedBundles.push(b);
          const hasAnyMember = b.itemIds.some((id) => matched.has(id));
          const hasExplicitBundleCost =
            parseFloat(String(b.cost || '').replace(/\s+/g, '').replace(',', '.')) > 0;
          if (!hasAnyMember && !hasExplicitBundleCost) {
            for (const itemId of b.itemIds) {
              const catItem = (catalog.items || []).find((it) => it.id === itemId);
              if (catItem && !matched.has(catItem.id)) {
                matched.set(catItem.id, { item: catItem, qty: 1 });
              }
            }
          }
        }
      }

      let sums = sumAmountsInText(lead.service || '');
      if (sums.eur === 0 && sums.mdl === 0) {
        sums = sumAmountsInText(lead.message || '');
      }
      if (sums.eur === 0 && sums.mdl === 0) {
        for (const { item, qty } of matched.values()) {
          const p = parsePriceFields(item.price, item.currency, item.priceFrom);
          if (p.currency === 'MDL') sums.mdl += p.numericAmount * qty;
          else sums.eur += p.numericAmount * qty;
        }
      }

      let budgetCurrency: Currency = 'EUR';
      let budgetAmount = 0;
      if (sums.mdl > 0 && sums.eur === 0) {
        budgetCurrency = 'MDL';
        budgetAmount = Math.round(sums.mdl);
      } else {
        budgetCurrency = 'EUR';
        budgetAmount =
          Math.round(
            (sums.eur + convertCurrencyAmount(sums.mdl, 'MDL', 'EUR', eurToMdlRate)) * 100
          ) / 100;
      }

      let expensesAmount = 0;
      for (const { item, qty } of matched.values()) {
        const costNum = parseFloat(String(item.cost || '').replace(/\s+/g, '').replace(',', '.'));
        if (!Number.isFinite(costNum) || costNum <= 0) continue;
        const itemCurrency = parsePriceFields(item.price, item.currency, item.priceFrom).currency;
        expensesAmount += convertCurrencyAmount(costNum * qty, itemCurrency, budgetCurrency, eurToMdlRate);
      }

      for (const b of matchedBundles) {
        const bCostNum = parseFloat(String(b.cost || '').replace(/\s+/g, '').replace(',', '.'));
        if (!Number.isFinite(bCostNum) || bCostNum <= 0) continue;
        const bItemsHaveCost = b.itemIds.some((id) => {
          const it = (catalog.items || []).find((x) => x.id === id);
          return it && parseFloat(String(it.cost || '').replace(/\s+/g, '').replace(',', '.')) > 0;
        });
        if (!bItemsHaveCost) {
          const firstIt = (catalog.items || []).find((x) => x.id === b.itemIds[0]);
          const bCurr: Currency = firstIt
            ? parsePriceFields(firstIt.price, firstIt.currency, firstIt.priceFrom).currency
            : budgetCurrency;
          expensesAmount += convertCurrencyAmount(bCostNum, bCurr, budgetCurrency, eurToMdlRate);
        }
      }

      expensesAmount = Math.round(expensesAmount * 100) / 100;

      return {
        eventDate: dateMatch ? dateMatch[1] : '',
        budgetAmount,
        budgetCurrency,
        expensesAmount,
        profitAmount: Math.round((budgetAmount - expensesAmount) * 100) / 100,
      };
    },
    [catalog.items, bundles, eurToMdlRate]
  );

  // --- DASHBOARD FINANCIAL & BUSINESS METRICS ---
  const dashboardStats = useMemo(() => {
    let revenueTotal = 0;
    let expensesTotal = 0;
    let pipelineTotal = 0;
    let paidDealsCount = 0;

    let revEur = 0;
    let revMdl = 0;
    let profitEur = 0;
    let profitMdl = 0;

    const statusTotals: Record<string, { count: number; amount: number }> = {
      lead: { count: 0, amount: 0 },
      in_discussion: { count: 0, amount: 0 },
      contract: { count: 0, amount: 0 },
      paid: { count: 0, amount: 0 },
      completed: { count: 0, amount: 0 },
    };

    const now = new Date();
    const months: { key: string; label: string; revenue: number; profit: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(dateLocale, { month: 'short' });
      months.push({ key, label, revenue: 0, profit: 0 });
    }
    const monthMap = new Map(months.map((m) => [m.key, m]));

    const addDealToTotals = (
      rev: number,
      exp: number,
      currency: Currency,
      refDateStr?: string
    ) => {
      const convRev = convertToReportCurrency(rev, currency);
      const convExp = convertToReportCurrency(exp, currency);
      const convProfit = convRev - convExp;

      revenueTotal += convRev;
      expensesTotal += convExp;
      paidDealsCount += 1;

      if (currency === 'EUR') {
        revEur += rev;
        profitEur += rev - exp;
      } else {
        revMdl += rev;
        profitMdl += rev - exp;
      }

      if (refDateStr) {
        const dt = new Date(refDateStr);
        if (!isNaN(dt.getTime())) {
          const mKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
          const bucket = monthMap.get(mKey);
          if (bucket) {
            bucket.revenue += convRev;
            bucket.profit += convProfit;
          }
        }
      }
    };

    const normPhone = (s?: string) => (s || '').replace(/\D/g, '').slice(-8);
    const normText = (s?: string) => (s || '').trim().toLowerCase();

    const findMatchingClientForLead = (lead: Lead): ClientDossier | undefined => {
      const lp = normPhone(lead.phone);
      const ln = normText(lead.name);
      const ls = normText(lead.service);

      const contactClients = clients.filter((c) => {
        const cp = normPhone(c.phone);
        const cn = normText(c.name);
        if (lp.length >= 6 && cp.length >= 6) return lp === cp;
        return Boolean(ln && cn === ln);
      });
      if (contactClients.length === 0) return undefined;

      const byServiceOrNotes = contactClients.find((c) => {
        const cs = normText(c.eventType);
        const cNotes = normText(c.notes);
        const lm = normText(lead.message);
        return (ls && cs === ls) || (lm && cNotes.includes(lm));
      });
      if (byServiceOrNotes) return byServiceOrNotes;

      const sameContactLeadsCount = leads.filter((l) => {
        const op = normPhone(l.phone);
        const on = normText(l.name);
        if (lp.length >= 6 && op.length >= 6) return lp === op;
        return Boolean(ln && on === ln);
      }).length;

      if (contactClients.length === 1 && sameContactLeadsCount === 1) {
        return contactClients[0];
      }
      return undefined;
    };

    // Map clients linked to active/completed leads so converted leads use the client's saved revenue/expenses once without double-counting
    const clientIdsPromotedByLead = new Set<string>();
    const activeOrCompletedLeads = leads.filter(
      (l) => l.status === 'in_progress' || l.status === 'completed'
    );

    for (const lead of activeOrCompletedLeads) {
      const matchedClient = findMatchingClientForLead(lead);
      if (matchedClient) {
        if (matchedClient.status !== 'archived') {
          clientIdsPromotedByLead.add(matchedClient.id);
        }
        continue;
      }

      const lFin = computeLeadFinancials(lead);
      if (lFin.budgetAmount > 0 || lFin.expensesAmount > 0) {
        addDealToTotals(
          lFin.budgetAmount,
          lFin.expensesAmount,
          lFin.budgetCurrency,
          lFin.eventDate || lead.createdAt
        );
      }
    }

    for (const c of clients) {
      const fin = parseClientFinancials(c);
      const convRev = convertToReportCurrency(fin.revenue, fin.currency);

      if (statusTotals[c.status]) {
        statusTotals[c.status].count += 1;
        statusTotals[c.status].amount += convRev;
      }

      if (
        c.status === 'paid' ||
        c.status === 'completed' ||
        (c.status !== 'archived' && clientIdsPromotedByLead.has(c.id))
      ) {
        let resolvedExpenses = fin.expenses;
        if (resolvedExpenses <= 0) {
          const est = computeLeadFinancials({
            id: c.id,
            name: c.name,
            phone: c.phone,
            service: c.eventType || '',
            message: [c.notes, c.preferences].filter(Boolean).join('\n'),
            status: 'in_progress',
            createdAt: c.createdAt,
          });
          if (est.expensesAmount > 0) {
            resolvedExpenses = convertCurrencyAmount(
              est.expensesAmount,
              est.budgetCurrency,
              fin.currency,
              eurToMdlRate
            );
          }
        }
        addDealToTotals(fin.revenue, resolvedExpenses, fin.currency, c.eventDate || c.createdAt);
      } else if (c.status === 'contract' || c.status === 'in_discussion') {
        pipelineTotal += convRev;
      }
    }

    const netProfit = revenueTotal - expensesTotal;
    const profitMargin = revenueTotal > 0 ? Math.round((netProfit / revenueTotal) * 100) : 0;
    const avgDeal = paidDealsCount > 0 ? revenueTotal / paidDealsCount : 0;

    const completedLeads = leads.filter((l) => l.status === 'completed').length;
    const conversionRate =
      leads.length > 0 ? Math.round((completedLeads / leads.length) * 100) : 0;

    const activeItems = (catalog.items || []).filter((i) => i.active !== false);
    const itemsEur = activeItems.filter(
      (i) => parsePriceFields(i.price, i.currency, i.priceFrom).currency === 'EUR'
    ).length;
    const itemsMdl = activeItems.filter(
      (i) => parsePriceFields(i.price, i.currency, i.priceFrom).currency === 'MDL'
    ).length;
    const itemsWithFrom = activeItems.filter(
      (i) => parsePriceFields(i.price, i.currency, i.priceFrom).priceFrom
    ).length;

    const todayStr = new Date().toISOString().split('T')[0];
    const upcomingEvents = clients
      .filter((c) => c.eventDate && c.eventDate >= todayStr && c.status !== 'archived')
      .sort((a, b) => (a.eventDate || '').localeCompare(b.eventDate || ''))
      .slice(0, 5);

    return {
      revenueTotal,
      expensesTotal,
      netProfit,
      profitMargin,
      pipelineTotal,
      avgDeal,
      paidDealsCount,
      revEur,
      revMdl,
      profitEur,
      profitMdl,
      conversionRate,
      months,
      statusTotals,
      activeItemsCount: activeItems.length,
      itemsEur,
      itemsMdl,
      itemsWithFrom,
      upcomingEvents,
    };
  }, [clients, leads, catalog.items, convertToReportCurrency, dateLocale, computeLeadFinancials]);

  // --- LEADS ACTIONS ---
  const handleStatusChange = async (leadId: string, newStatus: LeadStatus) => {
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l)));
    try {
      await fetch('/api/admin/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: leadId, status: newStatus }),
      });
      showToast(t.toasts.statusUpdated);
    } catch (err) {
      console.error('Failed to update status', err);
    }
  };

  const handleSaveLeadNote = async (lead: Lead, noteValue: string) => {
    if ((lead.notes || '') === noteValue) return;
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, notes: noteValue } : l)));
    try {
      await fetch('/api/admin/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id, status: lead.status, notes: noteValue }),
      });
      showToast(t.toasts.noteSaved);
    } catch (err) {
      console.error('Failed to save lead note', err);
    }
  };

  const handleConvertLeadToClient = (lead: Lead) => {
    const { eventDate, budgetAmount, budgetCurrency, expensesAmount } = computeLeadFinancials(lead);

    setConvertingLeadId(lead.id);
    setEditingClient({
      name: lead.name,
      phone: lead.phone,
      email: lead.email || '',
      eventDate,
      eventType: lead.service || t.clients.defaultEventType,
      budgetAmount,
      budgetCurrency,
      expensesAmount,
      status: 'in_discussion',
      notes: [lead.notes, lead.message].filter(Boolean).join('\n'),
      preferences: '',
    });
    setClientModalOpen(true);
    showToast(t.toasts.leadConverted);
  };

  const handleDeleteLead = (leadId: string) => {
    askConfirm(t.leads.confirmDelete, async () => {
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      try {
        await fetch(`/api/admin/leads?id=${leadId}`, { method: 'DELETE' });
        showToast(t.toasts.leadDeleted);
      } catch (err) {
        console.error('Failed to delete lead', err);
      }
    });
  };

  // --- CLIENT ACTIONS (CRM) ---
  const openAddClientModal = () => {
    setConvertingLeadId(null);
    setEditingClient({
      name: '',
      phone: '',
      email: '',
      eventDate: '',
      eventType: t.clients.defaultEventType,
      budget: '',
      budgetAmount: 0,
      budgetCurrency: 'EUR',
      expensesAmount: 0,
      status: 'lead',
      notes: '',
      preferences: '',
    });
    setClientModalOpen(true);
  };

  const openEditClientModal = (c: ClientDossier) => {
    setConvertingLeadId(null);
    const fin = parseClientFinancials(c);
    setEditingClient({
      ...c,
      budgetAmount: fin.revenue,
      budgetCurrency: fin.currency,
      expensesAmount: fin.expenses,
    });
    setClientModalOpen(true);
  };

  const handleQuickClientStatus = async (client: ClientDossier, newStatus: ClientDossier['status']) => {
    setClients((prev) => prev.map((c) => (c.id === client.id ? { ...c, status: newStatus } : c)));
    try {
      await fetch('/api/admin/clients', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: client.id, status: newStatus }),
      });
      showToast(t.toasts.statusUpdated);
    } catch (err) {
      console.error('Failed to update client status', err);
    }
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient || !editingClient.name || !editingClient.phone) return;

    const currency: Currency = editingClient.budgetCurrency === 'MDL' ? 'MDL' : 'EUR';
    const budgetAmount = Number(editingClient.budgetAmount) || 0;
    const expensesAmount = Number(editingClient.expensesAmount) || 0;
    const payload = {
      ...editingClient,
      budgetAmount,
      budgetCurrency: currency,
      expensesAmount,
      budget:
        budgetAmount > 0 ? formatMoney(budgetAmount, currency, lang) : editingClient.budget || '',
    };

    try {
      if (editingClient.id) {
        const res = await fetch('/api/admin/clients', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const { client } = await res.json();
          setClients((prev) => prev.map((c) => (c.id === client.id ? client : c)));
          showToast(t.toasts.clientSaved);
        }
      } else {
        const res = await fetch('/api/admin/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const { client } = await res.json();
          setClients((prev) => [client, ...prev]);
          showToast(t.toasts.clientSaved);

          if (convertingLeadId) {
            handleStatusChange(convertingLeadId, 'in_progress');
            setConvertingLeadId(null);
            setActiveTab('clients');
          }
        }
      }
      setClientModalOpen(false);
      setEditingClient(null);
    } catch (err) {
      console.error('Failed to save client', err);
    }
  };

  const handleDeleteClient = (id: string) => {
    askConfirm(t.clients.confirmDelete, async () => {
      setClients((prev) => prev.filter((c) => c.id !== id));
      try {
        await fetch(`/api/admin/clients?id=${id}`, { method: 'DELETE' });
        showToast(t.toasts.clientDeleted);
      } catch (err) {
        console.error('Failed to delete client', err);
      }
    });
  };

  const handleExportClientsCsv = () => {
    const headers = ['Name', 'Phone', 'Email', 'Event Date', 'Event Type', 'Status', 'Revenue', 'Expenses', 'Profit', 'Currency', 'Notes'];
    const rows = clients.map((c) => {
      const fin = parseClientFinancials(c);
      return [
        c.name,
        c.phone,
        c.email || '',
        c.eventDate || '',
        c.eventType || '',
        c.status,
        String(fin.revenue),
        String(fin.expenses),
        String(fin.profit),
        fin.currency,
        (c.notes || '').replace(/\r?\n/g, ' '),
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `luxe-clients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t.toasts.csvExported);
  };

  // --- AI / GOOGLE AUTO-TRANSLATION HELPER ---
  const autoTranslateFields = async (
    fields: Record<string, { ru?: string; ro?: string; en?: string }>,
    showFeedback = true
  ): Promise<Record<string, LocalizedString> | null> => {
    const hasAnyText = Object.values(fields).some(
      (v) => (v?.ru || '').trim() || (v?.ro || '').trim() || (v?.en || '').trim()
    );
    if (!hasAnyText) {
      if (showFeedback) showToast(t.translate.emptySource);
      return null;
    }

    setIsTranslating(true);
    try {
      const res = await fetch('/api/admin/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields }),
      });
      if (!res.ok) throw new Error('Translate request failed');
      const data = await res.json();
      if (showFeedback) {
        showToast(data.provider === 'none' ? t.translate.alreadyFilled : t.translate.done);
      }
      return data.translated || null;
    } catch (err) {
      console.error('Auto-translate error:', err);
      if (showFeedback) showToast(t.translate.error);
      return null;
    } finally {
      setIsTranslating(false);
    }
  };

  const buildFeaturesArray = (draft: { ru: string; ro: string; en: string }): LocalizedString[] => {
    const ruLines = draft.ru.split('\n').map((s) => s.trim());
    const roLines = draft.ro.split('\n').map((s) => s.trim());
    const enLines = draft.en.split('\n').map((s) => s.trim());
    const maxLen = Math.max(ruLines.length, roLines.length, enLines.length);
    const out: LocalizedString[] = [];
    for (let i = 0; i < maxLen; i++) {
      const r = ruLines[i] || '';
      const ro = roLines[i] || '';
      const en = enLines[i] || '';
      const fallback = r || ro || en;
      if (fallback) {
        out.push({
          ru: r || fallback,
          ro: ro || fallback,
          en: en || fallback,
        });
      }
    }
    return out;
  };

  // --- CATALOG ACTIONS ---
  const openAddItemModal = () => {
    setEditingItem({
      categoryId:
        catalogCategoryFilter !== 'all'
          ? catalogCategoryFilter
          : catalog.categories[0]?.id || 'photozones',
      title: { ru: '', ro: '', en: '' },
      description: { ru: '', ro: '', en: '' },
      price: '',
      currency: 'EUR',
      priceFrom: true,
      image: '',
      badge: t.catalog.defaultBadge,
      active: true,
      order: (catalog.items?.length || 0) + 1,
    });
    setItemFeaturesDraft({ ru: '', ro: '', en: '' });
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: CatalogItem) => {
    const parsed = parsePriceFields(item.price, item.currency, item.priceFrom);
    setEditingItem({
      ...item,
      price: parsed.amount || item.price,
      currency: parsed.currency,
      priceFrom: parsed.priceFrom,
    });
    const feats = item.features || [];
    setItemFeaturesDraft({
      ru: feats.map((f) => (typeof f === 'string' ? f : f.ru || '')).join('\n'),
      ro: feats.map((f) => (typeof f === 'string' ? f : f.ro || '')).join('\n'),
      en: feats.map((f) => (typeof f === 'string' ? f : f.en || '')).join('\n'),
    });
    setItemModalOpen(true);
  };

  const handleTranslateItemModal = async () => {
    if (!editingItem) return;
    const translated = await autoTranslateFields(
      {
        title: editingItem.title || { ru: '', ro: '', en: '' },
        description: editingItem.description || { ru: '', ro: '', en: '' },
        features: itemFeaturesDraft,
      },
      true
    );
    if (translated) {
      setEditingItem((prev) =>
        prev
          ? {
              ...prev,
              title: translated.title || prev.title,
              description: translated.description || prev.description,
            }
          : prev
      );
      if (translated.features) {
        setItemFeaturesDraft(translated.features);
      }
    }
  };

  const handleToggleItemActive = async (item: CatalogItem) => {
    const nextActive = item.active === false;
    setCatalog((prev) => ({
      ...prev,
      items: prev.items.map((i) => (i.id === item.id ? { ...i, active: nextActive } : i)),
    }));
    try {
      await fetch('/api/admin/catalog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'item',
          id: item.id,
          updates: { active: nextActive },
        }),
      });
      showToast(t.toasts.visibilityUpdated);
    } catch (err) {
      console.error('Failed to toggle item visibility', err);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    // Auto-translate any missing languages before saving
    let finalTitle = editingItem.title || { ru: '', ro: '', en: '' };
    let finalDesc = editingItem.description || { ru: '', ro: '', en: '' };
    let finalFeatDraft = itemFeaturesDraft;

    const needsAutoTranslate =
      !finalTitle.ro?.trim() ||
      !finalTitle.en?.trim() ||
      !finalDesc.ro?.trim() ||
      !finalDesc.en?.trim() ||
      (finalFeatDraft.ru.trim() && (!finalFeatDraft.ro.trim() || !finalFeatDraft.en.trim()));

    if (needsAutoTranslate) {
      const tr = await autoTranslateFields(
        {
          title: finalTitle,
          description: finalDesc,
          features: finalFeatDraft,
        },
        false
      );
      if (tr) {
        finalTitle = tr.title || finalTitle;
        finalDesc = tr.description || finalDesc;
        finalFeatDraft = tr.features || finalFeatDraft;
      }
    }

    const parsedFeatures = buildFeaturesArray(finalFeatDraft);

    const itemPayload = {
      ...editingItem,
      title: {
        ru: finalTitle.ru || finalTitle.ro || finalTitle.en,
        ro: finalTitle.ro || finalTitle.ru || finalTitle.en,
        en: finalTitle.en || finalTitle.ru || finalTitle.ro,
      },
      description: {
        ru: finalDesc.ru || finalDesc.ro || finalDesc.en,
        ro: finalDesc.ro || finalDesc.ru || finalDesc.en,
        en: finalDesc.en || finalDesc.ru || finalDesc.ro,
      },
      currency: editingItem.currency === 'MDL' ? 'MDL' : 'EUR',
      priceFrom: Boolean(editingItem.priceFrom),
      features: parsedFeatures,
    };

    try {
      if (editingItem.id) {
        const res = await fetch('/api/admin/catalog', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'item',
            id: editingItem.id,
            updates: itemPayload,
          }),
        });
        if (res.ok) {
          const { item } = await res.json();
          setCatalog((prev) => ({
            ...prev,
            items: prev.items.map((i) => (i.id === item.id ? item : i)),
          }));
          showToast(t.toasts.itemSaved);
          setItemModalOpen(false);
        } else {
          const errData = await res.json().catch(() => ({}));
          showToast(errData.error || 'Ошибка сохранения позиции');
        }
      } else {
        const res = await fetch('/api/admin/catalog', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'item',
            data: itemPayload,
          }),
        });
        if (res.ok) {
          const { item } = await res.json();
          setCatalog((prev) => ({
            ...prev,
            items: [...prev.items, item],
          }));
          showToast(t.toasts.itemSaved);
          setItemModalOpen(false);
        } else {
          const errData = await res.json().catch(() => ({}));
          showToast(errData.error || 'Ошибка создания позиции');
        }
      }
    } catch (err) {
      console.error('Failed to save catalog item', err);
      showToast('Ошибка сети при сохранении позиции');
    }
  };

  const handleDeleteItem = (itemId: string) => {
    askConfirm(t.catalog.confirmDelete, async () => {
      setCatalog((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.id !== itemId),
      }));
      try {
        await fetch(`/api/admin/catalog?type=item&id=${itemId}`, { method: 'DELETE' });
        showToast(t.toasts.itemDeleted);
      } catch (err) {
        console.error('Failed to delete item', err);
      }
    });
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.ru && !newCatName.ro && !newCatName.en) return;

    let finalCat = newCatName;
    if (!finalCat.ro.trim() || !finalCat.en.trim() || !finalCat.ru.trim()) {
      const tr = await autoTranslateFields({ name: finalCat }, false);
      if (tr?.name) finalCat = tr.name;
    }

    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'category',
          data: {
            name: {
              ru: finalCat.ru || finalCat.ro || finalCat.en,
              ro: finalCat.ro || finalCat.ru || finalCat.en,
              en: finalCat.en || finalCat.ru || finalCat.ro,
            },
            order: (catalog.categories?.length || 0) + 1,
          },
        }),
      });

      if (res.ok) {
        const { category } = await res.json();
        setCatalog((prev) => ({
          ...prev,
          categories: [...prev.categories, category],
        }));
        setNewCatName({ ru: '', ro: '', en: '' });
        showToast(t.toasts.categorySaved);
      }
    } catch (err) {
      console.error('Failed to add category', err);
    }
  };

  const startEditCategory = (c: CatalogCategory) => {
    setEditingCatId(c.id);
    setEditingCatDraft({
      ru: c.name.ru || '',
      ro: c.name.ro || '',
      en: c.name.en || '',
    });
  };

  const handleSaveCategoryEdit = async (catId: string) => {
    if (!editingCatDraft.ru.trim() && !editingCatDraft.ro.trim()) return;
    let draft = editingCatDraft;
    if (!draft.ro.trim() || !draft.en.trim() || !draft.ru.trim()) {
      const tr = await autoTranslateFields({ name: draft }, false);
      if (tr?.name) draft = tr.name;
    }
    const base = draft.ru.trim() || draft.ro.trim() || draft.en.trim();
    const updatedName = {
      ru: draft.ru.trim() || base,
      ro: draft.ro.trim() || base,
      en: draft.en.trim() || base,
    };
    setCatalog((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === catId ? { ...c, name: updatedName } : c)),
    }));
    setEditingCatId(null);
    try {
      await fetch('/api/admin/catalog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'category',
          id: catId,
          updates: { name: updatedName },
        }),
      });
      showToast(t.toasts.categorySaved);
    } catch (err) {
      console.error('Failed to update category', err);
    }
  };

  const handleDeleteCategory = (catId: string) => {
    askConfirm(t.catalog.confirmDeleteCat, async () => {
      setCatalog((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== catId),
        items: prev.items.filter((i) => i.categoryId !== catId),
      }));
      try {
        await fetch(`/api/admin/catalog?type=category&id=${catId}`, { method: 'DELETE' });
        showToast(t.toasts.categoryDeleted);
      } catch (err) {
        console.error('Failed to delete category', err);
      }
    });
  };

  // --- PORTFOLIO ACTIONS (BASE64 -> SUPABASE) ---
  const openAddPortfolioModal = () => {
    setEditingPortfolio({
      title: { ru: '', ro: '', en: '' },
      category: { ru: '', ro: '', en: '' },
      image: '',
      order: portfolio.length + 1,
      active: true,
    });
    setPortfolioModalOpen(true);
  };

  const openEditPortfolioModal = (item: PortfolioItem) => {
    setEditingPortfolio({ ...item });
    setPortfolioModalOpen(true);
  };

  const handleTogglePortfolioActive = async (item: PortfolioItem) => {
    const nextActive = item.active === false;
    setPortfolio((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, active: nextActive } : p))
    );
    try {
      await fetch('/api/admin/portfolio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, updates: { active: nextActive } }),
      });
      showToast(t.toasts.visibilityUpdated);
    } catch (err) {
      console.error('Failed to toggle portfolio visibility', err);
    }
  };

  const handleMovePortfolio = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= portfolio.length) return;

    const reordered = [...portfolio];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const withNewOrders = reordered.map((p, idx) => ({ ...p, order: idx + 1 }));
    setPortfolio(withNewOrders);

    try {
      await Promise.all([
        fetch('/api/admin/portfolio', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: withNewOrders[index].id,
            updates: { order: withNewOrders[index].order },
          }),
        }),
        fetch('/api/admin/portfolio', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: withNewOrders[targetIdx].id,
            updates: { order: withNewOrders[targetIdx].order },
          }),
        }),
      ]);
      showToast(t.toasts.orderUpdated);
    } catch (err) {
      console.error('Failed to reorder portfolio', err);
    }
  };

  const handleTranslatePortfolioModal = async () => {
    if (!editingPortfolio) return;
    const tr = await autoTranslateFields(
      {
        title: editingPortfolio.title || { ru: '', ro: '', en: '' },
        category: editingPortfolio.category || { ru: '', ro: '', en: '' },
      },
      true
    );
    if (tr) {
      setEditingPortfolio((prev) =>
        prev
          ? {
              ...prev,
              title: tr.title || prev.title,
              category: tr.category || prev.category,
            }
          : prev
      );
    }
  };

  const handleSavePortfolio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPortfolio || !editingPortfolio.image) return;
    const hasTitle =
      editingPortfolio.title?.ru?.trim() ||
      editingPortfolio.title?.ro?.trim() ||
      editingPortfolio.title?.en?.trim();
    if (!hasTitle) return;

    let finalTitle = editingPortfolio.title || { ru: '', ro: '', en: '' };
    let finalCategory = editingPortfolio.category || { ru: '', ro: '', en: '' };

    if (
      !finalTitle.ro?.trim() ||
      !finalTitle.en?.trim() ||
      !finalTitle.ru?.trim() ||
      !finalCategory.ro?.trim() ||
      !finalCategory.en?.trim()
    ) {
      const tr = await autoTranslateFields(
        { title: finalTitle, category: finalCategory },
        false
      );
      if (tr) {
        finalTitle = tr.title || finalTitle;
        finalCategory = tr.category || finalCategory;
      }
    }

    const baseTitle = finalTitle.ru || finalTitle.ro || finalTitle.en || '';
    const baseCat = finalCategory.ru || finalCategory.ro || finalCategory.en || 'Портфолио';

    const payload = {
      title: {
        ru: finalTitle.ru || baseTitle,
        ro: finalTitle.ro || baseTitle,
        en: finalTitle.en || baseTitle,
      },
      category: {
        ru: finalCategory.ru || baseCat,
        ro: finalCategory.ro || baseCat,
        en: finalCategory.en || baseCat,
      },
      image: editingPortfolio.image,
      order: Number(editingPortfolio.order) || 0,
      active: editingPortfolio.active !== false,
    };

    try {
      if (editingPortfolio.id) {
        const res = await fetch('/api/admin/portfolio', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingPortfolio.id, updates: payload }),
        });
        if (res.ok) {
          const { item } = await res.json();
          setPortfolio((prev) =>
            prev.map((p) => (p.id === item.id ? item : p)).sort((a, b) => a.order - b.order)
          );
          showToast(t.toasts.portfolioSaved);
        }
      } else {
        const res = await fetch('/api/admin/portfolio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const { item } = await res.json();
          setPortfolio((prev) => [...prev, item].sort((a, b) => a.order - b.order));
          showToast(t.toasts.portfolioSaved);
        }
      }
      setPortfolioModalOpen(false);
      setEditingPortfolio(null);
    } catch (err) {
      console.error('Failed to save portfolio item', err);
    }
  };

  const handleDeletePortfolio = (id: string) => {
    askConfirm(t.portfolio.confirmDelete, async () => {
      setPortfolio((prev) => prev.filter((p) => p.id !== id));
      try {
        await fetch(`/api/admin/portfolio?id=${id}`, { method: 'DELETE' });
        showToast(t.toasts.portfolioDeleted);
      } catch (err) {
        console.error('Failed to delete portfolio item', err);
      }
    });
  };

  // --- B2B PUBLICATIONS ACTIONS ---
  const openAddB2BModal = () => {
    setEditingB2B({
      title: { ru: '', ro: '', en: '' },
      subtitle: { ru: 'B2B', ro: 'B2B', en: 'B2B' },
      description: { ru: '', ro: '', en: '' },
      price: '',
      currency: 'EUR',
      priceFrom: true,
      image: '',
      order: b2bItems.length + 1,
      active: true,
    });
    setB2bFeaturesDraft({ ru: '', ro: '', en: '' });
    setB2bModalOpen(true);
  };

  const openEditB2BModal = (item: B2BItem) => {
    const parsed = parsePriceFields(item.price, item.currency, item.priceFrom);
    setEditingB2B({
      ...item,
      price: item.price ? parsed.amount || item.price : '',
      currency: parsed.currency,
      priceFrom: typeof item.priceFrom === 'boolean' ? item.priceFrom : true,
    });
    const feats = item.features || [];
    setB2bFeaturesDraft({
      ru: feats.map((f) => (typeof f === 'string' ? f : f.ru || '')).join('\n'),
      ro: feats.map((f) => (typeof f === 'string' ? f : f.ro || '')).join('\n'),
      en: feats.map((f) => (typeof f === 'string' ? f : f.en || '')).join('\n'),
    });
    setB2bModalOpen(true);
  };

  const handleTranslateB2BModal = async () => {
    if (!editingB2B) return;
    const tr = await autoTranslateFields(
      {
        title: editingB2B.title || { ru: '', ro: '', en: '' },
        subtitle: editingB2B.subtitle || { ru: '', ro: '', en: '' },
        description: editingB2B.description || { ru: '', ro: '', en: '' },
        features: b2bFeaturesDraft,
      },
      true
    );
    if (tr) {
      setEditingB2B((prev) =>
        prev
          ? {
              ...prev,
              title: tr.title || prev.title,
              subtitle: tr.subtitle || prev.subtitle,
              description: tr.description || prev.description,
            }
          : prev
      );
      if (tr.features) setB2bFeaturesDraft(tr.features);
    }
  };

  const handleToggleB2BActive = async (item: B2BItem) => {
    const nextActive = item.active === false;
    setB2bItems((prev) =>
      prev.map((b) => (b.id === item.id ? { ...b, active: nextActive } : b))
    );
    try {
      await fetch('/api/admin/b2b', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, updates: { active: nextActive } }),
      });
      showToast(t.toasts.visibilityUpdated);
    } catch (err) {
      console.error('Failed to toggle B2B visibility', err);
    }
  };

  const handleMoveB2B = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= b2bItems.length) return;

    const reordered = [...b2bItems];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const withNewOrders = reordered.map((b, idx) => ({ ...b, order: idx + 1 }));
    setB2bItems(withNewOrders);

    try {
      await Promise.all([
        fetch('/api/admin/b2b', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: withNewOrders[index].id,
            updates: { order: withNewOrders[index].order },
          }),
        }),
        fetch('/api/admin/b2b', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: withNewOrders[targetIdx].id,
            updates: { order: withNewOrders[targetIdx].order },
          }),
        }),
      ]);
      showToast(t.toasts.orderUpdated);
    } catch (err) {
      console.error('Failed to reorder B2B items', err);
    }
  };

  const handleSaveB2B = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingB2B) return;

    let finalTitle = editingB2B.title || { ru: '', ro: '', en: '' };
    let finalSubtitle = editingB2B.subtitle || { ru: '', ro: '', en: '' };
    let finalDesc = editingB2B.description || { ru: '', ro: '', en: '' };
    let finalFeatDraft = b2bFeaturesDraft;

    const needsTranslate =
      !finalTitle.ro?.trim() ||
      !finalTitle.en?.trim() ||
      !finalDesc.ro?.trim() ||
      !finalDesc.en?.trim() ||
      (finalFeatDraft.ru.trim() && (!finalFeatDraft.ro.trim() || !finalFeatDraft.en.trim()));

    if (needsTranslate) {
      const tr = await autoTranslateFields(
        {
          title: finalTitle,
          subtitle: finalSubtitle,
          description: finalDesc,
          features: finalFeatDraft,
        },
        false
      );
      if (tr) {
        finalTitle = tr.title || finalTitle;
        finalSubtitle = tr.subtitle || finalSubtitle;
        finalDesc = tr.description || finalDesc;
        finalFeatDraft = tr.features || finalFeatDraft;
      }
    }

    const baseTitle = finalTitle.ru || finalTitle.ro || finalTitle.en || '';
    const baseSub = finalSubtitle.ru || finalSubtitle.ro || finalSubtitle.en || '';
    const baseDesc = finalDesc.ru || finalDesc.ro || finalDesc.en || '';

    const payload = {
      title: {
        ru: finalTitle.ru || baseTitle,
        ro: finalTitle.ro || baseTitle,
        en: finalTitle.en || baseTitle,
      },
      subtitle: {
        ru: finalSubtitle.ru || baseSub,
        ro: finalSubtitle.ro || baseSub,
        en: finalSubtitle.en || baseSub,
      },
      description: {
        ru: finalDesc.ru || baseDesc,
        ro: finalDesc.ro || baseDesc,
        en: finalDesc.en || baseDesc,
      },
      features: buildFeaturesArray(finalFeatDraft),
      price: editingB2B.price || '',
      currency: editingB2B.currency === 'MDL' ? 'MDL' : 'EUR',
      priceFrom: Boolean(editingB2B.priceFrom),
      image: editingB2B.image || '',
      order: Number(editingB2B.order) || 1,
      active: editingB2B.active !== false,
    };

    try {
      if (editingB2B.id) {
        const res = await fetch('/api/admin/b2b', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingB2B.id, updates: payload }),
        });
        if (res.ok) {
          const { item } = await res.json();
          setB2bItems((prev) =>
            prev.map((b) => (b.id === item.id ? item : b)).sort((a, b) => a.order - b.order)
          );
          showToast(t.b2b.savedToast);
        }
      } else {
        const res = await fetch('/api/admin/b2b', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const { item } = await res.json();
          setB2bItems((prev) => [...prev, item].sort((a, b) => a.order - b.order));
          showToast(t.b2b.savedToast);
        }
      }
      setB2bModalOpen(false);
      setEditingB2B(null);
    } catch (err) {
      console.error('Failed to save B2B item', err);
    }
  };

  const handleDeleteB2B = (id: string) => {
    askConfirm(t.b2b.confirmDelete, async () => {
      setB2bItems((prev) => prev.filter((b) => b.id !== id));
      try {
        await fetch(`/api/admin/b2b?id=${id}`, { method: 'DELETE' });
        showToast(t.b2b.deletedToast);
      } catch (err) {
        console.error('Failed to delete B2B item', err);
      }
    });
  };

  // --- BUNDLES (COMBO DISCOUNTS) ACTIONS ---
  const openAddBundleModal = () => {
    const defaultSelected = (catalog.items || []).slice(0, 2).map((it) => it.id);
    setEditingBundle({
      title: { ru: '', ro: '', en: '' },
      description: { ru: '', ro: '', en: '' },
      itemIds: defaultSelected,
      discountPercent: 15,
      cost: '',
      badge: '-15% КОМБО',
      order: bundles.length + 1,
      active: true,
    });
    setBundleModalOpen(true);
  };

  const openEditBundleModal = (b: BundleItem) => {
    setEditingBundle({
      ...b,
      itemIds: Array.isArray(b.itemIds) ? [...b.itemIds] : [],
    });
    setBundleModalOpen(true);
  };

  const handleToggleBundleItem = (itemId: string) => {
    setEditingBundle((prev) => {
      if (!prev) return prev;
      const current = Array.isArray(prev.itemIds) ? prev.itemIds : [];
      const next = current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId];
      return { ...prev, itemIds: next };
    });
  };

  const handleTranslateBundleModal = async () => {
    if (!editingBundle) return;
    const tr = await autoTranslateFields(
      {
        title: editingBundle.title || { ru: '', ro: '', en: '' },
        description: editingBundle.description || { ru: '', ro: '', en: '' },
      },
      true
    );
    if (tr) {
      setEditingBundle((prev) =>
        prev
          ? {
              ...prev,
              title: tr.title || prev.title,
              description: tr.description || prev.description,
            }
          : prev
      );
    }
  };

  const handleToggleBundleActive = async (b: BundleItem) => {
    const nextActive = b.active === false;
    setBundles((prev) =>
      prev.map((item) => (item.id === b.id ? { ...item, active: nextActive } : item))
    );
    try {
      await fetch('/api/admin/bundles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: b.id, updates: { active: nextActive } }),
      });
      showToast(t.toasts.visibilityUpdated);
    } catch (err) {
      console.error('Failed to toggle bundle visibility', err);
    }
  };

  const handleSaveBundle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBundle) return;
    const selectedIds = Array.isArray(editingBundle.itemIds) ? editingBundle.itemIds : [];
    if (selectedIds.length < 2) {
      showToast(t.bundles.minTwoError);
      return;
    }

    let finalTitle = editingBundle.title || { ru: '', ro: '', en: '' };
    let finalDesc = editingBundle.description || { ru: '', ro: '', en: '' };

    if (
      !finalTitle.ro?.trim() ||
      !finalTitle.en?.trim() ||
      !finalTitle.ru?.trim() ||
      (finalDesc.ru?.trim() && (!finalDesc.ro?.trim() || !finalDesc.en?.trim()))
    ) {
      const tr = await autoTranslateFields(
        { title: finalTitle, description: finalDesc },
        false
      );
      if (tr) {
        finalTitle = tr.title || finalTitle;
        finalDesc = tr.description || finalDesc;
      }
    }

    const baseTitle = finalTitle.ru || finalTitle.ro || finalTitle.en || '';
    const baseDesc = finalDesc.ru || finalDesc.ro || finalDesc.en || '';
    const pct = Math.max(1, Math.min(90, Number(editingBundle.discountPercent) || 10));

    const payload = {
      title: {
        ru: finalTitle.ru || baseTitle,
        ro: finalTitle.ro || baseTitle,
        en: finalTitle.en || baseTitle,
      },
      description: {
        ru: finalDesc.ru || baseDesc,
        ro: finalDesc.ro || baseDesc,
        en: finalDesc.en || baseDesc,
      },
      itemIds: selectedIds,
      discountPercent: pct,
      cost: editingBundle.cost ?? '',
      badge: editingBundle.badge || `-${pct}%`,
      order: Number(editingBundle.order) || 1,
      active: editingBundle.active !== false,
    };

    try {
      if (editingBundle.id) {
        const res = await fetch('/api/admin/bundles', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingBundle.id, updates: payload }),
        });
        if (!res.ok) {
          showToast('Ошибка сохранения набора');
          return;
        }
        const resData = await res.json();
        const savedBundle: BundleItem | undefined = resData.item || resData.bundle;
        if (savedBundle) {
          setBundles((prev) =>
            prev.map((b) => (b.id === savedBundle.id ? savedBundle : b))
          );
        }
        showToast(t.bundles.savedToast);
      } else {
        const res = await fetch('/api/admin/bundles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          showToast('Ошибка сохранения набора');
          return;
        }
        const resData = await res.json();
        const savedBundle: BundleItem | undefined = resData.item || resData.bundle;
        if (savedBundle) {
          setBundles((prev) => [...prev, savedBundle]);
        }
        showToast(t.bundles.savedToast);
      }
      setBundleModalOpen(false);
      setEditingBundle(null);
    } catch (err) {
      console.error('Failed to save bundle', err);
      showToast('Ошибка сохранения набора');
    }
  };

  const handleDeleteBundle = (id: string) => {
    askConfirm(t.bundles.confirmDelete, async () => {
      setBundles((prev) => prev.filter((b) => b.id !== id));
      try {
        await fetch(`/api/admin/bundles?id=${id}`, { method: 'DELETE' });
        showToast(t.bundles.deletedToast);
      } catch (err) {
        console.error('Failed to delete bundle', err);
      }
    });
  };

  // --- MULTI-SELECT & BULK ACTIONS ---
  const toggleIdInList = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    id: string
  ) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkCatalogVisibility = async (active: boolean) => {
    if (selectedCatalogIds.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedCatalogIds.map((id) =>
          fetch('/api/admin/catalog', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: 'item', id, updates: { active } }),
          })
        )
      );
      setCatalog((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          selectedCatalogIds.includes(it.id) ? { ...it, active } : it
        ),
      }));
      setSelectedCatalogIds([]);
      showToast(t.toasts.visibilityUpdated);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkCatalogDelete = () => {
    if (selectedCatalogIds.length === 0) return;
    const count = selectedCatalogIds.length;
    askConfirm(
      lang === 'ro'
        ? `Ștergeți definitiv ${count} poziții selectate din catalog?`
        : `Безвозвратно удалить выбранные позиции (${count} шт.) из прайс-листа?`,
      async () => {
        setBulkBusy(true);
        const idsToRemove = [...selectedCatalogIds];
        try {
          await Promise.all(
            idsToRemove.map((id) =>
              fetch(`/api/admin/catalog?type=item&id=${id}`, { method: 'DELETE' })
            )
          );
          setCatalog((prev) => ({
            ...prev,
            items: prev.items.filter((i) => !idsToRemove.includes(i.id)),
          }));
          setSelectedCatalogIds([]);
          showToast(t.toasts.itemDeleted);
        } finally {
          setBulkBusy(false);
        }
      }
    );
  };

  const handleBulkCatalogEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCatalogIds.length === 0) return;
    setBulkBusy(true);
    try {
      const updatesMap = new Map<string, Partial<CatalogItem>>();
      for (const id of selectedCatalogIds) {
        const item = catalog.items.find((i) => i.id === id);
        if (!item) continue;
        const upd: Partial<CatalogItem> = {};
        if (bulkCatalogForm.categoryId) upd.categoryId = bulkCatalogForm.categoryId;
        if (bulkCatalogForm.currency) upd.currency = bulkCatalogForm.currency;
        if (bulkCatalogForm.priceFrom === 'true') upd.priceFrom = true;
        if (bulkCatalogForm.priceFrom === 'false') upd.priceFrom = false;
        if (bulkCatalogForm.costValue.trim()) upd.cost = bulkCatalogForm.costValue.trim();

        if (bulkCatalogForm.priceMode === 'fixed' && bulkCatalogForm.priceValue.trim()) {
          upd.price = bulkCatalogForm.priceValue.trim();
        } else if (bulkCatalogForm.priceMode === 'percent' && bulkCatalogForm.priceValue.trim()) {
          const pct = parseFloat(bulkCatalogForm.priceValue);
          if (Number.isFinite(pct)) {
            const parsed = parsePriceFields(item.price, item.currency, item.priceFrom);
            if (parsed.numericAmount > 0) {
              const adjusted = Math.max(1, Math.round(parsed.numericAmount * (1 + pct / 100)));
              upd.price = String(adjusted);
            }
          }
        }
        if (Object.keys(upd).length > 0) {
          updatesMap.set(id, upd);
        }
      }

      const bulkPayload = Array.from(updatesMap.entries()).map(([id, updates]) => ({
        id,
        updates,
      }));

      if (bulkPayload.length > 0) {
        const res = await fetch('/api/admin/catalog', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'bulk_items', items: bulkPayload }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          showToast(errData.error || 'Ошибка массового обновления');
          return;
        }
      }

      setCatalog((prev) => ({
        ...prev,
        items: prev.items.map((it) => {
          const upd = updatesMap.get(it.id);
          return upd ? { ...it, ...upd } : it;
        }),
      }));
      setBulkEditCatalogOpen(false);
      setSelectedCatalogIds([]);
      setBulkCatalogForm({
        categoryId: '',
        currency: '',
        priceFrom: '',
        priceMode: 'none',
        priceValue: '',
        costValue: '',
      });
      showToast(t.toasts.itemSaved);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkBundlesVisibility = async (active: boolean) => {
    if (selectedBundleIds.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedBundleIds.map((id) =>
          fetch('/api/admin/bundles', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, updates: { active } }),
          })
        )
      );
      setBundles((prev) =>
        prev.map((b) => (selectedBundleIds.includes(b.id) ? { ...b, active } : b))
      );
      setSelectedBundleIds([]);
      showToast(t.toasts.visibilityUpdated);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkBundlesDiscount = async () => {
    const pct = Math.max(1, Math.min(90, Number(bulkBundleDiscount) || 0));
    if (selectedBundleIds.length === 0 || pct <= 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedBundleIds.map((id) => {
          const existing = bundles.find((b) => b.id === id);
          const nextBadge = existing?.badge
            ? existing.badge.replace(/-\d+%/, `-${pct}%`)
            : `-${pct}%`;
          return fetch('/api/admin/bundles', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id,
              updates: { discountPercent: pct, badge: nextBadge },
            }),
          });
        })
      );
      setBundles((prev) =>
        prev.map((b) =>
          selectedBundleIds.includes(b.id)
            ? {
                ...b,
                discountPercent: pct,
                badge: b.badge ? b.badge.replace(/-\d+%/, `-${pct}%`) : `-${pct}%`,
              }
            : b
        )
      );
      setSelectedBundleIds([]);
      showToast(t.bundles.savedToast);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkBundlesDelete = () => {
    if (selectedBundleIds.length === 0) return;
    const count = selectedBundleIds.length;
    askConfirm(
      lang === 'ro'
        ? `Ștergeți definitiv ${count} pachete combo selectate?`
        : `Удалить выбранные комбо-бандлы (${count} шт.)?`,
      async () => {
        setBulkBusy(true);
        const idsToRemove = [...selectedBundleIds];
        try {
          await Promise.all(
            idsToRemove.map((id) =>
              fetch(`/api/admin/bundles?id=${id}`, { method: 'DELETE' })
            )
          );
          setBundles((prev) => prev.filter((b) => !idsToRemove.includes(b.id)));
          setSelectedBundleIds([]);
          showToast(t.bundles.deletedToast);
        } finally {
          setBulkBusy(false);
        }
      }
    );
  };

  const handleBulkLeadsStatus = async (status: LeadStatus) => {
    if (selectedLeadIds.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedLeadIds.map((id) =>
          fetch('/api/admin/leads', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, status }),
          })
        )
      );
      setLeads((prev) =>
        prev.map((l) => (selectedLeadIds.includes(l.id) ? { ...l, status } : l))
      );
      setSelectedLeadIds([]);
      showToast(t.toasts.statusUpdated);
    } finally {
      setBulkBusy(false);
    }
  };

  // --- VIDEO & SOCIAL REVIEWS ACTIONS ---
  const openAddReviewModal = () => {
    setEditingReview({
      postUrl: '',
      platform: 'instagram',
      authorName: '',
      authorAvatar: '',
      coverImage: '',
      caption: { ru: '', ro: '', en: '' },
      order: reviews.length + 1,
      active: true,
    });
    setReviewModalOpen(true);
  };

  const openEditReviewModal = (r: ReviewItem) => {
    setEditingReview({ ...r, caption: { ...r.caption } });
    setReviewModalOpen(true);
  };

  const handleExtractReviewUrl = async () => {
    const url = editingReview?.postUrl?.trim();
    if (!url) return;
    setIsExtractingReview(true);
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'extract', url }),
      });
      const data = await res.json();
      if (res.ok && data?.extracted) {
        const ext = data.extracted;
        setEditingReview((prev) =>
          prev
            ? {
                ...prev,
                postUrl: ext.postUrl || prev.postUrl,
                platform: ext.platform || prev.platform,
                authorName: ext.authorName || prev.authorName,
                authorAvatar: ext.authorAvatar || prev.authorAvatar,
                coverImage: ext.coverImage || prev.coverImage,
                caption: {
                  ru: ext.caption || prev.caption?.ru || '',
                  ro: prev.caption?.ro || '',
                  en: prev.caption?.en || '',
                },
              }
            : prev
        );
        showToast(
          lang === 'ro'
            ? 'Datele postării au fost extrase automat!'
            : 'Данные поста (аватар, никнейм и описание) подтянуты!'
        );
      } else {
        showToast(
          lang === 'ro'
            ? 'Introduceți manual numele dacă postarea este privată'
            : 'Пост закрыт — проверьте/дополните поля ниже вручную'
        );
      }
    } catch {
      showToast('Ошибка при чтении ссылки');
    } finally {
      setIsExtractingReview(false);
    }
  };

  const handleTranslateReviewModal = async () => {
    if (!editingReview) return;
    const tr = await autoTranslateFields(
      { caption: editingReview.caption || { ru: '', ro: '', en: '' } },
      true
    );
    if (tr?.caption) {
      setEditingReview((prev) => (prev ? { ...prev, caption: tr.caption } : prev));
    }
  };

  const handleToggleReviewActive = async (r: ReviewItem) => {
    const nextActive = r.active === false;
    setReviews((prev) =>
      prev.map((item) => (item.id === r.id ? { ...item, active: nextActive } : item))
    );
    await fetch('/api/admin/reviews', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: r.id, updates: { active: nextActive } }),
    }).catch(() => {});
    showToast(t.toasts.visibilityUpdated);
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReview?.postUrl || !editingReview?.authorName) return;

    let finalCaption = editingReview.caption || { ru: '', ro: '', en: '' };
    if (finalCaption.ru?.trim() && (!finalCaption.ro?.trim() || !finalCaption.en?.trim())) {
      const tr = await autoTranslateFields({ caption: finalCaption }, false);
      if (tr?.caption) finalCaption = tr.caption;
    }

    const baseCap = finalCaption.ru || finalCaption.ro || finalCaption.en || '';
    const payload = {
      postUrl: editingReview.postUrl.trim(),
      platform: editingReview.platform || 'instagram',
      authorName: editingReview.authorName.trim().startsWith('@')
        ? editingReview.authorName.trim()
        : `@${editingReview.authorName.trim()}`,
      authorAvatar: editingReview.authorAvatar || '',
      coverImage: editingReview.coverImage || '',
      caption: {
        ru: finalCaption.ru || baseCap,
        ro: finalCaption.ro || baseCap,
        en: finalCaption.en || baseCap,
      },
      order: Number(editingReview.order) || 1,
      active: editingReview.active !== false,
    };

    if (editingReview.id) {
      const res = await fetch('/api/admin/reviews', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingReview.id, updates: payload }),
      });
      if (res.ok) {
        const { item } = await res.json();
        if (item) setReviews((prev) => prev.map((r) => (r.id === item.id ? item : r)));
        showToast(lang === 'ro' ? 'Recenzia a fost salvată' : 'Отзыв сохранён');
      }
    } else {
      const res = await fetch('/api/admin/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const { item } = await res.json();
        if (item) setReviews((prev) => [item, ...prev]);
        showToast(lang === 'ro' ? 'Recenzia a fost adăugată' : 'Отзыв опубликован');
      }
    }
    setReviewModalOpen(false);
    setEditingReview(null);
  };

  const handleDeleteReview = (id: string) => {
    askConfirm(
      lang === 'ro' ? 'Ștergeți această recenzie?' : 'Удалить этот отзыв?',
      async () => {
        setReviews((prev) => prev.filter((r) => r.id !== id));
        await fetch(`/api/admin/reviews?id=${id}`, { method: 'DELETE' }).catch(() => {});
        showToast(lang === 'ro' ? 'Recenzie ștearsă' : 'Отзыв удалён');
      }
    );
  };

  const handleBulkLeadsDelete = () => {
    if (selectedLeadIds.length === 0) return;
    const count = selectedLeadIds.length;
    askConfirm(
      lang === 'ro'
        ? `Ștergeți definitiv ${count} cereri selectate?`
        : `Безвозвратно удалить выбранные заявки (${count} шт.)?`,
      async () => {
        setBulkBusy(true);
        const idsToRemove = [...selectedLeadIds];
        try {
          await Promise.all(
            idsToRemove.map((id) =>
              fetch(`/api/admin/leads?id=${id}`, { method: 'DELETE' })
            )
          );
          setLeads((prev) => prev.filter((l) => !idsToRemove.includes(l.id)));
          setSelectedLeadIds([]);
          showToast(t.toasts.leadDeleted);
        } finally {
          setBulkBusy(false);
        }
      }
    );
  };

  const createTestLead = async () => {
    const testNames = ['Анастасия Руссу', 'Mihail Cebanu', 'Victoria Moraru', 'Alexander Popov'];
    const testServices =
      lang === 'ro'
        ? ['Fotozonă lucioasă cu neon (de la 280 €)', 'Candy bar «Royal Sweet»', 'Eveniment la cheie']
        : ['Глянцевая фотозона с неоном (от 280 €)', 'Кэнди бар «Royal Sweet»', 'Организация под ключ'];
    const randomName = testNames[Math.floor(Math.random() * testNames.length)];
    const randomService = testServices[Math.floor(Math.random() * testServices.length)];

    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: randomName,
        phone: '+37368' + Math.floor(100000 + Math.random() * 900000),
        email: 'client@gmail.com',
        message:
          lang === 'ro'
            ? 'Bună ziua! Dorim să rezervăm decorul pentru eveniment.'
            : 'Добрый день! Хотим забронировать оформление для праздника.',
        service: randomService,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      setLeads((prev) => [data.lead, ...prev]);
      showToast(t.toasts.leadCreated);
    }
  };

  // Filtered Lists
  const newLeadsCount = leads.filter((l) => l.status === 'new').length;
  const filteredLeads = leads.filter((l) => {
    const matchesStatus = leadStatusFilter === 'all' || l.status === leadStatusFilter;
    const matchesSearch =
      !leadSearch ||
      l.name.toLowerCase().includes(leadSearch.toLowerCase()) ||
      l.phone.toLowerCase().includes(leadSearch.toLowerCase()) ||
      (l.service && l.service.toLowerCase().includes(leadSearch.toLowerCase()));
    return matchesStatus && matchesSearch;
  });

  const filteredClients = useMemo(() => {
    const base = clients.filter((c) => {
      const matchesStatus = clientStatusFilter === 'all' || c.status === clientStatusFilter;
      const matchesSearch =
        !clientSearch ||
        c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
        c.phone.toLowerCase().includes(clientSearch.toLowerCase()) ||
        (c.eventType && c.eventType.toLowerCase().includes(clientSearch.toLowerCase())) ||
        (c.notes && c.notes.toLowerCase().includes(clientSearch.toLowerCase()));
      return matchesStatus && matchesSearch;
    });

    if (clientSort === 'eventDate') {
      return [...base].sort((a, b) => (a.eventDate || '9999').localeCompare(b.eventDate || '9999'));
    }
    if (clientSort === 'budget') {
      return [...base].sort((a, b) => {
        const fa = parseClientFinancials(a);
        const fb = parseClientFinancials(b);
        return (
          convertToReportCurrency(fb.revenue, fb.currency) -
          convertToReportCurrency(fa.revenue, fa.currency)
        );
      });
    }
    return base;
  }, [clients, clientStatusFilter, clientSearch, clientSort, convertToReportCurrency]);

  const filteredCatalogItems = useMemo(() => {
    return (catalog.items || []).filter((item) => {
      const matchesCat =
        catalogCategoryFilter === 'all' || item.categoryId === catalogCategoryFilter;
      if (!matchesCat) return false;
      if (!catalogSearch) return true;
      const q = catalogSearch.toLowerCase();
      return (
        item.title?.ru?.toLowerCase().includes(q) ||
        item.title?.ro?.toLowerCase().includes(q) ||
        item.description?.ru?.toLowerCase().includes(q) ||
        item.description?.ro?.toLowerCase().includes(q)
      );
    });
  }, [catalog.items, catalogCategoryFilter, catalogSearch]);

  const cleanPhone = (phone: string) => phone.replace(/[^\d]/g, '');

  const clientStatusStyles: Record<string, { bg: string; dot: string; text: string }> = {
    lead: { bg: 'rgba(148, 163, 184, 0.12)', dot: '#94a3b8', text: '#cbd5e1' },
    in_discussion: { bg: 'rgba(59, 130, 246, 0.12)', dot: '#3b82f6', text: '#93c5fd' },
    contract: { bg: 'rgba(245, 158, 11, 0.12)', dot: '#f59e0b', text: '#fcd34d' },
    paid: { bg: 'rgba(16, 185, 129, 0.12)', dot: '#10b981', text: '#6ee7b7' },
    completed: { bg: 'rgba(99, 102, 241, 0.12)', dot: '#6366f1', text: '#a5b4fc' },
    archived: { bg: 'rgba(100, 116, 139, 0.12)', dot: '#64748b', text: '#94a3b8' },
  };

  return (
    <div className={styles.workspace}>
      {/* LEFT SIDEBAR (Desktop) */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarBrand}>
          <span className={styles.brandLogo}>
            LUXE<span className={styles.brandGold}>.</span>
          </span>
          <span className={styles.brandBadge}>{t.top.adminBadge}</span>
        </div>

        <nav className={styles.sidebarNav}>
          <div className={styles.navGroup}>
            <span className={styles.navGroupLabel}>{t.groups.overview}</span>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`${styles.sidebarBtn} ${activeTab === 'dashboard' ? styles.sidebarBtnActive : ''}`}
            >
              <LayoutDashboard size={17} />
              <span>{t.tabs.dashboard}</span>
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`${styles.sidebarBtn} ${activeTab === 'analytics' ? styles.sidebarBtnActive : ''}`}
            >
              <TrendingUp size={17} />
              <span>{t.tabs.analytics}</span>
            </button>
          </div>

          <div className={styles.navGroup}>
            <span className={styles.navGroupLabel}>{t.groups.crm}</span>
            <button
              onClick={() => setActiveTab('leads')}
              className={`${styles.sidebarBtn} ${activeTab === 'leads' ? styles.sidebarBtnActive : ''}`}
            >
              <Users size={17} />
              <span>{t.tabs.leads}</span>
              {newLeadsCount > 0 ? (
                <span className={styles.badgePill}>{newLeadsCount}</span>
              ) : (
                <span className={styles.badgePillMuted}>{leads.length}</span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('clients')}
              className={`${styles.sidebarBtn} ${activeTab === 'clients' ? styles.sidebarBtnActive : ''}`}
            >
              <BookOpen size={17} />
              <span>{t.tabs.clients}</span>
              <span className={styles.badgePillMuted}>{clients.length}</span>
            </button>
          </div>

          <div className={styles.navGroup}>
            <span className={styles.navGroupLabel}>{t.groups.content}</span>
            <button
              onClick={() => setActiveTab('catalog')}
              className={`${styles.sidebarBtn} ${activeTab === 'catalog' ? styles.sidebarBtnActive : ''}`}
            >
              <Tag size={17} />
              <span>{t.tabs.catalog}</span>
              <span className={styles.badgePillMuted}>{catalog.items?.length || 0}</span>
            </button>
            <button
              onClick={() => setActiveTab('bundles')}
              className={`${styles.sidebarBtn} ${activeTab === 'bundles' ? styles.sidebarBtnActive : ''}`}
            >
              <Gift size={17} />
              <span>{t.tabs.bundles}</span>
              <span className={styles.badgePillMuted}>{bundles.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('portfolio')}
              className={`${styles.sidebarBtn} ${activeTab === 'portfolio' ? styles.sidebarBtnActive : ''}`}
            >
              <ImageIcon size={17} />
              <span>{t.tabs.portfolio}</span>
              <span className={styles.badgePillMuted}>{portfolio.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('reviews')}
              className={`${styles.sidebarBtn} ${activeTab === 'reviews' ? styles.sidebarBtnActive : ''}`}
            >
              <MessageSquare size={17} />
              <span>{t.tabs.reviews}</span>
              <span className={styles.badgePillMuted}>{reviews.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('b2b')}
              className={`${styles.sidebarBtn} ${activeTab === 'b2b' ? styles.sidebarBtnActive : ''}`}
            >
              <Building2 size={17} />
              <span>{t.tabs.b2b}</span>
              <span className={styles.badgePillMuted}>{b2bItems.length}</span>
            </button>
          </div>
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.sidebarUtilityRow}>
            <button
              onClick={handleSyncSupabase}
              disabled={isSyncing}
              className={styles.actionBtn}
            >
              <Database size={15} className={isSyncing ? styles.spinIcon : ''} />
              <span>{isSyncing ? t.top.syncing : t.top.sync}</span>
            </button>
            <Link href={`/${lang}`} target="_blank" className={styles.actionBtn}>
              <ExternalLink size={15} />
              <span>{t.top.site}</span>
            </Link>
          </div>

          <button onClick={handleLogout} className={styles.logoutBtn}>
            <LogOut size={15} />
            <span>{t.top.logout}</span>
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE COLUMN */}
      <div className={styles.mainArea}>
        {/* Sticky Top Header */}
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <span className={styles.mobileBrandOnly}>
              LUXE<span className={styles.brandGold}>.</span>
            </span>
            <span className={styles.topbarSectionTitle}>{t.tabs[activeTab]}</span>
          </div>

          <div className={styles.topActions}>
            <div className={styles.langSwitchWrap}>
              {(['ru', 'ro'] as AdminLang[]).map((l) => (
                <button
                  key={l}
                  onClick={() => onLangChange(l)}
                  className={`${styles.langBtn} ${lang === l ? styles.activeLangBtn : ''}`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                syncPushStatus();
                setPushModalOpen(true);
              }}
              className={`${styles.actionBtn} ${pushEnabled ? styles.pushBtnActive : ''}`}
              title={t.push.btnLabel}
            >
              {pushEnabled ? <BellRing size={14} /> : <Bell size={14} />}
              <span>{t.push.btnLabel}</span>
            </button>

            <button onClick={fetchData} className={styles.actionBtn} title={t.top.refresh}>
              <RefreshCw size={14} className={isLoading ? styles.spinIcon : ''} />
              <span>{t.top.refresh}</span>
            </button>

            <Link href={`/${lang}`} target="_blank" className={styles.actionBtn} title={t.top.site}>
              <ExternalLink size={14} />
              <span>{t.top.site}</span>
            </Link>

            <button onClick={handleLogout} className={styles.logoutBtn} title={t.top.logout}>
              <LogOut size={14} />
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className={styles.mainContent}>
          {/* TAB 0: EXECUTIVE PROFIT & BUSINESS DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>{t.dashboard.title}</h2>
                  <p className={styles.pageSubtitle}>{t.dashboard.subtitle}</p>
                </div>

                <div className={styles.dashboardControls}>
                  <div className={styles.rateBox}>
                    <span>{t.dashboard.exchangeRateLabel}</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={eurToMdlRate}
                      onChange={(e) => handleRateChange(e.target.value)}
                      className={styles.rateInput}
                    />
                    <span>{t.dashboard.mdlUnit}</span>
                    <button
                      type="button"
                      disabled={isFetchingBnm}
                      onClick={() => fetchOfficialBnmRate(true, true)}
                      className={styles.bnmSyncMiniBtn}
                      title={bnmDate ? `BNM (${bnmDate})` : 'BNM'}
                    >
                      <RefreshCw size={12} className={isFetchingBnm ? styles.spinIcon : ''} />
                      <span>{t.push.bnmAutoBtn}</span>
                    </button>
                  </div>

                  <div className={styles.currencyToggle}>
                    <button
                      type="button"
                      onClick={() => handleReportCurrencyChange('EUR')}
                      className={`${styles.currencyBtn} ${reportCurrency === 'EUR' ? styles.activeCurrencyBtn : ''}`}
                    >
                      EUR (€)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReportCurrencyChange('MDL')}
                      className={`${styles.currencyBtn} ${reportCurrency === 'MDL' ? styles.activeCurrencyBtn : ''}`}
                    >
                      MDL ({t.dashboard.mdlUnit})
                    </button>
                  </div>
                </div>
              </div>

              {/* Primary Financial KPI Cards */}
              <div className={styles.metricsGrid}>
                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(212, 175, 55, 0.14)' }}>
                    <Wallet size={21} color="#e5c365" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ color: '#e5c365' }}>
                      {formatMoney(dashboardStats.revenueTotal, reportCurrency, lang)}
                    </div>
                    <div className={styles.metricLabel}>{t.dashboard.revenue}</div>
                    <div className={styles.metricSub}>
                      {dashboardStats.paidDealsCount} {t.dashboard.dealsCount} ·{' '}
                      {formatMoney(dashboardStats.revEur, 'EUR', lang)} +{' '}
                      {formatMoney(dashboardStats.revMdl, 'MDL', lang)}
                    </div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(16, 185, 129, 0.14)' }}>
                    <PiggyBank size={21} color="#10b981" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ color: '#34d399' }}>
                      {formatMoney(dashboardStats.netProfit, reportCurrency, lang)}
                    </div>
                    <div className={styles.metricLabel}>{t.dashboard.netProfit}</div>
                    <div className={styles.metricSub}>
                      {t.dashboard.marginLabel}: {dashboardStats.profitMargin}%
                    </div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(239, 68, 68, 0.12)' }}>
                    <Receipt size={21} color="#f87171" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>
                      {formatMoney(dashboardStats.expensesTotal, reportCurrency, lang)}
                    </div>
                    <div className={styles.metricLabel}>{t.dashboard.expenses}</div>
                    <div className={styles.metricSub}>
                      {dashboardStats.paidDealsCount > 0 && dashboardStats.expensesTotal === 0 ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('catalog')}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            color: '#f59e0b',
                            fontSize: 'inherit',
                            textDecoration: 'underline',
                            cursor: 'pointer',
                          }}
                        >
                          {lang === 'ro'
                            ? 'Setați costul în Catalog →'
                            : 'Укажите себестоимость в Прайс-листе →'}
                        </button>
                      ) : (
                        t.dashboard.paidCompletedHint
                      )}
                    </div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.14)' }}>
                    <DollarSign size={21} color="#60a5fa" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ color: '#93c5fd' }}>
                      {formatMoney(dashboardStats.pipelineTotal, reportCurrency, lang)}
                    </div>
                    <div className={styles.metricLabel}>{t.dashboard.pipeline}</div>
                    <div className={styles.metricSub}>{t.dashboard.inWorkHint}</div>
                  </div>
                </div>
              </div>

              {/* Secondary Business KPIs */}
              <div className={styles.metricsGrid}>
                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(168, 85, 247, 0.12)' }}>
                    <ArrowUpRight size={20} color="#c084fc" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ fontSize: '1.35rem' }}>
                      {formatMoney(dashboardStats.avgDeal, reportCurrency, lang)}
                    </div>
                    <div className={styles.metricLabel}>{t.dashboard.avgDeal}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(16, 185, 129, 0.12)' }}>
                    <Percent size={20} color="#34d399" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ fontSize: '1.35rem' }}>
                      {dashboardStats.conversionRate}%
                    </div>
                    <div className={styles.metricLabel}>{t.dashboard.conversion}</div>
                    <div className={styles.metricSub}>
                      {leads.length} {t.dashboard.fromLeadsHint}
                    </div>
                  </div>
                </div>

                <div
                  className={styles.metricCard}
                  onClick={() => setActiveTab('leads')}
                  role="button"
                  tabIndex={0}
                >
                  <div className={styles.metricIcon} style={{ background: 'rgba(245, 158, 11, 0.12)' }}>
                    <AlertCircle size={20} color="#f59e0b" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ fontSize: '1.35rem', color: '#f59e0b' }}>
                      {newLeadsCount}
                    </div>
                    <div className={styles.metricLabel}>{t.dashboard.newLeads}</div>
                  </div>
                </div>

                <div
                  className={styles.metricCard}
                  onClick={() => setActiveTab('analytics')}
                  role="button"
                  tabIndex={0}
                >
                  <div className={styles.metricIcon} style={{ background: 'rgba(255, 255, 255, 0.06)' }}>
                    <Eye size={20} color="#ffffff" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ fontSize: '1.35rem' }}>
                      {analytics?.summary?.totalViews || 0}
                    </div>
                    <div className={styles.metricLabel}>{t.dashboard.totalViews}</div>
                    <div className={styles.metricSub}>
                      {t.dashboard.viewsToday}:{' '}
                      {analytics?.daily?.[new Date().toISOString().split('T')[0]]?.views || 0}
                    </div>
                  </div>
                </div>
              </div>

              {dashboardStats.paidDealsCount === 0 && (
                <div
                  style={{
                    background: 'rgba(212, 175, 55, 0.07)',
                    border: '1px solid rgba(212, 175, 55, 0.24)',
                    borderRadius: '14px',
                    padding: '0.95rem 1.2rem',
                    marginBottom: '1.4rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.8rem',
                  }}
                >
                  <span style={{ color: '#fde68a', fontSize: '0.85rem' }}>
                    {t.dashboard.noFinancialData}
                  </span>
                  <button onClick={() => setActiveTab('clients')} className={styles.goldOutlineBtn}>
                    <BookOpen size={14} />
                    <span>{t.dashboard.goToClients}</span>
                  </button>
                </div>
              )}

              {/* Monthly Revenue & Profit Chart */}
              <div className={styles.chartContainer}>
                <div className={styles.chartTop} style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
                  <div>
                    <h3 className={styles.chartTitle}>{t.dashboard.monthlyChartTitle}</h3>
                    <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                      {t.dashboard.monthlyChartSubtitle} ({reportCurrency})
                    </span>
                  </div>
                  <div className={styles.chartLegend}>
                    <span>
                      <span className={styles.legendDot} style={{ background: '#3b82f6' }} />
                      {t.dashboard.revenueLegend}
                    </span>
                    <span>
                      <span className={styles.legendDot} style={{ background: '#10b981' }} />
                      {t.dashboard.profitLegend}
                    </span>
                  </div>
                </div>

                <div className={styles.dualBarChart}>
                  {(() => {
                    const maxVal = Math.max(
                      1,
                      ...dashboardStats.months.map((m) => Math.max(m.revenue, m.profit))
                    );
                    return dashboardStats.months.map((m) => {
                      const revPct = m.revenue > 0 ? Math.max(8, (m.revenue / maxVal) * 100) : 3;
                      const profPct = m.profit > 0 ? Math.max(8, (m.profit / maxVal) * 100) : 3;
                      return (
                        <div
                          key={m.key}
                          className={styles.dualBarGroup}
                          title={`${m.label}: ${t.dashboard.revenueLegend} ${formatMoney(m.revenue, reportCurrency, lang)} | ${t.dashboard.profitLegend} ${formatMoney(m.profit, reportCurrency, lang)}`}
                        >
                          <div className={styles.dualBarPair}>
                            <div className={styles.dualBarTrack}>
                              <div className={styles.barRevenue} style={{ height: `${revPct}%` }} />
                            </div>
                            <div className={styles.dualBarTrack}>
                              <div className={styles.barProfit} style={{ height: `${profPct}%` }} />
                            </div>
                          </div>
                          <span className={styles.barLabel}>{m.label}</span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Breakdown Row: Funnel + Catalog Currency Summary */}
              <div className={styles.dashboardTwoCol}>
                <div className={styles.breakdownCard}>
                  <h4 className={styles.breakdownTitle}>
                    <Users size={16} color="#3b82f6" />
                    <span>{t.dashboard.funnelTitle}</span>
                  </h4>
                  {(['lead', 'in_discussion', 'contract', 'paid', 'completed'] as const).map((st) => {
                    const row = dashboardStats.statusTotals[st];
                    const totalClients = Math.max(1, clients.length);
                    const pct = Math.round((row.count / totalClients) * 100);
                    const color = clientStatusStyles[st]?.dot || '#3b82f6';
                    return (
                      <div key={st} className={styles.breakdownRow}>
                        <div className={styles.breakdownHeader}>
                          <span>{t.clients.statuses[st]}</span>
                          <span style={{ fontWeight: 600 }}>
                            {row.count} ({formatMoney(row.amount, reportCurrency, lang)})
                          </span>
                        </div>
                        <div className={styles.progressTrack}>
                          <div
                            className={styles.progressFill}
                            style={{ width: `${pct}%`, background: color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className={styles.breakdownCard}>
                  <h4 className={styles.breakdownTitle}>
                    <Tag size={16} color="#e5c365" />
                    <span>{t.dashboard.catalogSummaryTitle}</span>
                  </h4>
                  {[
                    {
                      label: t.dashboard.itemsInEur,
                      count: dashboardStats.itemsEur,
                      color: '#e5c365',
                    },
                    {
                      label: t.dashboard.itemsInMdl,
                      count: dashboardStats.itemsMdl,
                      color: '#10b981',
                    },
                    {
                      label: t.dashboard.itemsWithFrom,
                      count: dashboardStats.itemsWithFrom,
                      color: '#3b82f6',
                    },
                  ].map((row) => {
                    const total = Math.max(1, dashboardStats.activeItemsCount);
                    const pct = Math.round((row.count / total) * 100);
                    return (
                      <div key={row.label} className={styles.breakdownRow}>
                        <div className={styles.breakdownHeader}>
                          <span>{row.label}</span>
                          <span style={{ fontWeight: 600 }}>
                            {row.count} / {dashboardStats.activeItemsCount} ({pct}%)
                          </span>
                        </div>
                        <div className={styles.progressTrack}>
                          <div
                            className={styles.progressFill}
                            style={{ width: `${pct}%`, background: row.color }}
                          />
                        </div>
                      </div>
                    );
                  })}

                  <div
                    style={{
                      marginTop: '1.1rem',
                      paddingTop: '0.9rem',
                      borderTop: '1px solid rgba(255,255,255,0.06)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '0.82rem',
                      color: '#94a3b8',
                    }}
                  >
                    <span>{t.dashboard.byCurrencySplit}</span>
                    <span style={{ color: '#e5c365', fontWeight: 600 }}>
                      {formatMoney(dashboardStats.profitEur, 'EUR', lang)} ·{' '}
                      {formatMoney(dashboardStats.profitMdl, 'MDL', lang)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Upcoming Events + Recent Leads */}
              <div className={styles.dashboardTwoCol}>
                <div className={styles.breakdownCard}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.95rem',
                    }}
                  >
                    <h4 className={styles.breakdownTitle} style={{ marginBottom: 0 }}>
                      <Calendar size={16} color="#f59e0b" />
                      <span>{t.dashboard.upcomingEventsTitle}</span>
                    </h4>
                    <button
                      onClick={() => setActiveTab('clients')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#e5c365',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      {t.dashboard.viewAll}
                    </button>
                  </div>

                  {dashboardStats.upcomingEvents.length === 0 ? (
                    <p style={{ color: '#64748b', fontSize: '0.84rem' }}>
                      {t.dashboard.noUpcomingEvents}
                    </p>
                  ) : (
                    <div className={styles.miniList}>
                      {dashboardStats.upcomingEvents.map((ev) => {
                        const fin = parseClientFinancials(ev);
                        return (
                          <div key={ev.id} className={styles.miniListItem}>
                            <div>
                              <div style={{ color: '#ffffff', fontWeight: 600, fontSize: '0.88rem' }}>
                                {ev.name}
                              </div>
                              <div style={{ color: '#8e9bb0', fontSize: '0.76rem' }}>
                                {ev.eventType || t.clients.notSpecified} · {ev.eventDate}
                              </div>
                            </div>
                            <div style={{ color: '#e5c365', fontWeight: 700, fontSize: '0.86rem' }}>
                              {fin.revenue > 0 ? formatMoney(fin.revenue, fin.currency, lang) : '—'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className={styles.breakdownCard}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '0.95rem',
                    }}
                  >
                    <h4 className={styles.breakdownTitle} style={{ marginBottom: 0 }}>
                      <MessageSquare size={16} color="#10b981" />
                      <span>{t.dashboard.recentLeadsTitle}</span>
                    </h4>
                    <button
                      onClick={() => setActiveTab('leads')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#e5c365',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      {t.dashboard.viewAll}
                    </button>
                  </div>

                  {leads.length === 0 ? (
                    <p style={{ color: '#64748b', fontSize: '0.84rem' }}>{t.dashboard.noRecentLeads}</p>
                  ) : (
                    <div className={styles.miniList}>
                      {leads.slice(0, 5).map((lead) => (
                        <div key={lead.id} className={styles.miniListItem}>
                          <div>
                            <div style={{ color: '#ffffff', fontWeight: 600, fontSize: '0.88rem' }}>
                              {lead.name}
                            </div>
                            <div style={{ color: '#8e9bb0', fontSize: '0.76rem' }}>
                              {lead.service || t.leads.generalInquiry}
                            </div>
                          </div>
                          <span
                            className={styles.statusBadge}
                            style={{
                              background:
                                lead.status === 'new'
                                  ? 'rgba(245, 158, 11, 0.14)'
                                  : lead.status === 'completed'
                                    ? 'rgba(16, 185, 129, 0.14)'
                                    : 'rgba(59, 130, 246, 0.14)',
                              color:
                                lead.status === 'new'
                                  ? '#f59e0b'
                                  : lead.status === 'completed'
                                    ? '#6ee7b7'
                                    : '#93c5fd',
                            }}
                          >
                            {t.leads.statuses[lead.status]}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: LEADS / APPLICATIONS */}
          {activeTab === 'leads' && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>{t.leads.title}</h2>
                  <p className={styles.pageSubtitle}>{t.leads.subtitle}</p>
                </div>
                <div className={styles.headerActions}>
                  <button onClick={createTestLead} className={styles.actionBtn}>
                    <Plus size={15} />
                    <span>{t.leads.createTest}</span>
                  </button>
                </div>
              </div>

              <div className={styles.metricsGrid}>
                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(255, 255, 255, 0.06)' }}>
                    <Users size={21} color="#ffffff" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>{leads.length}</div>
                    <div className={styles.metricLabel}>{t.leads.total}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(245, 158, 11, 0.12)' }}>
                    <AlertCircle size={21} color="#f59e0b" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ color: '#f59e0b' }}>
                      {newLeadsCount}
                    </div>
                    <div className={styles.metricLabel}>{t.leads.new}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.12)' }}>
                    <Clock size={21} color="#3b82f6" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>
                      {leads.filter((l) => l.status === 'in_progress').length}
                    </div>
                    <div className={styles.metricLabel}>{t.leads.inProgress}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(16, 185, 129, 0.12)' }}>
                    <CheckCircle2 size={21} color="#10b981" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>
                      {leads.filter((l) => l.status === 'completed').length}
                    </div>
                    <div className={styles.metricLabel}>{t.leads.completed}</div>
                  </div>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className={styles.leadsControls}>
                <div className={styles.searchBox}>
                  <Search size={15} className={styles.searchIcon} />
                  <input
                    type="text"
                    placeholder={t.leads.searchPlaceholder}
                    className={styles.searchInput}
                    value={leadSearch}
                    onChange={(e) => setLeadSearch(e.target.value)}
                  />
                </div>

                <div className={styles.filterPills}>
                  {(
                    [
                      ['all', t.leads.allFilter, leads.length],
                      ['new', t.leads.newFilter, newLeadsCount],
                      [
                        'in_progress',
                        t.leads.inProgressFilter,
                        leads.filter((l) => l.status === 'in_progress').length,
                      ],
                      [
                        'completed',
                        t.leads.completedFilter,
                        leads.filter((l) => l.status === 'completed').length,
                      ],
                      [
                        'cancelled',
                        t.leads.cancelledFilter,
                        leads.filter((l) => l.status === 'cancelled').length,
                      ],
                    ] as const
                  ).map(([val, label, count]) => (
                    <button
                      key={val}
                      onClick={() => setLeadStatusFilter(val)}
                      className={`${styles.filterPill} ${leadStatusFilter === val ? styles.activeFilterPill : ''}`}
                    >
                      {label} ({count})
                    </button>
                  ))}
                </div>
              </div>

              {/* Bulk Select & Actions Bar for Leads */}
              {filteredLeads.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => {
                      if (selectedLeadIds.length === filteredLeads.length) {
                        setSelectedLeadIds([]);
                      } else {
                        setSelectedLeadIds(filteredLeads.map((l) => l.id));
                      }
                    }}
                  >
                    <Check size={14} />
                    <span>
                      {selectedLeadIds.length === filteredLeads.length
                        ? lang === 'ro'
                          ? 'Deselectează tot'
                          : 'Снять выбор'
                        : lang === 'ro'
                          ? 'Selectează toate'
                          : 'Выбрать все'}
                    </span>
                  </button>
                </div>
              )}

              {selectedLeadIds.length > 0 && (
                <div className={styles.bulkActionBar}>
                  <span className={styles.bulkCountBadge}>
                    <CheckCircle2 size={16} />
                    <span>
                      {lang === 'ro' ? 'Selectate:' : 'Выбрано:'} {selectedLeadIds.length}
                    </span>
                  </span>
                  <div className={styles.bulkControls}>
                    <select
                      className={styles.statusSelect}
                      defaultValue=""
                      disabled={bulkBusy}
                      onChange={(e) => {
                        if (e.target.value) {
                          handleBulkLeadsStatus(e.target.value as LeadStatus);
                          e.target.value = '';
                        }
                      }}
                    >
                      <option value="">
                        {lang === 'ro' ? 'Schimbă statut...' : 'Сменить статус...'}
                      </option>
                      <option value="new">{t.leads.statuses.new}</option>
                      <option value="in_progress">{t.leads.statuses.in_progress}</option>
                      <option value="completed">{t.leads.statuses.completed}</option>
                      <option value="cancelled">{t.leads.statuses.cancelled}</option>
                    </select>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleBulkLeadsDelete}
                      className={styles.logoutBtn}
                    >
                      <Trash2 size={14} />
                      <span>
                        {t.leads.deleteBtn} ({selectedLeadIds.length})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedLeadIds([])}
                      className={styles.actionBtn}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* Leads List */}
              {filteredLeads.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <Users size={42} style={{ margin: '0 auto 0.9rem', opacity: 0.3 }} />
                  <h3 style={{ color: '#cbd5e1', fontSize: '1.05rem' }}>{t.leads.emptyTitle}</h3>
                  <p style={{ marginTop: '0.35rem', fontSize: '0.85rem' }}>
                    {leads.length === 0 ? t.leads.emptyDesc : t.leads.emptyFilterDesc}
                  </p>
                </div>
              ) : (
                <div className={styles.leadsList}>
                  {filteredLeads.map((lead) => {
                    const dateStr = new Date(lead.createdAt).toLocaleString(dateLocale, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    const statusColors: Record<
                      LeadStatus,
                      { bg: string; dot: string; text: string }
                    > = {
                      new: { bg: 'rgba(245, 158, 11, 0.13)', dot: '#f59e0b', text: '#f59e0b' },
                      in_progress: {
                        bg: 'rgba(59, 130, 246, 0.13)',
                        dot: '#3b82f6',
                        text: '#93c5fd',
                      },
                      completed: {
                        bg: 'rgba(16, 185, 129, 0.13)',
                        dot: '#10b981',
                        text: '#6ee7b7',
                      },
                      cancelled: {
                        bg: 'rgba(100, 116, 139, 0.13)',
                        dot: '#64748b',
                        text: '#94a3b8',
                      },
                    };
                    const currStatus = statusColors[lead.status] || statusColors.new;
                    const draftVal =
                      leadNotesDraft[lead.id] !== undefined
                        ? leadNotesDraft[lead.id]
                        : lead.notes || '';

                    const isLeadSelected = selectedLeadIds.includes(lead.id);

                    return (
                      <div
                        key={lead.id}
                        className={`${styles.leadCard} ${isLeadSelected ? styles.selectedCard : ''}`}
                      >
                        <div className={styles.leadCardTop}>
                          <div className={styles.clientName}>
                            <button
                              type="button"
                              onClick={() => toggleIdInList(setSelectedLeadIds, lead.id)}
                              className={`${styles.selectCheckBtn} ${isLeadSelected ? styles.selectCheckBtnChecked : ''}`}
                              aria-label="Select lead"
                            >
                              <Check size={14} />
                            </button>
                            <span>{lead.name}</span>
                            <span
                              className={styles.statusBadge}
                              style={{ background: currStatus.bg, color: currStatus.text }}
                            >
                              <span
                                className={styles.statusDot}
                                style={{ background: currStatus.dot }}
                              />
                              {t.leads.statuses[lead.status]}
                            </span>
                          </div>
                          <span className={styles.leadTime}>{dateStr}</span>
                        </div>

                        <div className={styles.leadInfoGrid}>
                          <div className={styles.infoCol}>
                            <span className={styles.infoLabel}>{t.leads.phone}</span>
                            <div className={styles.infoValue}>
                              <span>{lead.phone}</span>
                              <button
                                onClick={() => copyToClipboard(lead.phone, `phone_${lead.id}`)}
                                className={styles.copyBtn}
                                title={t.leads.copy}
                              >
                                {copiedId === `phone_${lead.id}` ? (
                                  <Check size={14} color="#10b981" />
                                ) : (
                                  <Copy size={14} />
                                )}
                              </button>
                            </div>
                          </div>

                          {lead.email && (
                            <div className={styles.infoCol}>
                              <span className={styles.infoLabel}>{t.leads.email}</span>
                              <div className={styles.infoValue}>
                                <span>{lead.email}</span>
                                <button
                                  onClick={() => copyToClipboard(lead.email!, `email_${lead.id}`)}
                                  className={styles.copyBtn}
                                  title={t.leads.copy}
                                >
                                  {copiedId === `email_${lead.id}` ? (
                                    <Check size={14} color="#10b981" />
                                  ) : (
                                    <Copy size={14} />
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          <div className={styles.infoCol}>
                            <span className={styles.infoLabel}>{t.leads.service}</span>
                            <span
                              className={styles.infoValue}
                              style={{ color: '#e5c365', fontWeight: 600 }}
                            >
                              {lead.service || t.leads.generalInquiry}
                            </span>
                          </div>
                        </div>

                        {lead.message && (
                          <div className={styles.leadMessage}>
                            <strong>{t.leads.message}</strong> {lead.message}
                          </div>
                        )}

                        {/* Inline Manager Quick Note */}
                        <input
                          type="text"
                          className={styles.inlineNoteInput}
                          placeholder={t.leads.notesPlaceholder}
                          value={draftVal}
                          onChange={(e) =>
                            setLeadNotesDraft((prev) => ({ ...prev, [lead.id]: e.target.value }))
                          }
                          onBlur={(e) => handleSaveLeadNote(lead, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.currentTarget as HTMLInputElement).blur();
                            }
                          }}
                        />

                        <div className={styles.leadBottomBar}>
                          <div className={styles.leadQuickButtons}>
                            <a
                              href={`tel:${lead.phone}`}
                              className={`${styles.contactBtn} ${styles.callBtn}`}
                            >
                              <Phone size={13} />
                              <span>{t.leads.call}</span>
                            </a>
                            <a
                              href={`https://wa.me/${cleanPhone(lead.phone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`${styles.contactBtn} ${styles.waBtn}`}
                            >
                              <MessageSquare size={13} />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={`viber://chat?number=${cleanPhone(lead.phone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`${styles.contactBtn} ${styles.viberBtn}`}
                            >
                              <Phone size={13} />
                              <span>Viber</span>
                            </a>
                            <a
                              href={`https://t.me/+${cleanPhone(lead.phone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`${styles.contactBtn} ${styles.tgBtn}`}
                            >
                              <Send size={13} />
                              <span>Telegram</span>
                            </a>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => handleConvertLeadToClient(lead)}
                              className={styles.goldOutlineBtn}
                              title={t.leads.convertTooltip}
                            >
                              <UserPlus size={14} />
                              <span>{t.leads.convertToClient}</span>
                            </button>

                            <select
                              value={lead.status}
                              onChange={(e) =>
                                handleStatusChange(lead.id, e.target.value as LeadStatus)
                              }
                              className={styles.statusSelect}
                            >
                              <option value="new">{t.leads.statuses.new}</option>
                              <option value="in_progress">{t.leads.statuses.in_progress}</option>
                              <option value="completed">{t.leads.statuses.completed}</option>
                              <option value="cancelled">{t.leads.statuses.cancelled}</option>
                            </select>

                            <button
                              onClick={() => handleDeleteLead(lead.id)}
                              className={styles.deleteIconBtn}
                              title={t.leads.deleteBtn}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CLIENTS (CRM & FINANCIALS) */}
          {activeTab === 'clients' && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>{t.clients.title}</h2>
                  <p className={styles.pageSubtitle}>{t.clients.subtitle}</p>
                </div>

                <div className={styles.headerActions}>
                  {clients.length > 0 && (
                    <button onClick={handleExportClientsCsv} className={styles.actionBtn}>
                      <Download size={14} />
                      <span>{t.clients.exportCsv}</span>
                    </button>
                  )}
                  <button onClick={openAddClientModal} className={styles.primaryBtn}>
                    <Plus size={16} />
                    <span>{t.clients.addBtn}</span>
                  </button>
                </div>
              </div>

              <div className={styles.metricsGrid}>
                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.12)' }}>
                    <Users size={21} color="#3b82f6" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>{clients.length}</div>
                    <div className={styles.metricLabel}>{t.clients.total}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(245, 158, 11, 0.12)' }}>
                    <Calendar size={21} color="#f59e0b" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>
                      {clients.filter((c) => c.status === 'contract' || c.status === 'in_discussion').length}
                    </div>
                    <div className={styles.metricLabel}>{t.clients.inWork}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(16, 185, 129, 0.12)' }}>
                    <CheckCircle2 size={21} color="#10b981" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>
                      {clients.filter((c) => c.status === 'paid' || c.status === 'completed').length}
                    </div>
                    <div className={styles.metricLabel}>{t.clients.paidCompleted}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(212, 175, 55, 0.14)' }}>
                    <Wallet size={21} color="#e5c365" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ color: '#e5c365', fontSize: '1.4rem' }}>
                      {formatMoney(dashboardStats.revenueTotal, reportCurrency, lang)}
                    </div>
                    <div className={styles.metricLabel}>{t.clients.totalRevenue}</div>
                  </div>
                </div>
              </div>

              {/* Search, Sort & Status Filters */}
              <div className={styles.leadsControls}>
                <div style={{ display: 'flex', gap: '0.6rem', flex: 1, flexWrap: 'wrap' }}>
                  <div className={styles.searchBox}>
                    <Search size={15} className={styles.searchIcon} />
                    <input
                      type="text"
                      placeholder={t.clients.searchPlaceholder}
                      className={styles.searchInput}
                      value={clientSearch}
                      onChange={(e) => setClientSearch(e.target.value)}
                    />
                  </div>

                  <select
                    value={clientSort}
                    onChange={(e) => setClientSort(e.target.value as ClientSort)}
                    className={styles.statusSelect}
                  >
                    <option value="newest">{t.clients.sortNewest}</option>
                    <option value="eventDate">{t.clients.sortEventDate}</option>
                    <option value="budget">{t.clients.sortBudget}</option>
                  </select>
                </div>

                <div className={styles.filterPills}>
                  <button
                    onClick={() => setClientStatusFilter('all')}
                    className={`${styles.filterPill} ${clientStatusFilter === 'all' ? styles.activeFilterPill : ''}`}
                  >
                    {t.clients.allFilter} ({clients.length})
                  </button>
                  {(['lead', 'in_discussion', 'contract', 'paid', 'completed'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() => setClientStatusFilter(st)}
                      className={`${styles.filterPill} ${clientStatusFilter === st ? styles.activeFilterPill : ''}`}
                    >
                      {t.clients.statuses[st]} ({clients.filter((c) => c.status === st).length})
                    </button>
                  ))}
                </div>
              </div>

              {/* Clients List */}
              {filteredClients.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <BookOpen size={42} style={{ margin: '0 auto 0.9rem', opacity: 0.3 }} />
                  <h3 style={{ color: '#cbd5e1', fontSize: '1.05rem' }}>{t.clients.emptyTitle}</h3>
                  <p style={{ marginTop: '0.35rem', fontSize: '0.85rem' }}>
                    {clients.length === 0 ? t.clients.emptyDesc : t.clients.emptyFilterDesc}
                  </p>
                  {clients.length === 0 && (
                    <button
                      onClick={openAddClientModal}
                      className={styles.primaryBtn}
                      style={{ margin: '1.25rem auto 0' }}
                    >
                      <Plus size={16} />
                      <span>{t.clients.addFirstBtn}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className={styles.leadsList}>
                  {filteredClients.map((client) => {
                    const stStyle = clientStatusStyles[client.status] || clientStatusStyles.lead;
                    const statusLabel =
                      t.clients.statuses[client.status as keyof typeof t.clients.statuses] ||
                      t.clients.statuses.lead;
                    const fin = parseClientFinancials(client);

                    return (
                      <div key={client.id} className={styles.leadCard}>
                        <div className={styles.leadCardTop}>
                          <div className={styles.clientName}>
                            <span>{client.name}</span>
                            <span
                              className={styles.statusBadge}
                              style={{ background: stStyle.bg, color: stStyle.text }}
                            >
                              <span
                                className={styles.statusDot}
                                style={{ background: stStyle.dot }}
                              />
                              {statusLabel}
                            </span>
                          </div>
                          <span className={styles.leadTime}>
                            {client.eventDate
                              ? `${t.clients.eventDatePrefix} ${client.eventDate}`
                              : t.clients.noEventDate}
                          </span>
                        </div>

                        <div className={styles.leadInfoGrid}>
                          <div className={styles.infoCol}>
                            <span className={styles.infoLabel}>{t.clients.phone}</span>
                            <div className={styles.infoValue}>
                              <span>{client.phone}</span>
                              <button
                                onClick={() =>
                                  copyToClipboard(client.phone, `client_phone_${client.id}`)
                                }
                                className={styles.copyBtn}
                                title={t.leads.copy}
                              >
                                {copiedId === `client_phone_${client.id}` ? (
                                  <Check size={14} color="#10b981" />
                                ) : (
                                  <Copy size={14} />
                                )}
                              </button>
                            </div>
                          </div>

                          <div className={styles.infoCol}>
                            <span className={styles.infoLabel}>{t.clients.eventType}</span>
                            <span
                              className={styles.infoValue}
                              style={{ color: '#ffffff', fontWeight: 500 }}
                            >
                              {client.eventType || t.clients.notSpecified}
                            </span>
                          </div>

                          <div className={styles.infoCol}>
                            <span className={styles.infoLabel}>{t.clients.budget}</span>
                            <span
                              className={styles.infoValue}
                              style={{ color: '#e5c365', fontWeight: 700 }}
                            >
                              {fin.revenue > 0
                                ? formatMoney(fin.revenue, fin.currency, lang)
                                : client.budget || '—'}
                            </span>
                          </div>

                          {fin.revenue > 0 && (
                            <div className={styles.infoCol}>
                              <span className={styles.infoLabel}>
                                {t.clients.profit} ({t.clients.expenses}:{' '}
                                {formatMoney(fin.expenses, fin.currency, lang)})
                              </span>
                              <span
                                className={styles.infoValue}
                                style={{ color: '#34d399', fontWeight: 700 }}
                              >
                                {formatMoney(fin.profit, fin.currency, lang)}
                              </span>
                            </div>
                          )}
                        </div>

                        {client.preferences && (
                          <div
                            style={{
                              background: 'rgba(212, 175, 55, 0.07)',
                              borderLeft: '3px solid #d4af37',
                              padding: '0.75rem 1rem',
                              borderRadius: '9px',
                              fontSize: '0.86rem',
                              color: '#fef08a',
                            }}
                          >
                            <strong>{t.clients.preferencesLabel}</strong> {client.preferences}
                          </div>
                        )}

                        {client.notes && (
                          <div className={styles.leadMessage}>
                            <strong>{t.clients.notesLabel}</strong> {client.notes}
                          </div>
                        )}

                        <div className={styles.leadBottomBar}>
                          <div className={styles.leadQuickButtons}>
                            <a
                              href={`tel:${client.phone}`}
                              className={`${styles.contactBtn} ${styles.callBtn}`}
                            >
                              <Phone size={13} />
                              <span>{t.clients.call}</span>
                            </a>
                            <a
                              href={`https://wa.me/${cleanPhone(client.phone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`${styles.contactBtn} ${styles.waBtn}`}
                            >
                              <MessageSquare size={13} />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={`viber://chat?number=${cleanPhone(client.phone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`${styles.contactBtn} ${styles.viberBtn}`}
                            >
                              <Phone size={13} />
                              <span>Viber</span>
                            </a>
                            <a
                              href={`https://t.me/+${cleanPhone(client.phone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`${styles.contactBtn} ${styles.tgBtn}`}
                            >
                              <Send size={13} />
                              <span>Telegram</span>
                            </a>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <select
                              value={client.status}
                              onChange={(e) =>
                                handleQuickClientStatus(
                                  client,
                                  e.target.value as ClientDossier['status']
                                )
                              }
                              className={styles.statusSelect}
                            >
                              <option value="lead">{t.clients.statuses.lead}</option>
                              <option value="in_discussion">{t.clients.statuses.in_discussion}</option>
                              <option value="contract">{t.clients.statuses.contract}</option>
                              <option value="paid">{t.clients.statuses.paid}</option>
                              <option value="completed">{t.clients.statuses.completed}</option>
                              <option value="archived">{t.clients.statuses.archived}</option>
                            </select>

                            <button
                              onClick={() => openEditClientModal(client)}
                              className={styles.actionBtn}
                              title={t.clients.editTooltip}
                            >
                              <Edit3 size={14} />
                              <span>{t.clients.edit}</span>
                            </button>

                            <button
                              onClick={() => handleDeleteClient(client.id)}
                              className={styles.deleteIconBtn}
                              title={t.clients.deleteTooltip}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CATALOG & PRICING */}
          {activeTab === 'catalog' && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>{t.catalog.title}</h2>
                  <p className={styles.pageSubtitle}>{t.catalog.desc}</p>
                </div>

                <div className={styles.headerActions}>
                  <button onClick={() => setCategoryModalOpen(true)} className={styles.actionBtn}>
                    <Layers size={15} />
                    <span>
                      {t.catalog.categoriesBtn} ({catalog.categories?.length || 0})
                    </span>
                  </button>
                  <button onClick={openAddItemModal} className={styles.primaryBtn}>
                    <Plus size={16} />
                    <span>{t.catalog.addPositionBtn}</span>
                  </button>
                </div>
              </div>

              {/* Search + Category Filter Strip */}
              <div className={styles.leadsControls}>
                <div className={styles.searchBox}>
                  <Search size={15} className={styles.searchIcon} />
                  <input
                    type="text"
                    placeholder={t.catalog.searchPlaceholder}
                    className={styles.searchInput}
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                  />
                </div>

                <div className={styles.filterPills}>
                  <button
                    onClick={() => setCatalogCategoryFilter('all')}
                    className={`${styles.filterPill} ${catalogCategoryFilter === 'all' ? styles.activeFilterPill : ''}`}
                  >
                    {t.catalog.allCategories} ({catalog.items?.length || 0})
                  </button>
                  {catalog.categories.map((cat) => {
                    const cnt = (catalog.items || []).filter((i) => i.categoryId === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        onClick={() => setCatalogCategoryFilter(cat.id)}
                        className={`${styles.filterPill} ${catalogCategoryFilter === cat.id ? styles.activeFilterPill : ''}`}
                      >
                        {getLoc(cat.name)} ({cnt})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bulk Select & Actions Bar for Catalog */}
              {filteredCatalogItems.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
                  <button
                    type="button"
                    className={styles.actionBtn}
                    onClick={() => {
                      if (selectedCatalogIds.length === filteredCatalogItems.length) {
                        setSelectedCatalogIds([]);
                      } else {
                        setSelectedCatalogIds(filteredCatalogItems.map((i) => i.id));
                      }
                    }}
                  >
                    <Check size={14} />
                    <span>
                      {selectedCatalogIds.length === filteredCatalogItems.length
                        ? lang === 'ro'
                          ? 'Deselectează tot'
                          : 'Снять выбор'
                        : lang === 'ro'
                          ? 'Selectează toate'
                          : 'Выбрать все'}
                    </span>
                  </button>
                </div>
              )}

              {selectedCatalogIds.length > 0 && (
                <div className={styles.bulkActionBar}>
                  <span className={styles.bulkCountBadge}>
                    <CheckCircle2 size={16} />
                    <span>
                      {lang === 'ro' ? 'Selectate:' : 'Выбрано:'} {selectedCatalogIds.length}
                    </span>
                  </span>
                  <div className={styles.bulkControls}>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => setBulkEditCatalogOpen(true)}
                      className={styles.primaryBtn}
                      style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem' }}
                    >
                      <Edit3 size={14} />
                      <span>{lang === 'ro' ? 'Editează în masă' : 'Изменить выбранные'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkCatalogVisibility(true)}
                      className={styles.actionBtn}
                    >
                      <Eye size={14} />
                      <span>{lang === 'ro' ? 'Afișează' : 'Показать'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkCatalogVisibility(false)}
                      className={styles.actionBtn}
                    >
                      <EyeOff size={14} />
                      <span>{lang === 'ro' ? 'Ascunde' : 'Скрыть'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleBulkCatalogDelete}
                      className={styles.logoutBtn}
                    >
                      <Trash2 size={14} />
                      <span>
                        {t.catalog.deleteBtn} ({selectedCatalogIds.length})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedCatalogIds([])}
                      className={styles.actionBtn}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* Catalog Items Grid */}
              {filteredCatalogItems.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <Tag size={40} style={{ margin: '0 auto 0.9rem', opacity: 0.3 }} />
                  <h3 style={{ color: '#cbd5e1', fontSize: '1.05rem' }}>{t.catalog.emptyTitle}</h3>
                  <p style={{ marginTop: '0.35rem', fontSize: '0.85rem' }}>{t.catalog.emptyDesc}</p>
                </div>
              ) : (
                <div className={styles.catalogGrid}>
                  {filteredCatalogItems.map((item) => {
                    const cat = catalog.categories.find((c) => c.id === item.categoryId);
                    const titleStr = getLoc(item.title);
                    const descStr = getLoc(item.description);
                    const parsed = parsePriceFields(item.price, item.currency, item.priceFrom);
                    const isHidden = item.active === false;
                    const isSelected = selectedCatalogIds.includes(item.id);

                    return (
                      <div
                        key={item.id}
                        className={`${styles.catalogCard} ${isHidden ? styles.catalogCardHidden : ''} ${isSelected ? styles.selectedCard : ''}`}
                      >
                        <div className={styles.catalogThumb}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={
                              item.image ||
                              '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg'
                            }
                            alt={titleStr}
                            className={styles.catalogImg}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src =
                                '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg';
                            }}
                          />
                          <div
                            style={{
                              position: 'absolute',
                              top: 10,
                              left: 10,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => toggleIdInList(setSelectedCatalogIds, item.id)}
                              className={`${styles.selectCheckBtn} ${isSelected ? styles.selectCheckBtnChecked : ''}`}
                              aria-label="Select item"
                            >
                              <Check size={14} />
                            </button>
                            {item.badge && (
                              <span
                                style={{
                                  padding: '3px 8px',
                                  background: 'rgba(9,11,16,0.85)',
                                  color: '#ffffff',
                                  borderRadius: '6px',
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                }}
                              >
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              position: 'absolute',
                              top: 10,
                              right: 10,
                              display: 'flex',
                              gap: '5px',
                            }}
                          >
                            {isHidden && (
                              <span
                                style={{
                                  padding: '3px 7px',
                                  background: 'rgba(239, 68, 68, 0.9)',
                                  color: '#ffffff',
                                  borderRadius: '6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                }}
                              >
                                {t.catalog.hiddenBadge}
                              </span>
                            )}
                            <span
                              style={{
                                padding: '3px 8px',
                                background:
                                  parsed.currency === 'MDL'
                                    ? 'rgba(16, 185, 129, 0.92)'
                                    : 'rgba(212, 175, 55, 0.94)',
                                color: '#090b10',
                                borderRadius: '6px',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                              }}
                            >
                              {parsed.currency}
                            </span>
                          </div>
                        </div>

                        <div className={styles.catalogBody}>
                          <span className={styles.catalogCategory}>{getLoc(cat?.name)}</span>
                          <h4 className={styles.catalogTitle}>{titleStr}</h4>
                          <div className={styles.catalogPrice}>
                            {formatPrice(item, lang)}
                            {(() => {
                              const eq = formatSecondaryEquivalent(item, eurToMdlRate, lang);
                              return eq ? (
                                <span style={{ fontSize: '0.76rem', color: '#94a3b8', fontWeight: 500, marginLeft: '0.45rem' }}>
                                  ({eq})
                                </span>
                              ) : null;
                            })()}
                          </div>
                          {item.cost && Number(item.cost) > 0 && (
                            <div
                              style={{
                                fontSize: '0.76rem',
                                color: '#34d399',
                                fontWeight: 600,
                                marginBottom: '0.35rem',
                              }}
                            >
                              {lang === 'ro' ? 'Cost:' : 'Себест.:'} {item.cost}{' '}
                              {parsed.currency === 'MDL' ? t.dashboard.mdlUnit : '€'}
                            </div>
                          )}
                          <p className={styles.catalogDesc}>{descStr}</p>

                          <div className={styles.catalogActions}>
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button
                                onClick={() => openEditItemModal(item)}
                                className={styles.actionBtn}
                              >
                                <Edit3 size={14} />
                                <span>{t.catalog.editBtn}</span>
                              </button>
                              <button
                                onClick={() => handleToggleItemActive(item)}
                                className={styles.iconBtnSmall}
                                title={t.catalog.toggleVisibility}
                              >
                                {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                            </div>
                            <button
                              onClick={() => handleDeleteItem(item.id)}
                              className={styles.deleteIconBtn}
                              title={t.catalog.deleteBtn}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PORTFOLIO MANAGEMENT */}
          {activeTab === 'portfolio' && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>{t.portfolio.title}</h2>
                  <p className={styles.pageSubtitle}>{t.portfolio.desc}</p>
                </div>

                <button onClick={openAddPortfolioModal} className={styles.primaryBtn}>
                  <Plus size={16} />
                  <span>{t.portfolio.addBtn}</span>
                </button>
              </div>

              {portfolio.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <ImageIcon size={42} style={{ margin: '0 auto 0.9rem', opacity: 0.3 }} />
                  <h3 style={{ color: '#cbd5e1', fontSize: '1.05rem' }}>{t.portfolio.emptyTitle}</h3>
                  <p style={{ marginTop: '0.35rem', fontSize: '0.85rem' }}>
                    {t.portfolio.emptyDesc}
                  </p>
                  <button
                    onClick={openAddPortfolioModal}
                    className={styles.primaryBtn}
                    style={{ margin: '1.25rem auto 0' }}
                  >
                    <Plus size={16} />
                    <span>{t.portfolio.addBtn}</span>
                  </button>
                </div>
              ) : (
                <div className={styles.catalogGrid}>
                  {portfolio.map((item, idx) => {
                    const titleStr = getLoc(item.title);
                    const catStr = getLoc(item.category);
                    const isBase64 = item.image?.startsWith('data:');
                    const isHidden = item.active === false;

                    return (
                      <div
                        key={item.id}
                        className={`${styles.catalogCard} ${isHidden ? styles.catalogCardHidden : ''}`}
                      >
                        <div className={styles.catalogThumb}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={
                              item.image ||
                              '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg'
                            }
                            alt={titleStr}
                            className={styles.catalogImg}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src =
                                '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg';
                            }}
                          />
                          <span
                            style={{
                              position: 'absolute',
                              top: 10,
                              left: 10,
                              padding: '3px 8px',
                              background: 'rgba(9,11,16,0.82)',
                              color: '#ffffff',
                              borderRadius: '6px',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                            }}
                          >
                            #{idx + 1}
                          </span>
                          <div
                            style={{
                              position: 'absolute',
                              top: 10,
                              right: 10,
                              display: 'flex',
                              gap: '5px',
                            }}
                          >
                            {isHidden && (
                              <span
                                style={{
                                  padding: '3px 7px',
                                  background: 'rgba(239, 68, 68, 0.9)',
                                  color: '#ffffff',
                                  borderRadius: '6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                }}
                              >
                                {t.catalog.hiddenBadge}
                              </span>
                            )}
                            <span
                              style={{
                                padding: '3px 8px',
                                background: isBase64
                                  ? 'rgba(16, 185, 129, 0.92)'
                                  : 'rgba(59, 130, 246, 0.9)',
                                color: isBase64 ? '#090b10' : '#ffffff',
                                borderRadius: '6px',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                              }}
                            >
                              {isBase64 ? t.portfolio.base64Badge : t.portfolio.urlBadge}
                            </span>
                          </div>
                        </div>

                        <div className={styles.catalogBody}>
                          <span className={styles.catalogCategory}>{catStr}</span>
                          <h4 className={styles.catalogTitle}>{titleStr}</h4>

                          <div className={styles.catalogActions}>
                            <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                              <button
                                onClick={() => openEditPortfolioModal(item)}
                                className={styles.actionBtn}
                              >
                                <Edit3 size={13} />
                                <span>{t.portfolio.editBtn}</span>
                              </button>
                              <button
                                onClick={() => handleTogglePortfolioActive(item)}
                                className={styles.iconBtnSmall}
                                title={t.catalog.toggleVisibility}
                              >
                                {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                              <button
                                onClick={() => handleMovePortfolio(idx, -1)}
                                disabled={idx === 0}
                                className={styles.iconBtnSmall}
                                title={t.portfolio.moveUp}
                              >
                                <ArrowUp size={14} />
                              </button>
                              <button
                                onClick={() => handleMovePortfolio(idx, 1)}
                                disabled={idx === portfolio.length - 1}
                                className={styles.iconBtnSmall}
                                title={t.portfolio.moveDown}
                              >
                                <ArrowDown size={14} />
                              </button>
                            </div>

                            <button
                              onClick={() => handleDeletePortfolio(item.id)}
                              className={styles.deleteIconBtn}
                              title={t.portfolio.deleteBtn}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4.5: B2B PUBLICATIONS MANAGEMENT */}
          {activeTab === 'b2b' && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>{t.b2b.title}</h2>
                  <p className={styles.pageSubtitle}>{t.b2b.desc}</p>
                </div>

                <button onClick={openAddB2BModal} className={styles.primaryBtn}>
                  <Plus size={16} />
                  <span>{t.b2b.addBtn}</span>
                </button>
              </div>

              {b2bItems.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: '#64748b' }}>
                  <Building2 size={42} style={{ margin: '0 auto 0.9rem', opacity: 0.3 }} />
                  <h3 style={{ color: '#cbd5e1', fontSize: '1.05rem' }}>{t.b2b.emptyTitle}</h3>
                  <p style={{ marginTop: '0.35rem', fontSize: '0.85rem' }}>{t.b2b.emptyDesc}</p>
                  <button
                    onClick={openAddB2BModal}
                    className={styles.primaryBtn}
                    style={{ margin: '1.25rem auto 0' }}
                  >
                    <Plus size={16} />
                    <span>{t.b2b.addBtn}</span>
                  </button>
                </div>
              ) : (
                <div className={styles.catalogGrid}>
                  {b2bItems.map((item, idx) => {
                    const titleStr = getLoc(item.title);
                    const subStr = getLoc(item.subtitle);
                    const descStr = getLoc(item.description);
                    const isHidden = item.active === false;
                    const hasPrice = Boolean(item.price && String(item.price).trim());

                    return (
                      <div
                        key={item.id}
                        className={`${styles.catalogCard} ${isHidden ? styles.catalogCardHidden : ''}`}
                      >
                        {item.image && (
                          <div className={styles.catalogThumb}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.image}
                              alt={titleStr}
                              className={styles.catalogImg}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = '/events.png';
                              }}
                            />
                            <span
                              style={{
                                position: 'absolute',
                                top: 10,
                                left: 10,
                                padding: '3px 8px',
                                background: 'rgba(9,11,16,0.82)',
                                color: '#ffffff',
                                borderRadius: '6px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                              }}
                            >
                              #{idx + 1}
                            </span>
                            {isHidden && (
                              <span
                                style={{
                                  position: 'absolute',
                                  top: 10,
                                  right: 10,
                                  padding: '3px 7px',
                                  background: 'rgba(239, 68, 68, 0.9)',
                                  color: '#ffffff',
                                  borderRadius: '6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                }}
                              >
                                {t.catalog.hiddenBadge}
                              </span>
                            )}
                          </div>
                        )}

                        <div className={styles.catalogBody}>
                          {subStr && <span className={styles.catalogCategory}>{subStr}</span>}
                          <h4 className={styles.catalogTitle}>{titleStr}</h4>
                          <div className={styles.catalogPrice} style={{ fontSize: '1.05rem', color: '#e5c365' }}>
                            {hasPrice
                              ? formatPrice(
                                  {
                                    price: item.price!,
                                    currency: item.currency,
                                    priceFrom: item.priceFrom,
                                  },
                                  lang
                                )
                              : t.b2b.customTermsBadge}
                          </div>
                          <p className={styles.catalogDesc}>{descStr}</p>

                          <div className={styles.catalogActions}>
                            <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                              <button
                                onClick={() => openEditB2BModal(item)}
                                className={styles.actionBtn}
                              >
                                <Edit3 size={13} />
                                <span>{t.catalog.editBtn}</span>
                              </button>
                              <button
                                onClick={() => handleToggleB2BActive(item)}
                                className={styles.iconBtnSmall}
                                title={t.catalog.toggleVisibility}
                              >
                                {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>
                              <button
                                onClick={() => handleMoveB2B(idx, -1)}
                                disabled={idx === 0}
                                className={styles.iconBtnSmall}
                                title={t.portfolio.moveUp}
                              >
                                <ArrowUp size={14} />
                              </button>
                              <button
                                onClick={() => handleMoveB2B(idx, 1)}
                                disabled={idx === b2bItems.length - 1}
                                className={styles.iconBtnSmall}
                                title={t.portfolio.moveDown}
                              >
                                <ArrowDown size={14} />
                              </button>
                            </div>

                            <button
                              onClick={() => handleDeleteB2B(item.id)}
                              className={styles.deleteIconBtn}
                              title={t.catalog.deleteBtn}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: ANALYTICS & VISITORS */}
          {activeTab === 'analytics' && analytics && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>{t.analytics.title}</h2>
                  <p className={styles.pageSubtitle}>{t.analytics.subtitle}</p>
                </div>
              </div>

              <div className={styles.metricsGrid}>
                <div className={styles.metricCard}>
                  <div className={styles.metricIcon}>
                    <Eye size={21} color="#ffffff" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>{analytics.summary.totalViews || 0}</div>
                    <div className={styles.metricLabel}>{t.analytics.totalViews}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(59, 130, 246, 0.12)' }}>
                    <Users size={21} color="#3b82f6" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>
                      {analytics.summary.uniqueVisitors || 0}
                    </div>
                    <div className={styles.metricLabel}>{t.analytics.uniqueVisitors}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon} style={{ background: 'rgba(16, 185, 129, 0.12)' }}>
                    <TrendingUp size={21} color="#10b981" />
                  </div>
                  <div>
                    <div className={styles.metricValue}>
                      {analytics.daily[new Date().toISOString().split('T')[0]]?.views || 0}
                    </div>
                    <div className={styles.metricLabel}>{t.analytics.viewsToday}</div>
                  </div>
                </div>

                <div className={styles.metricCard}>
                  <div className={styles.metricIcon}>
                    <Globe size={21} color="#e5c365" />
                  </div>
                  <div>
                    <div className={styles.metricValue} style={{ fontSize: '1.2rem' }}>
                      {Object.keys(analytics.sources)[0] || t.analytics.direct}
                    </div>
                    <div className={styles.metricLabel}>{t.analytics.topSource}</div>
                  </div>
                </div>
              </div>

              {/* Daily Visits Chart */}
              <div className={styles.chartContainer}>
                <div className={styles.chartTop}>
                  <h3 className={styles.chartTitle}>{t.analytics.chartTitle}</h3>
                  <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    {t.analytics.chartSubtitle}
                  </span>
                </div>

                <div className={styles.barChart}>
                  {(() => {
                    const days: string[] = [];
                    for (let i = 13; i >= 0; i--) {
                      const d = new Date();
                      d.setDate(d.getDate() - i);
                      days.push(d.toISOString().split('T')[0]);
                    }
                    const maxViews = Math.max(1, ...days.map((d) => analytics.daily[d]?.views || 0));

                    return days.map((d) => {
                      const dayData = analytics.daily[d] || { views: 0, unique: 0 };
                      const heightPercent = Math.max(6, (dayData.views / maxViews) * 100);
                      const formattedDate = d.slice(5).replace('-', '.');

                      return (
                        <div
                          key={d}
                          className={styles.barCol}
                          title={`${d}: ${dayData.views} ${t.analytics.viewsTooltip}, ${dayData.unique} ${t.analytics.uniqueTooltip}`}
                        >
                          <div className={styles.barTrack}>
                            <div
                              className={styles.barFill}
                              style={{ height: `${heightPercent}%` }}
                            />
                          </div>
                          <span className={styles.barLabel}>{formattedDate}</span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>

              {/* Breakdown Grid */}
              <div className={styles.breakdownGrid}>
                <div className={styles.breakdownCard}>
                  <h4 className={styles.breakdownTitle}>
                    <Globe size={16} color="#3b82f6" />
                    <span>{t.analytics.sourcesTitle}</span>
                  </h4>
                  {Object.keys(analytics.sources).length === 0 ? (
                    <p style={{ color: '#64748b', fontSize: '0.84rem' }}>{t.analytics.noData}</p>
                  ) : (
                    Object.entries(analytics.sources).map(([src, count]) => {
                      const total = analytics.summary.totalViews || 1;
                      const percent = Math.round((count / total) * 100);
                      return (
                        <div key={src} className={styles.breakdownRow}>
                          <div className={styles.breakdownHeader}>
                            <span>{src}</span>
                            <span style={{ fontWeight: 600 }}>
                              {count} ({percent}%)
                            </span>
                          </div>
                          <div className={styles.progressTrack}>
                            <div
                              className={styles.progressFill}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className={styles.breakdownCard}>
                  <h4 className={styles.breakdownTitle}>
                    <Globe size={16} color="#10b981" />
                    <span>{t.analytics.countriesTitle}</span>
                  </h4>
                  {Object.keys(analytics.countries).length === 0 ? (
                    <p style={{ color: '#64748b', fontSize: '0.84rem' }}>{t.analytics.noData}</p>
                  ) : (
                    Object.entries(analytics.countries).map(([country, count]) => {
                      const total = analytics.summary.totalViews || 1;
                      const percent = Math.round((count / total) * 100);
                      return (
                        <div key={country} className={styles.breakdownRow}>
                          <div className={styles.breakdownHeader}>
                            <span>{country}</span>
                            <span style={{ fontWeight: 600 }}>
                              {count} ({percent}%)
                            </span>
                          </div>
                          <div className={styles.progressTrack}>
                            <div
                              className={styles.progressFill}
                              style={{ width: `${percent}%`, background: '#10b981' }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className={styles.breakdownCard}>
                  <h4 className={styles.breakdownTitle}>
                    <Smartphone size={16} color="#f59e0b" />
                    <span>{t.analytics.devicesTitle}</span>
                  </h4>
                  {Object.keys(analytics.devices).length === 0 ? (
                    <p style={{ color: '#64748b', fontSize: '0.84rem' }}>{t.analytics.noData}</p>
                  ) : (
                    Object.entries(analytics.devices).map(([dev, count]) => {
                      const total = analytics.summary.totalViews || 1;
                      const percent = Math.round((count / total) * 100);
                      return (
                        <div key={dev} className={styles.breakdownRow}>
                          <div className={styles.breakdownHeader}>
                            <span>{dev}</span>
                            <span style={{ fontWeight: 600 }}>
                              {count} ({percent}%)
                            </span>
                          </div>
                          <div className={styles.progressTrack}>
                            <div
                              className={styles.progressFill}
                              style={{ width: `${percent}%`, background: '#f59e0b' }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Live Activity Table */}
              <div className={styles.activityCard}>
                <h4 className={styles.breakdownTitle} style={{ marginBottom: '0.9rem' }}>
                  <Clock size={16} color="#e5c365" />
                  <span>{t.analytics.liveTitle}</span>
                </h4>

                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>{t.analytics.time}</th>
                      <th>{t.analytics.page}</th>
                      <th>{t.analytics.source}</th>
                      <th>{t.analytics.geo}</th>
                      <th>{t.analytics.device}</th>
                      <th>{t.analytics.ip}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(analytics.recentVisits || []).slice(0, 30).map((v) => (
                      <tr key={v.id}>
                        <td style={{ color: '#94a3b8' }}>
                          {new Date(v.timestamp).toLocaleTimeString(dateLocale, {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td>
                          <span
                            style={{
                              background: '#171e2e',
                              padding: '2px 6px',
                              borderRadius: '5px',
                              fontSize: '0.76rem',
                            }}
                          >
                            {v.path}
                          </span>
                        </td>
                        <td style={{ color: '#ffffff', fontWeight: 500 }}>{v.referrer}</td>
                        <td>
                          {v.country} ({v.city})
                        </td>
                        <td>
                          {v.device} • {v.browser}
                        </td>
                        <td
                          style={{
                            fontFamily: 'monospace',
                            fontSize: '0.76rem',
                            color: '#64748b',
                          }}
                        >
                          {v.ip}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: BUNDLES & COMBO DISCOUNTS */}
          {activeTab === 'bundles' && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>{t.bundles.title}</h2>
                  <p className={styles.pageSubtitle}>{t.bundles.desc}</p>
                </div>
                <div className={styles.headerActions}>
                  {bundles.length > 0 && (
                    <button
                      type="button"
                      className={styles.actionBtn}
                      onClick={() => {
                        if (selectedBundleIds.length === bundles.length) {
                          setSelectedBundleIds([]);
                        } else {
                          setSelectedBundleIds(bundles.map((b) => b.id));
                        }
                      }}
                    >
                      <Check size={14} />
                      <span>
                        {selectedBundleIds.length === bundles.length
                          ? lang === 'ro'
                            ? 'Deselectează tot'
                            : 'Снять выбор'
                          : lang === 'ro'
                            ? 'Selectează toate'
                            : 'Выбрать все'}
                      </span>
                    </button>
                  )}
                  <button onClick={openAddBundleModal} className={styles.primaryBtn}>
                    <Plus size={16} />
                    <span>{t.bundles.addBtn}</span>
                  </button>
                </div>
              </div>

              {selectedBundleIds.length > 0 && (
                <div className={styles.bulkActionBar}>
                  <span className={styles.bulkCountBadge}>
                    <CheckCircle2 size={16} />
                    <span>
                      {lang === 'ro' ? 'Selectate:' : 'Выбрано:'} {selectedBundleIds.length}
                    </span>
                  </span>
                  <div className={styles.bulkControls}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                      <input
                        type="number"
                        min="1"
                        max="90"
                        value={bulkBundleDiscount}
                        onChange={(e) => setBulkBundleDiscount(e.target.value)}
                        className={styles.rateInput}
                        style={{ width: '58px' }}
                      />
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={handleBulkBundlesDiscount}
                        className={styles.primaryBtn}
                        style={{ padding: '0.42rem 0.75rem', fontSize: '0.76rem' }}
                      >
                        <Percent size={13} />
                        <span>{lang === 'ro' ? 'Aplică %' : 'Скидка %'}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkBundlesVisibility(true)}
                      className={styles.actionBtn}
                    >
                      <Eye size={14} />
                      <span>{lang === 'ro' ? 'Afișează' : 'Показать'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => handleBulkBundlesVisibility(false)}
                      className={styles.actionBtn}
                    >
                      <EyeOff size={14} />
                      <span>{lang === 'ro' ? 'Ascunde' : 'Скрыть'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={handleBulkBundlesDelete}
                      className={styles.logoutBtn}
                    >
                      <Trash2 size={14} />
                      <span>
                        {t.catalog.deleteBtn} ({selectedBundleIds.length})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBundleIds([])}
                      className={styles.actionBtn}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              )}

              {bundles.length === 0 ? (
                <div className={styles.emptyBox}>
                  <Gift size={42} color="#64748b" style={{ margin: '0 auto 0.75rem' }} />
                  <h3 style={{ color: '#ffffff', marginBottom: '0.4rem' }}>
                    {t.bundles.emptyTitle}
                  </h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginBottom: '1.25rem' }}>
                    {t.bundles.emptyDesc}
                  </p>
                  <button onClick={openAddBundleModal} className={styles.primaryBtn}>
                    <Plus size={16} />
                    <span>{t.bundles.addBtn}</span>
                  </button>
                </div>
              ) : (
                <div className={styles.catalogGrid}>
                  {bundles.map((b) => {
                    const included = (b.itemIds || [])
                      .map((id) => catalog.items.find((it) => it.id === id))
                      .filter(Boolean) as CatalogItem[];

                    let origEur = 0;
                    let origMdl = 0;
                    for (const it of included) {
                      const parsed = parsePriceFields(it.price, it.currency, it.priceFrom);
                      if (parsed.currency === 'MDL') origMdl += parsed.numericAmount;
                      else origEur += parsed.numericAmount;
                    }
                    const pct = Math.max(1, Math.min(90, Number(b.discountPercent) || 10));
                    const isPureMdl = origMdl > 0 && origEur === 0;
                    const origPrimary = isPureMdl
                      ? origMdl
                      : Math.round(
                          (origEur + convertCurrencyAmount(origMdl, 'MDL', 'EUR', eurToMdlRate)) * 100
                        ) / 100;
                    const discPrimary = isPureMdl
                      ? Math.round(origPrimary * (1 - pct / 100))
                      : Math.round(origPrimary * (1 - pct / 100) * 100) / 100;
                    const eqSecondary = isPureMdl
                      ? convertCurrencyAmount(discPrimary, 'MDL', 'EUR', eurToMdlRate)
                      : convertCurrencyAmount(discPrimary, 'EUR', 'MDL', eurToMdlRate);
                    const primaryUnit = isPureMdl ? t.dashboard.mdlUnit : '€';
                    const secondaryUnit = isPureMdl ? '€' : t.dashboard.mdlUnit;
                    const hasMissingItems = included.length < 2;

                    const isBundleSelected = selectedBundleIds.includes(b.id);

                    return (
                      <div
                        key={b.id}
                        className={`${styles.catalogCard} ${isBundleSelected ? styles.selectedCard : ''}`}
                        style={{ opacity: b.active === false ? 0.55 : 1 }}
                      >
                        <div className={styles.catalogBody} style={{ paddingTop: '1.25rem' }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.6rem',
                              marginBottom: '0.65rem',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <button
                                type="button"
                                onClick={() => toggleIdInList(setSelectedBundleIds, b.id)}
                                className={`${styles.selectCheckBtn} ${isBundleSelected ? styles.selectCheckBtnChecked : ''}`}
                                aria-label="Select bundle"
                              >
                                <Check size={14} />
                              </button>
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  padding: '0.28rem 0.7rem',
                                  borderRadius: '999px',
                                  background: 'rgba(212, 175, 55, 0.18)',
                                  border: '1px solid rgba(212, 175, 55, 0.45)',
                                  color: '#e5c365',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                }}
                              >
                                <Gift size={13} />
                                {localizeBundleBadge(b.badge, pct, lang)}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleBundleActive(b)}
                              className={styles.actionBtn}
                              style={{ padding: '0.28rem 0.6rem', fontSize: '0.73rem' }}
                              title={t.catalog.toggleVisibility}
                            >
                              {b.active === false ? <EyeOff size={13} /> : <Eye size={13} />}
                              <span>
                                {b.active === false
                                  ? t.catalog.hiddenBadge
                                  : t.catalog.activeBadge}
                              </span>
                            </button>
                          </div>

                          <h3 className={styles.catalogTitle}>{getLoc(b.title)}</h3>
                          {getLoc(b.description) && (
                            <p className={styles.catalogDesc}>{getLoc(b.description)}</p>
                          )}

                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '0.4rem',
                              marginBottom: '0.9rem',
                            }}
                          >
                            {included.map((it) => (
                              <span
                                key={it.id}
                                style={{
                                  fontSize: '0.75rem',
                                  padding: '0.22rem 0.6rem',
                                  borderRadius: '8px',
                                  background: '#161d2d',
                                  border: '1px solid rgba(255,255,255,0.08)',
                                  color: '#cbd5e1',
                                }}
                              >
                                + {getLoc(it.title)}
                              </span>
                            ))}
                          </div>

                          {hasMissingItems && (
                            <div
                              style={{
                                fontSize: '0.74rem',
                                color: '#fca5a5',
                                background: 'rgba(239, 68, 68, 0.12)',
                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                borderRadius: '8px',
                                padding: '0.4rem 0.65rem',
                                marginBottom: '0.75rem',
                              }}
                            >
                              {lang === 'ro'
                                ? '⚠️ Serviciile din acest pachet au fost șterse din catalog — nu apare pe site.'
                                : '⚠️ Товары из этого бандла удалены из прайса — он скрыт на сайте (удалите или выберите новые).'}
                            </div>
                          )}

                          <div
                            style={{
                              padding: '0.65rem 0.85rem',
                              borderRadius: '10px',
                              background: '#0c1018',
                              border: '1px solid rgba(255,255,255,0.07)',
                              marginBottom: '0.9rem',
                              display: 'flex',
                              alignItems: 'baseline',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '0.5rem',
                            }}
                          >
                            <div>
                              {origPrimary > 0 && (
                                <span
                                  style={{
                                    textDecoration: 'line-through',
                                    color: '#64748b',
                                    fontSize: '0.82rem',
                                    marginRight: '0.5rem',
                                  }}
                                >
                                  {formatAmountNumber(origPrimary)} {primaryUnit}
                                </span>
                              )}
                              <strong style={{ color: '#e5c365', fontSize: '1.05rem' }}>
                                {formatAmountNumber(discPrimary)} {primaryUnit}
                              </strong>
                            </div>
                            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                              ≈ {formatAmountNumber(eqSecondary)} {secondaryUnit}
                            </span>
                            {(() => {
                              const explicitCost = parseFloat(String(b.cost || '').replace(',', '.'));
                              let boxesCost = 0;
                              for (const it of included) {
                                const c = parseFloat(String(it.cost || '').replace(',', '.'));
                                if (!Number.isFinite(c) || c <= 0) continue;
                                const itCurr = parsePriceFields(it.price, it.currency, it.priceFrom).currency;
                                boxesCost += convertCurrencyAmount(
                                  c,
                                  itCurr,
                                  isPureMdl ? 'MDL' : 'EUR',
                                  eurToMdlRate
                                );
                              }
                              const totalCost =
                                boxesCost > 0
                                  ? Math.round(boxesCost * 100) / 100
                                  : Number.isFinite(explicitCost) && explicitCost > 0
                                    ? explicitCost
                                    : 0;
                              return totalCost > 0 ? (
                                <div style={{ width: '100%', fontSize: '0.75rem', color: '#34d399', fontWeight: 600 }}>
                                  {lang === 'ro' ? 'Cost pachet:' : 'Себест. комплекта:'}{' '}
                                  {formatAmountNumber(totalCost)} {primaryUnit}
                                </div>
                              ) : null;
                            })()}
                          </div>

                          <div className={styles.catalogActions}>
                            <button
                              onClick={() => openEditBundleModal(b)}
                              className={styles.actionBtn}
                              style={{ flex: 1, justifyContent: 'center' }}
                            >
                              <Edit3 size={14} />
                              <span>{t.catalog.editBtn}</span>
                            </button>
                            <button
                              onClick={() => handleDeleteBundle(b.id)}
                              className={styles.logoutBtn}
                              style={{ padding: '0.45rem 0.7rem' }}
                              title={t.catalog.deleteBtn}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: VIDEO & SOCIAL REVIEWS */}
          {activeTab === 'reviews' && (
            <div>
              <div className={styles.pageHeader}>
                <div>
                  <h2 className={styles.pageTitle}>
                    {lang === 'ro' ? 'Video-Recenzii și Postări Clienți' : 'Видео-отзывы и публикации клиентов'}
                  </h2>
                  <p className={styles.pageSubtitle}>
                    {lang === 'ro'
                      ? 'Adăugați linkul către postarea din Instagram / TikTok / YouTube — avatarul, numele și descrierea se extrag automat și apar pe pagina principală și în Portofoliu.'
                      : 'Вставьте ссылку на пост или Reels / TikTok — аватарка, никнейм, обложка и текст подтянутся автоматически и появятся на Главной и в Портфолио.'}
                  </p>
                </div>
                <button onClick={openAddReviewModal} className={styles.primaryBtn}>
                  <Plus size={16} />
                  <span>{lang === 'ro' ? 'Adaugă recenzie' : 'Добавить отзыв'}</span>
                </button>
              </div>

              {reviews.length === 0 ? (
                <div className={styles.emptyBox}>
                  <MessageSquare size={42} color="#64748b" style={{ margin: '0 auto 0.75rem' }} />
                  <h3 style={{ color: '#ffffff', marginBottom: '0.4rem' }}>
                    {lang === 'ro' ? 'Nicio recenzie adăugată încă' : 'Отзывов пока нет'}
                  </h3>
                  <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginBottom: '1.25rem' }}>
                    {lang === 'ro'
                      ? 'Adăugați primul link către un video sau postare de la client.'
                      : 'Добавьте первую ссылку на видео-отзыв из Instagram или TikTok.'}
                  </p>
                  <button onClick={openAddReviewModal} className={styles.primaryBtn}>
                    <Plus size={16} />
                    <span>{lang === 'ro' ? 'Adaugă recenzie' : 'Добавить отзыв'}</span>
                  </button>
                </div>
              ) : (
                <div className={styles.catalogGrid}>
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className={styles.catalogCard}
                      style={{ opacity: rev.active === false ? 0.55 : 1 }}
                    >
                      <div className={styles.catalogThumb} style={{ height: '240px' }}>
                        {rev.coverImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={rev.coverImage}
                            alt={rev.authorName}
                            className={styles.catalogImg}
                          />
                        ) : (
                          <div
                            style={{
                              width: '100%',
                              height: '100%',
                              background: 'linear-gradient(145deg, #1b2234 0%, #0d111a 100%)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Play size={34} color="#e5c365" />
                          </div>
                        )}
                        <div
                          style={{
                            position: 'absolute',
                            top: 10,
                            left: 10,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '4px 10px 4px 5px',
                            borderRadius: '999px',
                            background: 'rgba(9, 11, 16, 0.85)',
                            backdropFilter: 'blur(8px)',
                          }}
                        >
                          {rev.authorAvatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={rev.authorAvatar}
                              alt={rev.authorName}
                              style={{ width: 26, height: 26, borderRadius: '50%', objectFit: 'cover' }}
                            />
                          ) : (
                            <span
                              style={{
                                width: 26,
                                height: 26,
                                borderRadius: '50%',
                                background: '#d4af37',
                                color: '#090b10',
                                fontWeight: 700,
                                fontSize: '0.75rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              {rev.authorName.replace(/^@/, '').charAt(0).toUpperCase() || 'L'}
                            </span>
                          )}
                          <span style={{ color: '#ffffff', fontSize: '0.78rem', fontWeight: 600 }}>
                            {rev.authorName}
                          </span>
                        </div>
                      </div>

                      <div className={styles.catalogBody}>
                        <span className={styles.catalogCategory}>{rev.platform.toUpperCase()}</span>
                        <p className={styles.catalogDesc} style={{ marginTop: '0.35rem' }}>
                          {getLoc(rev.caption) || '—'}
                        </p>
                        <div className={styles.catalogActions}>
                          <button
                            onClick={() => openEditReviewModal(rev)}
                            className={styles.actionBtn}
                            style={{ flex: 1, justifyContent: 'center' }}
                          >
                            <Edit3 size={14} />
                            <span>{t.catalog.editBtn}</span>
                          </button>
                          <button
                            onClick={() => handleToggleReviewActive(rev)}
                            className={styles.iconBtnSmall}
                            title={t.catalog.toggleVisibility}
                          >
                            {rev.active === false ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                          <a
                            href={rev.postUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.iconBtnSmall}
                            title="Open post"
                          >
                            <ExternalLink size={14} />
                          </a>
                          <button
                            onClick={() => handleDeleteReview(rev.id)}
                            className={styles.deleteIconBtn}
                            title={t.catalog.deleteBtn}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className={styles.mobileBottomNav}>
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`${styles.mobileNavBtn} ${activeTab === 'dashboard' ? styles.activeMobileTab : ''}`}
        >
          <LayoutDashboard size={18} />
          <span>{t.tabs.dashboard}</span>
        </button>

        <button
          onClick={() => setActiveTab('leads')}
          className={`${styles.mobileNavBtn} ${activeTab === 'leads' ? styles.activeMobileTab : ''}`}
        >
          {newLeadsCount > 0 && <span className={styles.mobileNavBadge}>{newLeadsCount}</span>}
          <Users size={18} />
          <span>{t.tabs.leads}</span>
        </button>

        <button
          onClick={() => setActiveTab('clients')}
          className={`${styles.mobileNavBtn} ${activeTab === 'clients' ? styles.activeMobileTab : ''}`}
        >
          <BookOpen size={18} />
          <span>{t.tabs.clients}</span>
        </button>

        <button
          onClick={() => setActiveTab('catalog')}
          className={`${styles.mobileNavBtn} ${activeTab === 'catalog' ? styles.activeMobileTab : ''}`}
        >
          <Tag size={18} />
          <span>{t.tabs.catalog}</span>
        </button>

        <button
          onClick={() => setActiveTab('bundles')}
          className={`${styles.mobileNavBtn} ${activeTab === 'bundles' ? styles.activeMobileTab : ''}`}
        >
          <Gift size={18} />
          <span>{t.tabs.bundles}</span>
        </button>

        <button
          onClick={() => setActiveTab('portfolio')}
          className={`${styles.mobileNavBtn} ${activeTab === 'portfolio' ? styles.activeMobileTab : ''}`}
        >
          <ImageIcon size={18} />
          <span>{t.tabs.portfolio}</span>
        </button>

        <button
          onClick={() => setActiveTab('reviews')}
          className={`${styles.mobileNavBtn} ${activeTab === 'reviews' ? styles.activeMobileTab : ''}`}
        >
          <MessageSquare size={18} />
          <span>{t.tabs.reviews}</span>
        </button>

        <button
          onClick={() => setActiveTab('b2b')}
          className={`${styles.mobileNavBtn} ${activeTab === 'b2b' ? styles.activeMobileTab : ''}`}
        >
          <Building2 size={18} />
          <span>B2B</span>
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className={`${styles.mobileNavBtn} ${activeTab === 'analytics' ? styles.activeMobileTab : ''}`}
        >
          <TrendingUp size={18} />
          <span>{t.tabs.analytics}</span>
        </button>
      </nav>

      {/* MODAL: ADD / EDIT CATALOG ITEM */}
      {itemModalOpen && editingItem && (
        <div className={styles.modalOverlay} onClick={() => setItemModalOpen(false)}>
          <div className={styles.modalWindow} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingItem.id ? t.catalog.modalTitleEdit : t.catalog.modalTitleAdd}
              </h3>
              <button onClick={() => setItemModalOpen(false)} className={styles.modalCloseBtn}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveItem}>
              {/* Universal Auto-Translate Bar */}
              <div className={styles.aiTranslateBar}>
                <span className={styles.aiTranslateHint}>{t.translate.hint}</span>
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={handleTranslateItemModal}
                  className={styles.aiTranslateBtn}
                >
                  {isTranslating ? (
                    <Loader2 size={14} className={styles.spinIcon} />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>{isTranslating ? t.translate.translating : t.translate.btn}</span>
                </button>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.catalog.categoryLabel}</label>
                <select
                  className={styles.formInput}
                  value={editingItem.categoryId}
                  onChange={(e) => setEditingItem({ ...editingItem, categoryId: e.target.value })}
                >
                  {catalog.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getLoc(c.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.catalog.titleRu}</label>
                <input
                  type="text"
                  required
                  className={styles.formInput}
                  placeholder={t.catalog.titleRuPlaceholder}
                  value={editingItem.title?.ru || ''}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      title: {
                        ru: e.target.value,
                        ro: editingItem.title?.ro || '',
                        en: editingItem.title?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.titleRo}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.catalog.titleRoPlaceholder}
                    value={editingItem.title?.ro || ''}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        title: {
                          ru: editingItem.title?.ru || '',
                          ro: e.target.value,
                          en: editingItem.title?.en || '',
                        },
                      })
                    }
                  />
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.titleEn}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.catalog.titleEnPlaceholder}
                    value={editingItem.title?.en || ''}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        title: {
                          ru: editingItem.title?.ru || '',
                          ro: editingItem.title?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              {/* Cost price (себестоимость) — auto-fills expenses when a lead is converted to a client */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  {lang === 'ro'
                    ? 'Cost de producție (opțional, în aceeași valută)'
                    : 'Себестоимость (необязательно, в той же валюте)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  className={styles.formInput}
                  placeholder="120"
                  value={editingItem.cost || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, cost: e.target.value })}
                />
              </div>

              {/* Price + Currency */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.priceLabel}</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    className={styles.formInput}
                    placeholder={t.catalog.pricePlaceholder}
                    value={editingItem.price || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, price: e.target.value })}
                  />
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.currencyLabel}</label>
                  <div className={styles.currencyToggle} style={{ width: '100%' }}>
                    <button
                      type="button"
                      style={{ flex: 1 }}
                      onClick={() => setEditingItem({ ...editingItem, currency: 'EUR' })}
                      className={`${styles.currencyBtn} ${(editingItem.currency || 'EUR') === 'EUR' ? styles.activeCurrencyBtn : ''}`}
                    >
                      {t.catalog.currencyEur}
                    </button>
                    <button
                      type="button"
                      style={{ flex: 1 }}
                      onClick={() => setEditingItem({ ...editingItem, currency: 'MDL' })}
                      className={`${styles.currencyBtn} ${editingItem.currency === 'MDL' ? styles.activeCurrencyBtn : ''}`}
                    >
                      {t.catalog.currencyMdl}
                    </button>
                  </div>
                </div>
              </div>

              {/* "ОТ" / "de la" Toggle */}
              <div
                role="button"
                tabIndex={0}
                className={styles.priceToggleCard}
                onClick={() => setEditingItem({ ...editingItem, priceFrom: !editingItem.priceFrom })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setEditingItem({ ...editingItem, priceFrom: !editingItem.priceFrom });
                  }
                }}
              >
                <div>
                  <div style={{ color: '#ffffff', fontWeight: 600, fontSize: '0.86rem' }}>
                    {t.catalog.priceFromLabel}
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '0.18rem' }}>
                    {t.catalog.priceFromHint}
                  </div>
                </div>
                <div
                  className={`${styles.toggleSwitch} ${editingItem.priceFrom ? styles.toggleSwitchOn : ''}`}
                >
                  <div
                    className={`${styles.toggleKnob} ${editingItem.priceFrom ? styles.toggleKnobOn : ''}`}
                  />
                </div>
              </div>

              {editingItem.price && (
                <div className={styles.pricePreviewBox}>
                  <span>{t.catalog.pricePreviewLabel}</span>
                  <span className={styles.pricePreviewBadge}>
                    <span>
                      RU:{' '}
                      {formatPrice(
                        {
                          price: editingItem.price || '',
                          currency: editingItem.currency || 'EUR',
                          priceFrom: Boolean(editingItem.priceFrom),
                        },
                        'ru'
                      )}
                    </span>
                    <span style={{ opacity: 0.4 }}>|</span>
                    <span>
                      RO:{' '}
                      {formatPrice(
                        {
                          price: editingItem.price || '',
                          currency: editingItem.currency || 'EUR',
                          priceFrom: Boolean(editingItem.priceFrom),
                        },
                        'ro'
                      )}
                    </span>
                  </span>
                </div>
              )}

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.catalog.badgeLabel}</label>
                <input
                  type="text"
                  className={styles.formInput}
                  placeholder={t.catalog.badgePlaceholder}
                  value={editingItem.badge || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, badge: e.target.value })}
                />
              </div>

              {/* Drag & Drop Image Upload */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.catalog.imageLabel}</label>
                <label
                  className={`${styles.dropzone} ${itemDragActive ? styles.dropzoneActive : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setItemDragActive(true);
                  }}
                  onDragLeave={() => setItemDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setItemDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      optimizeFileToBase64(file, (b64) =>
                        setEditingItem((prev) => (prev ? { ...prev, image: b64 } : prev))
                      );
                    }
                  }}
                >
                  <Upload size={20} color="#e5c365" />
                  <span style={{ fontSize: '0.83rem', fontWeight: 600, color: '#f8fafc' }}>
                    {t.catalog.dropzoneTitle}
                  </span>
                  <span style={{ fontSize: '0.73rem', color: '#8492a6' }}>
                    {t.catalog.dropzoneSub}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        optimizeFileToBase64(file, (b64) =>
                          setEditingItem((prev) => (prev ? { ...prev, image: b64 } : prev))
                        );
                      }
                    }}
                  />
                </label>

                <input
                  type="text"
                  required
                  className={styles.formInput}
                  placeholder={t.catalog.imagePlaceholder}
                  value={editingItem.image || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, image: e.target.value })}
                />
                <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.25rem', display: 'block' }}>
                  {editingItem.image?.startsWith('data:') ? t.catalog.base64Loaded : t.catalog.imageTip}
                </span>

                {editingItem.image && (
                  <div
                    style={{
                      marginTop: '0.6rem',
                      height: 135,
                      borderRadius: 10,
                      overflow: 'hidden',
                      background: '#090c13',
                      position: 'relative',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={editingItem.image}
                      alt={t.catalog.previewAlt}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <button
                      type="button"
                      onClick={() => setEditingItem({ ...editingItem, image: '' })}
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        background: 'rgba(0,0,0,0.75)',
                        border: 'none',
                        color: '#fff',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        fontSize: '0.72rem',
                      }}
                    >
                      {t.catalog.removePhoto}
                    </button>
                  </div>
                )}
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.catalog.descRuLabel}</label>
                <textarea
                  rows={2}
                  required
                  className={styles.formInput}
                  placeholder={t.catalog.descPlaceholder}
                  value={editingItem.description?.ru || ''}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      description: {
                        ru: e.target.value,
                        ro: editingItem.description?.ro || '',
                        en: editingItem.description?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.descRoLabel}</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder={t.catalog.descRoPlaceholder}
                    value={editingItem.description?.ro || ''}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        description: {
                          ru: editingItem.description?.ru || '',
                          ro: e.target.value,
                          en: editingItem.description?.en || '',
                        },
                      })
                    }
                  />
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.descEnLabel}</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    placeholder={t.catalog.descEnPlaceholder}
                    value={editingItem.description?.en || ''}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        description: {
                          ru: editingItem.description?.ru || '',
                          ro: editingItem.description?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.catalog.featuresLabel}</label>
                <textarea
                  rows={3}
                  className={styles.formInput}
                  placeholder={t.catalog.featuresPlaceholder}
                  value={itemFeaturesDraft.ru}
                  onChange={(e) =>
                    setItemFeaturesDraft({ ...itemFeaturesDraft, ru: e.target.value })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.featuresRoLabel}</label>
                  <textarea
                    rows={3}
                    className={styles.formInput}
                    value={itemFeaturesDraft.ro}
                    onChange={(e) =>
                      setItemFeaturesDraft({ ...itemFeaturesDraft, ro: e.target.value })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.featuresEnLabel}</label>
                  <textarea
                    rows={3}
                    className={styles.formInput}
                    value={itemFeaturesDraft.en}
                    onChange={(e) =>
                      setItemFeaturesDraft({ ...itemFeaturesDraft, en: e.target.value })
                    }
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.1rem' }}>
                <button type="submit" className={styles.primaryBtn}>
                  {t.catalog.saveBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className={styles.actionBtn}
                >
                  {t.catalog.cancelBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CATEGORY MANAGEMENT (WITH INLINE RENAME) */}
      {categoryModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setCategoryModalOpen(false)}>
          <div
            className={styles.modalWindow}
            style={{ maxWidth: '480px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>{t.catalog.categoriesModalTitle}</h3>
              <button
                onClick={() => setCategoryModalOpen(false)}
                className={styles.modalCloseBtn}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ marginBottom: '1.4rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {catalog.categories.map((c) => (
                <div
                  key={c.id}
                  style={{
                    background: '#0a0d14',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(255,255,255,0.07)',
                  }}
                >
                  {editingCatId === c.id ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="RU"
                        value={editingCatDraft.ru}
                        onChange={(e) =>
                          setEditingCatDraft({ ...editingCatDraft, ru: e.target.value })
                        }
                      />
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="RO"
                        value={editingCatDraft.ro}
                        onChange={(e) =>
                          setEditingCatDraft({ ...editingCatDraft, ro: e.target.value })
                        }
                      />
                      <input
                        type="text"
                        className={styles.formInput}
                        placeholder="EN"
                        value={editingCatDraft.en}
                        onChange={(e) =>
                          setEditingCatDraft({ ...editingCatDraft, en: e.target.value })
                        }
                      />
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={isTranslating}
                          onClick={async () => {
                            const tr = await autoTranslateFields({ name: editingCatDraft }, true);
                            if (tr?.name) setEditingCatDraft(tr.name);
                          }}
                          className={styles.aiTranslateBtn}
                          style={{ padding: '0.4rem 0.75rem', fontSize: '0.76rem' }}
                        >
                          <Sparkles size={13} />
                          <span>{t.translate.btnShort}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveCategoryEdit(c.id)}
                          className={styles.primaryBtn}
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.78rem' }}
                        >
                          {t.catalog.saveCatBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          className={styles.actionBtn}
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.78rem' }}
                        >
                          {t.catalog.cancelBtn}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontWeight: 600, color: '#ffffff', fontSize: '0.88rem' }}>
                          {getLoc(c.name)}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          RU: {c.name.ru} · RO: {c.name.ro}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <button
                          type="button"
                          onClick={() => startEditCategory(c)}
                          className={styles.iconBtnSmall}
                          title={t.catalog.editBtn}
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(c.id)}
                          className={styles.deleteIconBtn}
                          title={t.catalog.deleteBtn}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddCategory}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  marginBottom: '0.6rem',
                }}
              >
                <h4 style={{ fontSize: '0.85rem', fontWeight: 600, color: '#ffffff' }}>
                  {t.catalog.addCatTitle}
                </h4>
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={async () => {
                    const tr = await autoTranslateFields({ name: newCatName }, true);
                    if (tr?.name) setNewCatName(tr.name);
                  }}
                  className={styles.aiTranslateBtn}
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.74rem' }}
                >
                  {isTranslating ? (
                    <Loader2 size={12} className={styles.spinIcon} />
                  ) : (
                    <Sparkles size={12} />
                  )}
                  <span>{t.translate.btnShort}</span>
                </button>
              </div>
              <div className={styles.formField}>
                <input
                  type="text"
                  required
                  placeholder={t.catalog.catRu}
                  className={styles.formInput}
                  value={newCatName.ru}
                  onChange={(e) => setNewCatName({ ...newCatName, ru: e.target.value })}
                />
              </div>
              <div className={styles.formField}>
                <input
                  type="text"
                  placeholder={t.catalog.catRo}
                  className={styles.formInput}
                  value={newCatName.ro}
                  onChange={(e) => setNewCatName({ ...newCatName, ro: e.target.value })}
                />
              </div>
              <div className={styles.formField}>
                <input
                  type="text"
                  placeholder={t.catalog.catEn}
                  className={styles.formInput}
                  value={newCatName.en}
                  onChange={(e) => setNewCatName({ ...newCatName, en: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className={styles.primaryBtn}
                style={{ width: '100%', justifyContent: 'center' }}
              >
                {t.catalog.addCatBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT PORTFOLIO ITEM */}
      {portfolioModalOpen && editingPortfolio && (
        <div className={styles.modalOverlay} onClick={() => setPortfolioModalOpen(false)}>
          <div className={styles.modalWindow} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingPortfolio.id ? t.portfolio.modalTitleEdit : t.portfolio.modalTitleAdd}
              </h3>
              <button
                onClick={() => setPortfolioModalOpen(false)}
                className={styles.modalCloseBtn}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePortfolio}>
              {/* Universal Auto-Translate Bar */}
              <div className={styles.aiTranslateBar}>
                <span className={styles.aiTranslateHint}>{t.translate.hint}</span>
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={handleTranslatePortfolioModal}
                  className={styles.aiTranslateBtn}
                >
                  {isTranslating ? (
                    <Loader2 size={14} className={styles.spinIcon} />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>{isTranslating ? t.translate.translating : t.translate.btn}</span>
                </button>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.portfolio.imageLabel}</label>
                <label
                  className={`${styles.dropzone} ${portDragActive ? styles.dropzoneActive : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setPortDragActive(true);
                  }}
                  onDragLeave={() => setPortDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setPortDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      optimizeFileToBase64(file, (b64) =>
                        setEditingPortfolio((prev) => (prev ? { ...prev, image: b64 } : prev))
                      );
                    }
                  }}
                >
                  <Upload size={20} color="#e5c365" />
                  <span style={{ fontSize: '0.83rem', fontWeight: 600, color: '#f8fafc' }}>
                    {t.catalog.dropzoneTitle}
                  </span>
                  <span style={{ fontSize: '0.73rem', color: '#8492a6' }}>
                    {t.catalog.dropzoneSub}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        optimizeFileToBase64(file, (b64) =>
                          setEditingPortfolio((prev) => (prev ? { ...prev, image: b64 } : prev))
                        );
                      }
                    }}
                  />
                </label>

                <input
                  type="text"
                  required
                  className={styles.formInput}
                  placeholder={t.portfolio.imagePlaceholder}
                  value={editingPortfolio.image || ''}
                  onChange={(e) =>
                    setEditingPortfolio({ ...editingPortfolio, image: e.target.value })
                  }
                />
                <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '0.25rem', display: 'block' }}>
                  {editingPortfolio.image?.startsWith('data:')
                    ? t.portfolio.base64SavedHint
                    : t.portfolio.imageTip}
                </span>

                {editingPortfolio.image && (
                  <div
                    style={{
                      marginTop: '0.65rem',
                      height: 155,
                      borderRadius: 10,
                      overflow: 'hidden',
                      background: '#090c13',
                      position: 'relative',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={editingPortfolio.image}
                      alt={t.catalog.previewAlt}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <button
                      type="button"
                      onClick={() => setEditingPortfolio({ ...editingPortfolio, image: '' })}
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        background: 'rgba(0,0,0,0.75)',
                        border: 'none',
                        color: '#fff',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        fontSize: '0.72rem',
                      }}
                    >
                      {t.portfolio.removePhoto}
                    </button>
                  </div>
                )}
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.portfolio.titleRu}</label>
                <input
                  type="text"
                  required
                  className={styles.formInput}
                  placeholder={t.portfolio.titleRuPlaceholder}
                  value={editingPortfolio.title?.ru || ''}
                  onChange={(e) =>
                    setEditingPortfolio({
                      ...editingPortfolio,
                      title: {
                        ru: e.target.value,
                        ro: editingPortfolio.title?.ro || '',
                        en: editingPortfolio.title?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.portfolio.titleRo}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.portfolio.titleRoPlaceholder}
                    value={editingPortfolio.title?.ro || ''}
                    onChange={(e) =>
                      setEditingPortfolio({
                        ...editingPortfolio,
                        title: {
                          ru: editingPortfolio.title?.ru || '',
                          ro: e.target.value,
                          en: editingPortfolio.title?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.portfolio.titleEn}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.portfolio.titleEnPlaceholder}
                    value={editingPortfolio.title?.en || ''}
                    onChange={(e) =>
                      setEditingPortfolio({
                        ...editingPortfolio,
                        title: {
                          ru: editingPortfolio.title?.ru || '',
                          ro: editingPortfolio.title?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.portfolio.categoryRu}</label>
                <input
                  type="text"
                  required
                  className={styles.formInput}
                  placeholder={t.portfolio.categoryRuPlaceholder}
                  value={editingPortfolio.category?.ru || ''}
                  onChange={(e) =>
                    setEditingPortfolio({
                      ...editingPortfolio,
                      category: {
                        ru: e.target.value,
                        ro: editingPortfolio.category?.ro || '',
                        en: editingPortfolio.category?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.portfolio.categoryRo}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.portfolio.categoryRoPlaceholder}
                    value={editingPortfolio.category?.ro || ''}
                    onChange={(e) =>
                      setEditingPortfolio({
                        ...editingPortfolio,
                        category: {
                          ru: editingPortfolio.category?.ru || '',
                          ro: e.target.value,
                          en: editingPortfolio.category?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.portfolio.categoryEn}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.portfolio.categoryEnPlaceholder}
                    value={editingPortfolio.category?.en || ''}
                    onChange={(e) =>
                      setEditingPortfolio({
                        ...editingPortfolio,
                        category: {
                          ru: editingPortfolio.category?.ru || '',
                          ro: editingPortfolio.category?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.portfolio.orderLabel}</label>
                <input
                  type="number"
                  min="1"
                  className={styles.formInput}
                  value={editingPortfolio.order ?? 1}
                  onChange={(e) =>
                    setEditingPortfolio({
                      ...editingPortfolio,
                      order: Number(e.target.value) || 1,
                    })
                  }
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.1rem' }}>
                <button type="submit" className={styles.primaryBtn}>
                  {t.portfolio.saveBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setPortfolioModalOpen(false)}
                  className={styles.actionBtn}
                >
                  {t.portfolio.cancelBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT B2B PUBLICATION */}
      {b2bModalOpen && editingB2B && (
        <div className={styles.modalOverlay} onClick={() => setB2bModalOpen(false)}>
          <div
            className={styles.modalWindow}
            style={{ maxWidth: '660px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingB2B.id ? t.b2b.modalTitleEdit : t.b2b.modalTitleAdd}
              </h3>
              <button onClick={() => setB2bModalOpen(false)} className={styles.modalCloseBtn}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveB2B}>
              {/* Universal Auto-Translate Bar */}
              <div className={styles.aiTranslateBar}>
                <span className={styles.aiTranslateHint}>{t.translate.hint}</span>
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={handleTranslateB2BModal}
                  className={styles.aiTranslateBtn}
                >
                  {isTranslating ? (
                    <Loader2 size={14} className={styles.spinIcon} />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>{isTranslating ? t.translate.translating : t.translate.btn}</span>
                </button>
              </div>

              {/* Titles RU / RO / EN */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.b2b.titleRu}</label>
                <input
                  type="text"
                  required
                  className={styles.formInput}
                  placeholder={t.b2b.titleRuPlaceholder}
                  value={editingB2B.title?.ru || ''}
                  onChange={(e) =>
                    setEditingB2B({
                      ...editingB2B,
                      title: {
                        ru: e.target.value,
                        ro: editingB2B.title?.ro || '',
                        en: editingB2B.title?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.titleRo}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.b2b.titleRoPlaceholder}
                    value={editingB2B.title?.ro || ''}
                    onChange={(e) =>
                      setEditingB2B({
                        ...editingB2B,
                        title: {
                          ru: editingB2B.title?.ru || '',
                          ro: e.target.value,
                          en: editingB2B.title?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.titleEn}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.b2b.titleEnPlaceholder}
                    value={editingB2B.title?.en || ''}
                    onChange={(e) =>
                      setEditingB2B({
                        ...editingB2B,
                        title: {
                          ru: editingB2B.title?.ru || '',
                          ro: editingB2B.title?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              {/* Subtitles / Rubrics RU / RO / EN */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.7rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.subtitleRu}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    placeholder={t.b2b.subtitleRuPlaceholder}
                    value={editingB2B.subtitle?.ru || ''}
                    onChange={(e) =>
                      setEditingB2B({
                        ...editingB2B,
                        subtitle: {
                          ru: e.target.value,
                          ro: editingB2B.subtitle?.ro || '',
                          en: editingB2B.subtitle?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.subtitleRo}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={editingB2B.subtitle?.ro || ''}
                    onChange={(e) =>
                      setEditingB2B({
                        ...editingB2B,
                        subtitle: {
                          ru: editingB2B.subtitle?.ru || '',
                          ro: e.target.value,
                          en: editingB2B.subtitle?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.subtitleEn}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={editingB2B.subtitle?.en || ''}
                    onChange={(e) =>
                      setEditingB2B({
                        ...editingB2B,
                        subtitle: {
                          ru: editingB2B.subtitle?.ru || '',
                          ro: editingB2B.subtitle?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              {/* Optional Price + Currency + "From" */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.priceLabel}</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    className={styles.formInput}
                    placeholder={t.b2b.pricePlaceholder}
                    value={editingB2B.price || ''}
                    onChange={(e) => setEditingB2B({ ...editingB2B, price: e.target.value })}
                  />
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.currencyLabel}</label>
                  <div className={styles.currencyToggle} style={{ width: '100%' }}>
                    <button
                      type="button"
                      style={{ flex: 1 }}
                      onClick={() => setEditingB2B({ ...editingB2B, currency: 'EUR' })}
                      className={`${styles.currencyBtn} ${(editingB2B.currency || 'EUR') === 'EUR' ? styles.activeCurrencyBtn : ''}`}
                    >
                      {t.catalog.currencyEur}
                    </button>
                    <button
                      type="button"
                      style={{ flex: 1 }}
                      onClick={() => setEditingB2B({ ...editingB2B, currency: 'MDL' })}
                      className={`${styles.currencyBtn} ${editingB2B.currency === 'MDL' ? styles.activeCurrencyBtn : ''}`}
                    >
                      {t.catalog.currencyMdl}
                    </button>
                  </div>
                </div>
              </div>

              {editingB2B.price && (
                <div
                  role="button"
                  tabIndex={0}
                  className={styles.priceToggleCard}
                  onClick={() =>
                    setEditingB2B({ ...editingB2B, priceFrom: !editingB2B.priceFrom })
                  }
                >
                  <div>
                    <div style={{ color: '#ffffff', fontWeight: 600, fontSize: '0.85rem' }}>
                      {t.catalog.priceFromLabel}
                    </div>
                  </div>
                  <div
                    className={`${styles.toggleSwitch} ${editingB2B.priceFrom ? styles.toggleSwitchOn : ''}`}
                  >
                    <div
                      className={`${styles.toggleKnob} ${editingB2B.priceFrom ? styles.toggleKnobOn : ''}`}
                    />
                  </div>
                </div>
              )}

              {/* Optional Drag & Drop Photo */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.b2b.imageLabel}</label>
                <label
                  className={`${styles.dropzone} ${b2bDragActive ? styles.dropzoneActive : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setB2bDragActive(true);
                  }}
                  onDragLeave={() => setB2bDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setB2bDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      optimizeFileToBase64(file, (b64) =>
                        setEditingB2B((prev) => (prev ? { ...prev, image: b64 } : prev))
                      );
                    }
                  }}
                >
                  <Upload size={19} color="#e5c365" />
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#f8fafc' }}>
                    {t.catalog.dropzoneTitle}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        optimizeFileToBase64(file, (b64) =>
                          setEditingB2B((prev) => (prev ? { ...prev, image: b64 } : prev))
                        );
                      }
                    }}
                  />
                </label>

                <input
                  type="text"
                  className={styles.formInput}
                  placeholder={t.catalog.imagePlaceholder}
                  value={editingB2B.image || ''}
                  onChange={(e) => setEditingB2B({ ...editingB2B, image: e.target.value })}
                />

                {editingB2B.image && (
                  <div
                    style={{
                      marginTop: '0.6rem',
                      height: 135,
                      borderRadius: 10,
                      overflow: 'hidden',
                      background: '#090c13',
                      position: 'relative',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={editingB2B.image}
                      alt="B2B"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <button
                      type="button"
                      onClick={() => setEditingB2B({ ...editingB2B, image: '' })}
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        background: 'rgba(0,0,0,0.75)',
                        border: 'none',
                        color: '#fff',
                        borderRadius: '6px',
                        padding: '4px 8px',
                        fontSize: '0.72rem',
                      }}
                    >
                      {t.portfolio.removePhoto}
                    </button>
                  </div>
                )}
              </div>

              {/* Descriptions RU / RO / EN */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.b2b.descRu}</label>
                <textarea
                  rows={3}
                  required
                  className={styles.formInput}
                  placeholder={t.b2b.descRuPlaceholder}
                  value={editingB2B.description?.ru || ''}
                  onChange={(e) =>
                    setEditingB2B({
                      ...editingB2B,
                      description: {
                        ru: e.target.value,
                        ro: editingB2B.description?.ro || '',
                        en: editingB2B.description?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.descRo}</label>
                  <textarea
                    rows={3}
                    className={styles.formInput}
                    value={editingB2B.description?.ro || ''}
                    onChange={(e) =>
                      setEditingB2B({
                        ...editingB2B,
                        description: {
                          ru: editingB2B.description?.ru || '',
                          ro: e.target.value,
                          en: editingB2B.description?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.descEn}</label>
                  <textarea
                    rows={3}
                    className={styles.formInput}
                    value={editingB2B.description?.en || ''}
                    onChange={(e) =>
                      setEditingB2B({
                        ...editingB2B,
                        description: {
                          ru: editingB2B.description?.ru || '',
                          ro: editingB2B.description?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              {/* Features RU / RO / EN */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.b2b.featuresRu}</label>
                <textarea
                  rows={3}
                  className={styles.formInput}
                  placeholder={t.b2b.featuresPlaceholder}
                  value={b2bFeaturesDraft.ru}
                  onChange={(e) =>
                    setB2bFeaturesDraft({ ...b2bFeaturesDraft, ru: e.target.value })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.featuresRo}</label>
                  <textarea
                    rows={3}
                    className={styles.formInput}
                    value={b2bFeaturesDraft.ro}
                    onChange={(e) =>
                      setB2bFeaturesDraft({ ...b2bFeaturesDraft, ro: e.target.value })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.b2b.featuresEn}</label>
                  <textarea
                    rows={3}
                    className={styles.formInput}
                    value={b2bFeaturesDraft.en}
                    onChange={(e) =>
                      setB2bFeaturesDraft({ ...b2bFeaturesDraft, en: e.target.value })
                    }
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.1rem' }}>
                <button type="submit" className={styles.primaryBtn}>
                  {t.b2b.saveBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setB2bModalOpen(false)}
                  className={styles.actionBtn}
                >
                  {t.catalog.cancelBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT CLIENT DOSSIER */}
      {clientModalOpen && editingClient && (
        <div className={styles.modalOverlay} onClick={() => setClientModalOpen(false)}>
          <div
            className={styles.modalWindow}
            style={{ maxWidth: '620px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingClient.id ? t.clients.modalTitleEdit : t.clients.modalTitleAdd}
              </h3>
              <button onClick={() => setClientModalOpen(false)} className={styles.modalCloseBtn}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveClient}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.clients.nameLabel}</label>
                  <input
                    type="text"
                    required
                    placeholder={t.clients.namePlaceholder}
                    className={styles.formInput}
                    value={editingClient.name || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, name: e.target.value })}
                  />
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.clients.phoneLabel}</label>
                  <input
                    type="tel"
                    required
                    placeholder={t.clients.phonePlaceholder}
                    className={styles.formInput}
                    value={editingClient.phone || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, phone: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.clients.emailLabel}</label>
                  <input
                    type="email"
                    placeholder={t.clients.emailPlaceholder}
                    className={styles.formInput}
                    value={editingClient.email || ''}
                    onChange={(e) => setEditingClient({ ...editingClient, email: e.target.value })}
                  />
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.clients.eventDateLabel}</label>
                  <input
                    type="date"
                    className={styles.formInput}
                    value={editingClient.eventDate || ''}
                    onChange={(e) =>
                      setEditingClient({ ...editingClient, eventDate: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.clients.eventTypeLabel}</label>
                <input
                  type="text"
                  placeholder={t.clients.eventTypePlaceholder}
                  className={styles.formInput}
                  value={editingClient.eventType || ''}
                  onChange={(e) =>
                    setEditingClient({ ...editingClient, eventType: e.target.value })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.clients.budgetAmountLabel}</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder={t.clients.budgetAmountPlaceholder}
                    className={styles.formInput}
                    value={editingClient.budgetAmount || ''}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        budgetAmount: e.target.value ? Number(e.target.value) : 0,
                      })
                    }
                  />
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.clients.currencyLabel}</label>
                  <div className={styles.currencyToggle} style={{ width: '100%' }}>
                    <button
                      type="button"
                      style={{ flex: 1 }}
                      onClick={() => setEditingClient({ ...editingClient, budgetCurrency: 'EUR' })}
                      className={`${styles.currencyBtn} ${(editingClient.budgetCurrency || 'EUR') === 'EUR' ? styles.activeCurrencyBtn : ''}`}
                    >
                      {t.catalog.currencyEur}
                    </button>
                    <button
                      type="button"
                      style={{ flex: 1 }}
                      onClick={() => setEditingClient({ ...editingClient, budgetCurrency: 'MDL' })}
                      className={`${styles.currencyBtn} ${editingClient.budgetCurrency === 'MDL' ? styles.activeCurrencyBtn : ''}`}
                    >
                      {t.catalog.currencyMdl}
                    </button>
                  </div>
                </div>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.clients.expensesLabel}</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder={t.clients.expensesPlaceholder}
                  className={styles.formInput}
                  value={editingClient.expensesAmount || ''}
                  onChange={(e) =>
                    setEditingClient({
                      ...editingClient,
                      expensesAmount: e.target.value ? Number(e.target.value) : 0,
                    })
                  }
                />
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.clients.statusLabel}</label>
                <select
                  className={styles.formInput}
                  value={editingClient.status || 'lead'}
                  onChange={(e) =>
                    setEditingClient({ ...editingClient, status: e.target.value as any })
                  }
                >
                  <option value="lead">{t.clients.statusOptions.lead}</option>
                  <option value="in_discussion">{t.clients.statusOptions.in_discussion}</option>
                  <option value="contract">{t.clients.statusOptions.contract}</option>
                  <option value="paid">{t.clients.statusOptions.paid}</option>
                  <option value="completed">{t.clients.statusOptions.completed}</option>
                  <option value="archived">{t.clients.statusOptions.archived}</option>
                </select>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.clients.preferencesFieldLabel}</label>
                <textarea
                  rows={2}
                  placeholder={t.clients.preferencesPlaceholder}
                  className={styles.formInput}
                  value={editingClient.preferences || ''}
                  onChange={(e) =>
                    setEditingClient({ ...editingClient, preferences: e.target.value })
                  }
                />
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.clients.notesFieldLabel}</label>
                <textarea
                  rows={3}
                  placeholder={t.clients.notesPlaceholder}
                  className={styles.formInput}
                  value={editingClient.notes || ''}
                  onChange={(e) => setEditingClient({ ...editingClient, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.1rem' }}>
                <button type="submit" className={styles.primaryBtn}>
                  {t.clients.saveBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setClientModalOpen(false)}
                  className={styles.actionBtn}
                >
                  {t.clients.cancelBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT COMBO BUNDLE */}
      {bundleModalOpen && editingBundle && (
        <div className={styles.modalOverlay} onClick={() => setBundleModalOpen(false)}>
          <div
            className={styles.modalWindow}
            style={{ maxWidth: '640px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingBundle.id ? t.bundles.modalTitleEdit : t.bundles.modalTitleAdd}
              </h3>
              <button onClick={() => setBundleModalOpen(false)} className={styles.modalCloseBtn}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveBundle}>
              {/* Universal Auto-Translate Bar */}
              <div className={styles.aiTranslateBar}>
                <span className={styles.aiTranslateHint}>{t.translate.hint}</span>
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={handleTranslateBundleModal}
                  className={styles.aiTranslateBtn}
                >
                  {isTranslating ? (
                    <Loader2 size={14} className={styles.spinIcon} />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>{isTranslating ? t.translate.translating : t.translate.btn}</span>
                </button>
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.bundles.titleRu}</label>
                <input
                  type="text"
                  required
                  placeholder={t.bundles.titleRuPlaceholder}
                  className={styles.formInput}
                  value={editingBundle.title?.ru || ''}
                  onChange={(e) =>
                    setEditingBundle({
                      ...editingBundle,
                      title: {
                        ru: e.target.value,
                        ro: editingBundle.title?.ro || '',
                        en: editingBundle.title?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.bundles.titleRo}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={editingBundle.title?.ro || ''}
                    onChange={(e) =>
                      setEditingBundle({
                        ...editingBundle,
                        title: {
                          ru: editingBundle.title?.ru || '',
                          ro: e.target.value,
                          en: editingBundle.title?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.bundles.titleEn}</label>
                  <input
                    type="text"
                    className={styles.formInput}
                    value={editingBundle.title?.en || ''}
                    onChange={(e) =>
                      setEditingBundle({
                        ...editingBundle,
                        title: {
                          ru: editingBundle.title?.ru || '',
                          ro: editingBundle.title?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.bundles.discountLabel}</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max="90"
                    className={styles.formInput}
                    value={editingBundle.discountPercent ?? 15}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setEditingBundle({
                        ...editingBundle,
                        discountPercent: val,
                        badge: `-${val}% КОМБО`,
                      });
                    }}
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.bundles.badgeLabel}</label>
                  <input
                    type="text"
                    placeholder={t.bundles.badgePlaceholder}
                    className={styles.formInput}
                    value={editingBundle.badge || ''}
                    onChange={(e) =>
                      setEditingBundle({ ...editingBundle, badge: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Select Catalog Items Checklist */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.bundles.selectItemsLabel}</label>
                <div className={styles.bundleCheckGrid}>
                  {(catalog.items || []).map((item) => {
                    const checked = (editingBundle.itemIds || []).includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleToggleBundleItem(item.id)}
                        className={`${styles.bundleCheckItem} ${checked ? styles.bundleCheckItemSelected : ''}`}
                      >
                        <div
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '5px',
                            border: checked ? '1px solid #d4af37' : '1px solid #475569',
                            background: checked ? '#d4af37' : 'transparent',
                            color: '#090b10',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {checked && <Check size={12} />}
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {getLoc(item.title)}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                            {formatPrice(item, lang)}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Bundle Price Preview */}
              {(() => {
                const selected = (editingBundle.itemIds || [])
                  .map((id) => catalog.items.find((it) => it.id === id))
                  .filter(Boolean) as CatalogItem[];
                let origEur = 0;
                let origMdl = 0;
                for (const it of selected) {
                  const p = parsePriceFields(it.price, it.currency, it.priceFrom);
                  if (p.currency === 'MDL') origMdl += p.numericAmount;
                  else origEur += p.numericAmount;
                }
                const pct = Math.max(1, Math.min(90, Number(editingBundle.discountPercent) || 10));
                const isPureMdl = origMdl > 0 && origEur === 0;
                const origPrimary = isPureMdl
                  ? origMdl
                  : Math.round(
                      (origEur + convertCurrencyAmount(origMdl, 'MDL', 'EUR', eurToMdlRate)) * 100
                    ) / 100;
                const discPrimary = isPureMdl
                  ? Math.round(origPrimary * (1 - pct / 100))
                  : Math.round(origPrimary * (1 - pct / 100) * 100) / 100;
                const eqSecondary = isPureMdl
                  ? convertCurrencyAmount(discPrimary, 'MDL', 'EUR', eurToMdlRate)
                  : convertCurrencyAmount(discPrimary, 'EUR', 'MDL', eurToMdlRate);
                const primaryUnit = isPureMdl ? t.dashboard.mdlUnit : '€';
                const secondaryUnit = isPureMdl ? '€' : t.dashboard.mdlUnit;
                return (
                  <div className={styles.pricePreviewBox}>
                    <span>{t.bundles.previewLabel}</span>
                    <span className={styles.pricePreviewBadge}>
                      <span style={{ textDecoration: 'line-through', color: '#64748b', fontWeight: 400 }}>
                        {formatAmountNumber(origPrimary)} {primaryUnit}
                      </span>
                      <span>→ {formatAmountNumber(discPrimary)} {primaryUnit}</span>
                      <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 500 }}>
                        (≈ {formatAmountNumber(eqSecondary)} {secondaryUnit})
                      </span>
                    </span>
                  </div>
                );
              })()}

              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  {lang === 'ro'
                    ? 'Cost de producție pachet (opțional — altfel se sumează costurile boxurilor)'
                    : 'Себестоимость бандла (необязательно — иначе суммируется из боксов)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  className={styles.formInput}
                  placeholder="200"
                  value={editingBundle.cost || ''}
                  onChange={(e) => setEditingBundle({ ...editingBundle, cost: e.target.value })}
                />
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.bundles.descRu}</label>
                <textarea
                  rows={2}
                  className={styles.formInput}
                  value={editingBundle.description?.ru || ''}
                  onChange={(e) =>
                    setEditingBundle({
                      ...editingBundle,
                      description: {
                        ru: e.target.value,
                        ro: editingBundle.description?.ro || '',
                        en: editingBundle.description?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.bundles.descRo}</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    value={editingBundle.description?.ro || ''}
                    onChange={(e) =>
                      setEditingBundle({
                        ...editingBundle,
                        description: {
                          ru: editingBundle.description?.ru || '',
                          ro: e.target.value,
                          en: editingBundle.description?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.bundles.descEn}</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    value={editingBundle.description?.en || ''}
                    onChange={(e) =>
                      setEditingBundle({
                        ...editingBundle,
                        description: {
                          ru: editingBundle.description?.ru || '',
                          ro: editingBundle.description?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.1rem' }}>
                <button type="submit" className={styles.primaryBtn}>
                  {t.bundles.saveBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setBundleModalOpen(false)}
                  className={styles.actionBtn}
                >
                  {t.catalog.cancelBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BROWSER PUSH NOTIFICATIONS (Windows / Android / iOS PWA) */}
      {pushModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setPushModalOpen(false)}>
          <div
            className={styles.modalWindow}
            style={{ maxWidth: '520px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle} style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <BellRing size={19} color="#e5c365" />
                <span>{t.push.modalTitle}</span>
              </h3>
              <button onClick={() => setPushModalOpen(false)} className={styles.modalCloseBtn}>
                <X size={18} />
              </button>
            </div>

            <p style={{ color: '#94a3b8', fontSize: '0.86rem', lineHeight: 1.55, marginBottom: '1.1rem' }}>
              {t.push.modalDesc}
            </p>

            {(isIosDevice || !pushSupported) && (
              <div className={styles.iosPushHint}>
                {isIosDevice && !isStandalonePwa && !pushSupported ? (
                  lang === 'ro' ? (
                    <>
                      📱 <strong>Site-ul este deschis ca filă de browser</strong> (se vede bara cu adresa jos). Pe iPhone notificările funcționează doar dacă:
                      <br />
                      1. Deschideți pagina în <strong>Safari</strong> (nu în Chrome/Telegram).
                      <br />
                      2. Apăsați <strong>Partajare → Adăugare la ecranul principal</strong> și activați neapărat comutatorul <strong>«Deschide ca aplicație web»</strong>.
                      <br />
                      3. Ștergeți iconița veche dacă era salvată fără acel comutator și deschideți din <strong>noua iconiță</strong>.
                    </>
                  ) : (
                    <>
                      📱 <strong>Сейчас страница открыта как обычная вкладка</strong> (внизу видна строка сайта). На iPhone уведомления работают только если:
                      <br />
                      1. Открыть <code>/logadmin</code> именно в <strong>Safari</strong> (не Chrome / Telegram / Instagram).
                      <br />
                      2. Нажать <strong>«Поделиться» → «На экран Домой»</strong> и обязательно проверить, чтобы был <strong>включён</strong> тумблер <strong>«Открывать как веб-приложение»</strong>.
                      <br />
                      3. Если старую иконку добавили без этого тумблера — удалите её и добавьте заново, затем запустите с <strong>новой иконки</strong> на рабочем столе (адресная строка внизу пропадёт).
                    </>
                  )
                ) : (
                  t.push.iosHint
                )}
              </div>
            )}

            {(!pushSupabaseReady || pushStatusNote) && (
              <div
                style={{
                  padding: '0.85rem 1rem',
                  borderRadius: '12px',
                  background: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.38)',
                  color: '#fde68a',
                  fontSize: '0.8rem',
                  lineHeight: 1.5,
                  marginBottom: '1rem',
                }}
              >
                {pushStatusNote ||
                  (lang === 'ro'
                    ? '⚠️ Tabelele push_subscriptions și app_settings nu sunt încă create în Supabase. Executați supabase-schema.sql în Supabase SQL Editor, apoi reactivați notificările.'
                    : '⚠️ Таблицы push_subscriptions и app_settings ещё не созданы в Supabase. Выполните файл supabase-schema.sql в Supabase → SQL Editor, затем переподключите уведомления.')}
              </div>
            )}

            <div className={styles.pushStatusBox}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                {pushEnabled ? (
                  <CheckCircle2 size={20} color="#10b981" />
                ) : pushBlocked ? (
                  <BellOff size={20} color="#ef4444" />
                ) : (
                  <Bell size={20} color="#94a3b8" />
                )}
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#ffffff' }}>
                    {!pushSupported
                      ? t.push.statusUnsupported
                      : pushBlocked
                        ? t.push.statusBlocked
                        : pushEnabled
                          ? t.push.statusOn
                          : t.push.statusOff}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.15rem' }}>
                    {t.push.devicesLabel} <strong>{pushDevicesCount}</strong>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1rem' }}>
              {pushSupported && !pushEnabled && !pushBlocked && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleEnablePush}
                  className={styles.primaryBtn}
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  {pushBusy ? <Loader2 size={16} className={styles.spinIcon} /> : <BellRing size={16} />}
                  <span>{t.push.enableBtn}</span>
                </button>
              )}

              {pushEnabled && (
                <>
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={handleTestPush}
                    className={styles.primaryBtn}
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    {pushBusy ? <Loader2 size={16} className={styles.spinIcon} /> : <Send size={15} />}
                    <span>{t.push.testBtn}</span>
                  </button>

                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={handleDisablePush}
                    className={styles.logoutBtn}
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    <BellOff size={15} />
                    <span>{t.push.disableBtn}</span>
                  </button>
                </>
              )}

              {!pushSupported && (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => syncPushStatus()}
                  className={styles.logoutBtn}
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <RefreshCw size={15} />
                  <span>{lang === 'ro' ? 'Verifică din nou suportul Push' : 'Проверить статус заново'}</span>
                </button>
              )}
            </div>

            {swPushConfirmedAt && (
              <div
                style={{
                  padding: '0.8rem 1rem',
                  borderRadius: '12px',
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.38)',
                  color: '#a7f3d0',
                  fontSize: '0.79rem',
                  lineHeight: 1.5,
                  marginBottom: '0.9rem',
                }}
              >
                {lang === 'ro'
                  ? `✓ Semnalul Push a ajuns în browser la ${swPushConfirmedAt}! Dacă fereastra de sistem Windows nu a apărut în colțul ecranului, verificați în Windows: Setări → Sistem → Notificări → activați pentru Chrome/Edge și opriți modul «Nu deranjați / Asistență pentru concentrare».`
                  : `✓ Сигнал Web Push доставлен в ваш браузер (${swPushConfirmedAt})! Если системное всплывающее окно Windows в углу экрана не появилось — откройте Параметры Windows → Система → Уведомления, включите уведомления для вашего браузера (Chrome/Edge) и выключите режим «Не беспокоить / Фокусировка внимания».`}
              </div>
            )}

            {pushDevices.length > 0 && (
              <div
                style={{
                  marginBottom: '0.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                }}
              >
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {lang === 'ro' ? 'Dispozitive conectate în baza de date:' : 'Все подключённые устройства в базе:'}
                </div>
                {pushDevices.map((dev) => {
                  const testRes = pushTestResults.find((r) => r.id === dev.id);
                  return (
                    <div
                      key={dev.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        padding: '0.55rem 0.75rem',
                        borderRadius: '10px',
                        background: dev.isCurrent ? 'rgba(212, 175, 55, 0.1)' : '#0c1018',
                        border: dev.isCurrent
                          ? '1px solid rgba(212, 175, 55, 0.35)'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        fontSize: '0.8rem',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ color: '#ffffff', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span>{dev.label}</span>
                          {dev.isCurrent && (
                            <span
                              style={{
                                fontSize: '0.66rem',
                                padding: '1px 6px',
                                borderRadius: '999px',
                                background: 'rgba(212, 175, 55, 0.2)',
                                color: '#e5c365',
                              }}
                            >
                              {lang === 'ro' ? 'Acest dispozitiv' : 'Это устройство'}
                            </span>
                          )}
                        </div>
                        {testRes && (
                          <div
                            style={{
                              fontSize: '0.72rem',
                              marginTop: '0.15rem',
                              color: testRes.ok ? '#34d399' : '#f87171',
                            }}
                          >
                            {testRes.ok
                              ? `✓ Доставлено сервером (HTTP ${testRes.statusCode || 201})`
                              : `✕ Ошибка: ${testRes.error || 'failed'}`}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={() => handleRemovePushDevice(dev.endpoint)}
                        className={styles.iconBtnSmall}
                        title={t.catalog.deleteBtn}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT VIDEO & SOCIAL REVIEW */}
      {reviewModalOpen && editingReview && (
        <div className={styles.modalOverlay} onClick={() => setReviewModalOpen(false)}>
          <div
            className={styles.modalWindow}
            style={{ maxWidth: '600px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {editingReview.id
                  ? lang === 'ro'
                    ? 'Editează recenzia'
                    : 'Редактировать отзыв'
                  : lang === 'ro'
                    ? 'Adaugă recenzie din link'
                    : 'Добавить отзыв по ссылке'}
              </h3>
              <button onClick={() => setReviewModalOpen(false)} className={styles.modalCloseBtn}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveReview}>
              {/* Link Input + 1-Click Auto-Extract */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  {lang === 'ro'
                    ? 'Link către postare / video (Instagram, TikTok, YouTube) *'
                    : 'Ссылка на пост / видео (Instagram, TikTok, YouTube) *'}
                </label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <input
                    type="url"
                    required
                    placeholder="https://www.instagram.com/reel/... или https://www.tiktok.com/@..."
                    className={styles.formInput}
                    style={{ flex: 1, minWidth: '220px' }}
                    value={editingReview.postUrl || ''}
                    onChange={(e) =>
                      setEditingReview({ ...editingReview, postUrl: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    disabled={isExtractingReview || !editingReview.postUrl?.trim()}
                    onClick={handleExtractReviewUrl}
                    className={styles.primaryBtn}
                  >
                    {isExtractingReview ? (
                      <Loader2 size={15} className={styles.spinIcon} />
                    ) : (
                      <Sparkles size={15} />
                    )}
                    <span>
                      {isExtractingReview
                        ? lang === 'ro'
                          ? 'Se extrage...'
                          : 'Загрузка...'
                        : lang === 'ro'
                          ? 'Extrage din link'
                          : 'Подтянуть данные'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Universal Auto-Translate Bar */}
              <div className={styles.aiTranslateBar}>
                <span className={styles.aiTranslateHint}>{t.translate.hint}</span>
                <button
                  type="button"
                  disabled={isTranslating}
                  onClick={handleTranslateReviewModal}
                  className={styles.aiTranslateBtn}
                >
                  {isTranslating ? (
                    <Loader2 size={14} className={styles.spinIcon} />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>{isTranslating ? t.translate.translating : t.translate.btnShort}</span>
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>
                    {lang === 'ro' ? 'Nickname autor (@username) *' : 'Никнейм автора (@username) *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="@alina.events"
                    className={styles.formInput}
                    value={editingReview.authorName || ''}
                    onChange={(e) =>
                      setEditingReview({ ...editingReview, authorName: e.target.value })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>
                    {lang === 'ro' ? 'Platformă' : 'Платформа'}
                  </label>
                  <select
                    className={styles.formInput}
                    value={editingReview.platform || 'instagram'}
                    onChange={(e) =>
                      setEditingReview({
                        ...editingReview,
                        platform: e.target.value as ReviewItem['platform'],
                      })
                    }
                  >
                    <option value="instagram">Instagram</option>
                    <option value="tiktok">TikTok</option>
                    <option value="youtube">YouTube</option>
                    <option value="facebook">Facebook</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              {/* Avatar & Cover Preview / Upload */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>
                    {lang === 'ro' ? 'Avatar profil (auto sau încarcă)' : 'Аватарка профиля (авто или файл)'}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {editingReview.authorAvatar && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={editingReview.authorAvatar}
                        alt="avatar"
                        style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                      />
                    )}
                    <input
                      type="text"
                      placeholder="URL / Base64..."
                      className={styles.formInput}
                      value={editingReview.authorAvatar || ''}
                      onChange={(e) =>
                        setEditingReview({ ...editingReview, authorAvatar: e.target.value })
                      }
                    />
                    <label className={styles.actionBtn} style={{ cursor: 'pointer', flexShrink: 0 }}>
                      <Upload size={14} />
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            optimizeFileToBase64(file, (b64) =>
                              setEditingReview((prev) => (prev ? { ...prev, authorAvatar: b64 } : prev))
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>
                    {lang === 'ro' ? 'Copertă video (auto sau încarcă)' : 'Обложка видео (авто или кадр)'}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {editingReview.coverImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={editingReview.coverImage}
                        alt="cover"
                        style={{ width: 36, height: 36, borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }}
                      />
                    )}
                    <input
                      type="text"
                      placeholder="URL / Base64..."
                      className={styles.formInput}
                      value={editingReview.coverImage || ''}
                      onChange={(e) =>
                        setEditingReview({ ...editingReview, coverImage: e.target.value })
                      }
                    />
                    <label className={styles.actionBtn} style={{ cursor: 'pointer', flexShrink: 0 }}>
                      <Upload size={14} />
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            optimizeFileToBase64(file, (b64) =>
                              setEditingReview((prev) => (prev ? { ...prev, coverImage: b64 } : prev))
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Video Caption RU / RO / EN */}
              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  {lang === 'ro' ? 'Descriere video / text recenzie (RU)' : 'Описание видео / текст отзыва (RU)'}
                </label>
                <textarea
                  rows={2}
                  className={styles.formInput}
                  placeholder="Невероятно красивый декор и подарки..."
                  value={editingReview.caption?.ru || ''}
                  onChange={(e) =>
                    setEditingReview({
                      ...editingReview,
                      caption: {
                        ru: e.target.value,
                        ro: editingReview.caption?.ro || '',
                        en: editingReview.caption?.en || '',
                      },
                    })
                  }
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>Română</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    value={editingReview.caption?.ro || ''}
                    onChange={(e) =>
                      setEditingReview({
                        ...editingReview,
                        caption: {
                          ru: editingReview.caption?.ru || '',
                          ro: e.target.value,
                          en: editingReview.caption?.en || '',
                        },
                      })
                    }
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>English</label>
                  <textarea
                    rows={2}
                    className={styles.formInput}
                    value={editingReview.caption?.en || ''}
                    onChange={(e) =>
                      setEditingReview({
                        ...editingReview,
                        caption: {
                          ru: editingReview.caption?.ru || '',
                          ro: editingReview.caption?.ro || '',
                          en: e.target.value,
                        },
                      })
                    }
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.1rem' }}>
                <button type="submit" className={styles.primaryBtn}>
                  {lang === 'ro' ? 'Salvează recenzia' : 'Опубликовать отзыв'}
                </button>
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className={styles.actionBtn}
                >
                  {t.catalog.cancelBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BULK EDIT CATALOG ITEMS */}
      {bulkEditCatalogOpen && selectedCatalogIds.length > 0 && (
        <div className={styles.modalOverlay} onClick={() => setBulkEditCatalogOpen(false)}>
          <div
            className={styles.modalWindow}
            style={{ maxWidth: '520px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {lang === 'ro'
                  ? `Editare în masă (${selectedCatalogIds.length} poziții)`
                  : `Массовое редактирование (${selectedCatalogIds.length} поз.)`}
              </h3>
              <button
                onClick={() => setBulkEditCatalogOpen(false)}
                className={styles.modalCloseBtn}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ color: '#94a3b8', fontSize: '0.84rem', marginBottom: '1.1rem' }}>
              {lang === 'ro'
                ? 'Completați doar câmpurile pe care doriți să le modificați pentru toate pozițiile selectate.'
                : 'Заполните только те поля, которые нужно изменить сразу для всех выбранных товаров.'}
            </p>

            <form onSubmit={handleBulkCatalogEditSubmit}>
              <div className={styles.formField}>
                <label className={styles.formLabel}>{t.catalog.categoryLabel}</label>
                <select
                  className={styles.formInput}
                  value={bulkCatalogForm.categoryId}
                  onChange={(e) =>
                    setBulkCatalogForm({ ...bulkCatalogForm, categoryId: e.target.value })
                  }
                >
                  <option value="">
                    {lang === 'ro' ? '— Nu modifica —' : '— Не менять —'}
                  </option>
                  {catalog.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {getLoc(cat.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.currencyLabel}</label>
                  <select
                    className={styles.formInput}
                    value={bulkCatalogForm.currency}
                    onChange={(e) =>
                      setBulkCatalogForm({
                        ...bulkCatalogForm,
                        currency: e.target.value as '' | Currency,
                      })
                    }
                  >
                    <option value="">
                      {lang === 'ro' ? '— Nu modifica —' : '— Не менять —'}
                    </option>
                    <option value="MDL">MDL ({t.dashboard.mdlUnit})</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>

                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t.catalog.priceFromLabel}</label>
                  <select
                    className={styles.formInput}
                    value={bulkCatalogForm.priceFrom}
                    onChange={(e) =>
                      setBulkCatalogForm({
                        ...bulkCatalogForm,
                        priceFrom: e.target.value as '' | 'true' | 'false',
                      })
                    }
                  >
                    <option value="">
                      {lang === 'ro' ? '— Nu modifica —' : '— Не менять —'}
                    </option>
                    <option value="true">{lang === 'ro' ? 'Da («de la»)' : 'Да («от»)'}</option>
                    <option value="false">
                      {lang === 'ro' ? 'Nu (preț fix)' : 'Нет (точная цена)'}
                    </option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>
                    {lang === 'ro' ? 'Modificare preț' : 'Изменение цены'}
                  </label>
                  <select
                    className={styles.formInput}
                    value={bulkCatalogForm.priceMode}
                    onChange={(e) =>
                      setBulkCatalogForm({
                        ...bulkCatalogForm,
                        priceMode: e.target.value as 'none' | 'percent' | 'fixed',
                      })
                    }
                  >
                    <option value="none">
                      {lang === 'ro' ? '— Nu modifica —' : '— Не менять —'}
                    </option>
                    <option value="percent">
                      {lang === 'ro' ? 'Ajustare cu % (+10 / -10)' : 'Изменить на % (+10 / -10)'}
                    </option>
                    <option value="fixed">
                      {lang === 'ro' ? 'Setează preț fix' : 'Задать одну цену'}
                    </option>
                  </select>
                </div>

                {bulkCatalogForm.priceMode !== 'none' && (
                  <div className={styles.formField}>
                    <label className={styles.formLabel}>
                      {bulkCatalogForm.priceMode === 'percent'
                        ? lang === 'ro'
                          ? 'Procent (ex. 10 sau -15)'
                          : 'Процент (напр. 10 или -15)'
                        : lang === 'ro'
                          ? 'Preț nou'
                          : 'Новая цена'}
                    </label>
                    <input
                      type="number"
                      step="any"
                      className={styles.formInput}
                      placeholder={bulkCatalogForm.priceMode === 'percent' ? '-10' : '350'}
                      value={bulkCatalogForm.priceValue}
                      onChange={(e) =>
                        setBulkCatalogForm({ ...bulkCatalogForm, priceValue: e.target.value })
                      }
                    />
                  </div>
                )}
              </div>

              <div className={styles.formField}>
                <label className={styles.formLabel}>
                  {lang === 'ro'
                    ? 'Cost de producție (lăsați gol pentru a nu modifica)'
                    : 'Себестоимость (оставьте пустым, чтобы не менять)'}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  className={styles.formInput}
                  placeholder="120"
                  value={bulkCatalogForm.costValue}
                  onChange={(e) =>
                    setBulkCatalogForm({ ...bulkCatalogForm, costValue: e.target.value })
                  }
                />
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.1rem' }}>
                <button type="submit" disabled={bulkBusy} className={styles.primaryBtn}>
                  {bulkBusy && <Loader2 size={15} className={styles.spinIcon} />}
                  <span>{lang === 'ro' ? 'Aplică modificările' : 'Применить ко всем'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBulkEditCatalogOpen(false)}
                  className={styles.actionBtn}
                >
                  {t.catalog.cancelBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRMATION MODAL */}
      {confirmState && (
        <div className={styles.modalOverlay} onClick={() => setConfirmState(null)}>
          <div className={styles.confirmDialog} onClick={(e) => e.stopPropagation()}>
            <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#ffffff', marginBottom: '0.5rem' }}>
              {t.confirmModal.title}
            </h4>
            <p style={{ fontSize: '0.88rem', color: '#94a3b8', lineHeight: 1.55, marginBottom: '1.35rem' }}>
              {confirmState.message}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className={styles.actionBtn}
              >
                {t.confirmModal.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmState.onConfirm();
                  setConfirmState(null);
                }}
                className={styles.logoutBtn}
                style={{ background: '#ef4444', color: '#ffffff', borderColor: '#ef4444' }}
              >
                {t.confirmModal.confirm}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TOAST NOTIFICATIONS */}
      {toasts.length > 0 && (
        <div className={styles.toastStack}>
          {toasts.map((item) => (
            <div key={item.id} className={styles.toastItem}>
              <CheckCircle2 size={16} color="#e5c365" />
              <span>{item.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
