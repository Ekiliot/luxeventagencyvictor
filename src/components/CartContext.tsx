'use client';

import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { BundleItem, CatalogItem } from '@/lib/types';
import { formatAmountNumber, getCurrencyLabel, getFromPrefix, parsePriceFields } from '@/lib/formatPrice';

export interface CartEntry {
  itemId: string;
  qty: number;
}

export interface AppliedBundleInfo {
  bundle: BundleItem;
  sets: number;
  discountEur: number;
  discountMdl: number;
}

export interface SuggestedBundleInfo {
  bundle: BundleItem;
  missingItems: CatalogItem[];
  potentialDiscountPercent: number;
}

interface CartContextValue {
  lang: 'en' | 'ro' | 'ru';
  catalogItems: CatalogItem[];
  bundles: BundleItem[];
  entries: CartEntry[];
  totalCount: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (itemId: string, openDrawer?: boolean) => void;
  removeItem: (itemId: string) => void;
  updateQty: (itemId: string, qty: number) => void;
  addBundle: (bundle: BundleItem) => void;
  clearCart: () => void;
  isInCart: (itemId: string) => boolean;
  getItemQty: (itemId: string) => number;
  subtotalDisplay: string;
  discountDisplay: string | null;
  totalDisplay: string;
  hasDiscount: boolean;
  appliedBundles: AppliedBundleInfo[];
  suggestedBundles: SuggestedBundleInfo[];
}

const STORAGE_KEY = 'luxe_event_cart_v1';

const CartContext = createContext<CartContextValue | null>(null);

export function formatDualCurrencyTotals(
  eur: number,
  mdl: number,
  lang: 'en' | 'ro' | 'ru',
  withFromPrefix = false,
  prefixSign = ''
): string {
  const fromStr = withFromPrefix ? `${getFromPrefix(lang)} ` : '';
  const mdlUnit = getCurrencyLabel('MDL', lang);
  const parts: string[] = [];
  if (eur > 0) {
    parts.push(`${prefixSign}${fromStr}${formatAmountNumber(eur)} €`);
  }
  if (mdl > 0) {
    parts.push(`${prefixSign}${fromStr}${formatAmountNumber(mdl)} ${mdlUnit}`);
  }
  if (parts.length === 0) {
    return `0 €`;
  }
  return parts.join(' + ');
}

export function CartProvider({
  children,
  lang,
  initialItems,
  initialBundles,
}: {
  children: React.ReactNode;
  lang: 'en' | 'ro' | 'ru';
  initialItems: CatalogItem[];
  initialBundles: BundleItem[];
}) {
  const [entries, setEntries] = useState<CartEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.entries)) {
          setEntries(
            parsed.entries.filter(
              (e: any) => e && typeof e.itemId === 'string' && Number(e.qty) > 0
            )
          );
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries }));
    } catch {
      // ignore
    }
  }, [entries, hydrated]);

  const activeItems = useMemo(
    () => (initialItems || []).filter((i) => i.active !== false),
    [initialItems]
  );

  const activeBundles = useMemo(
    () =>
      (initialBundles || []).filter(
        (b) => b.active !== false && Array.isArray(b.itemIds) && b.itemIds.length >= 2
      ),
    [initialBundles]
  );

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const toggleCart = useCallback(() => setIsOpen((prev) => !prev), []);

  const addItem = useCallback((itemId: string, openDrawer = false) => {
    setEntries((prev) => {
      const existing = prev.find((e) => e.itemId === itemId);
      if (existing) {
        return prev.map((e) => (e.itemId === itemId ? { ...e, qty: e.qty + 1 } : e));
      }
      return [...prev, { itemId, qty: 1 }];
    });
    if (openDrawer) setIsOpen(true);
  }, []);

  const removeItem = useCallback((itemId: string) => {
    setEntries((prev) => prev.filter((e) => e.itemId !== itemId));
  }, []);

  const updateQty = useCallback((itemId: string, qty: number) => {
    if (qty <= 0) {
      setEntries((prev) => prev.filter((e) => e.itemId !== itemId));
      return;
    }
    setEntries((prev) =>
      prev.map((e) => (e.itemId === itemId ? { ...e, qty } : e))
    );
  }, []);

  const addBundle = useCallback((bundle: BundleItem) => {
    setEntries((prev) => {
      const next = [...prev];
      for (const id of bundle.itemIds) {
        const idx = next.findIndex((e) => e.itemId === id);
        if (idx === -1) {
          next.push({ itemId: id, qty: 1 });
        }
      }
      return next;
    });
    setIsOpen(true);
  }, []);

  const clearCart = useCallback(() => {
    setEntries([]);
  }, []);

  const isInCart = useCallback(
    (itemId: string) => entries.some((e) => e.itemId === itemId && e.qty > 0),
    [entries]
  );

  const getItemQty = useCallback(
    (itemId: string) => entries.find((e) => e.itemId === itemId)?.qty || 0,
    [entries]
  );

  const calculation = useMemo(() => {
    const itemMap = new Map<string, CatalogItem>();
    for (const item of activeItems) {
      itemMap.set(item.id, item);
    }

    let subtotalEur = 0;
    let subtotalMdl = 0;
    let hasPriceFrom = false;
    let totalCount = 0;

    const unitNative = new Map<string, { amount: number; currency: 'EUR' | 'MDL' }>();
    const availableQty = new Map<string, number>();

    for (const entry of entries) {
      const item = itemMap.get(entry.itemId);
      if (!item || entry.qty <= 0) continue;
      totalCount += entry.qty;

      const parsed = parsePriceFields(item.price, item.currency, item.priceFrom);
      if (parsed.priceFrom) hasPriceFrom = true;

      unitNative.set(item.id, { amount: parsed.numericAmount, currency: parsed.currency });
      availableQty.set(item.id, (availableQty.get(item.id) || 0) + entry.qty);

      if (parsed.currency === 'MDL') {
        subtotalMdl += parsed.numericAmount * entry.qty;
      } else {
        subtotalEur += parsed.numericAmount * entry.qty;
      }
    }

    const sortedBundles = [...activeBundles].sort(
      (a, b) => (b.discountPercent || 0) - (a.discountPercent || 0)
    );

    const appliedBundles: AppliedBundleInfo[] = [];
    let discountEur = 0;
    let discountMdl = 0;

    for (const bundle of sortedBundles) {
      const validIds = bundle.itemIds.filter((id) => itemMap.has(id));
      if (validIds.length < 2) continue;

      const sets = Math.min(...validIds.map((id) => availableQty.get(id) || 0));
      if (sets <= 0) continue;

      let singleSetEur = 0;
      let singleSetMdl = 0;
      for (const id of validIds) {
        const up = unitNative.get(id);
        if (up) {
          if (up.currency === 'MDL') singleSetMdl += up.amount;
          else singleSetEur += up.amount;
        }
        availableQty.set(id, (availableQty.get(id) || 0) - sets);
      }

      const pct = Math.max(0, Math.min(90, Number(bundle.discountPercent) || 0)) / 100;
      const bundleDiscEur = Math.round(singleSetEur * sets * pct * 100) / 100;
      const bundleDiscMdl = Math.round(singleSetMdl * sets * pct);

      discountEur += bundleDiscEur;
      discountMdl += bundleDiscMdl;

      appliedBundles.push({
        bundle,
        sets,
        discountEur: bundleDiscEur,
        discountMdl: bundleDiscMdl,
      });
    }

    const cartIdSet = new Set(entries.filter((e) => e.qty > 0).map((e) => e.itemId));
    const suggestedBundles: SuggestedBundleInfo[] = [];
    for (const bundle of sortedBundles) {
      const validIds = bundle.itemIds.filter((id) => itemMap.has(id));
      if (validIds.length < 2) continue;
      const presentCount = validIds.filter((id) => cartIdSet.has(id)).length;
      if (presentCount > 0 && presentCount < validIds.length) {
        const missingItems = validIds
          .filter((id) => !cartIdSet.has(id))
          .map((id) => itemMap.get(id)!)
          .filter(Boolean);
        if (missingItems.length > 0) {
          suggestedBundles.push({
            bundle,
            missingItems,
            potentialDiscountPercent: bundle.discountPercent,
          });
        }
      }
    }

    const totalEur = Math.max(0, Math.round((subtotalEur - discountEur) * 100) / 100);
    const totalMdl = Math.max(0, Math.round(subtotalMdl - discountMdl));
    const hasDiscount = discountEur > 0 || discountMdl > 0;

    return {
      totalCount,
      subtotalDisplay: formatDualCurrencyTotals(subtotalEur, subtotalMdl, lang, false),
      discountDisplay: hasDiscount
        ? formatDualCurrencyTotals(discountEur, discountMdl, lang, false, '-')
        : null,
      totalDisplay: formatDualCurrencyTotals(totalEur, totalMdl, lang, hasPriceFrom),
      hasDiscount,
      appliedBundles,
      suggestedBundles,
    };
  }, [entries, activeItems, activeBundles, lang]);

  const value: CartContextValue = {
    lang,
    catalogItems: activeItems,
    bundles: activeBundles,
    entries,
    totalCount: calculation.totalCount,
    isOpen,
    openCart,
    closeCart,
    toggleCart,
    addItem,
    removeItem,
    updateQty,
    addBundle,
    clearCart,
    isInCart,
    getItemQty,
    subtotalDisplay: calculation.subtotalDisplay,
    discountDisplay: calculation.discountDisplay,
    totalDisplay: calculation.totalDisplay,
    hasDiscount: calculation.hasDiscount,
    appliedBundles: calculation.appliedBundles,
    suggestedBundles: calculation.suggestedBundles,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
