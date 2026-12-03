'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag,
  X,
  Plus,
  Minus,
  Trash2,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Gift,
} from 'lucide-react';
import { useCart, formatDualCurrencyTotals } from './CartContext';
import { formatPrice } from '@/lib/formatPrice';
import styles from './CartDrawer.module.css';

export function CartDrawer() {
  const {
    lang,
    catalogItems,
    entries,
    totalCount,
    isOpen,
    openCart,
    closeCart,
    updateQty,
    removeItem,
    addBundle,
    clearCart,
    subtotalDisplay,
    discountDisplay,
    totalDisplay,
    hasDiscount,
    appliedBundles,
    suggestedBundles,
  } = useCart();

  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'form' | 'done'>('cart');
  const [form, setForm] = useState({ name: '', phone: '', date: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const t = {
    ru: {
      cartPill: 'Корзина',
      title: 'Ваша корзина',
      emptyTitle: 'Корзина пока пуста',
      emptySub: 'Добавляйте услуги или выгодные комбо-бандлы из прайс-листа — скидки рассчитаются автоматически.',
      upsellPrefix: 'Выгодное комбо:',
      upsellAction: 'Добавить комбо со скидкой',
      subtotal: 'Сумма услуг',
      bundleDiscount: 'Скидка за комбо',
      total: 'Итого',
      proceedBtn: 'Оформить заказ',
      backToCart: '← Вернуться к списку услуг',
      namePh: 'Ваше имя *',
      phonePh: 'Номер телефона (+373 ...) *',
      datePh: 'Дата мероприятия',
      notesPh: 'Локация или пожелания...',
      submitOrder: 'Отправить заказ',
      sending: 'Отправка...',
      doneTitle: 'Заказ отправлен!',
      doneSub: 'Мы получили вашу корзину со всеми позициями и свяжемся с вами в ближайшее время.',
      close: 'Закрыть',
    },
    ro: {
      cartPill: 'Coș',
      title: 'Coșul dvs.',
      emptyTitle: 'Coșul este gol',
      emptySub: 'Adăugați servicii sau pachete combo din lista de prețuri — reducerile se calculează automat.',
      upsellPrefix: 'Ofertă combo:',
      upsellAction: 'Adaugă combo cu reducere',
      subtotal: 'Subtotal servicii',
      bundleDiscount: 'Reducere pachet combo',
      total: 'Total estimat',
      proceedBtn: 'Plasează comanda',
      backToCart: '← Înapoi la coș',
      namePh: 'Numele dvs. *',
      phonePh: 'Număr de telefon (+373 ...) *',
      datePh: 'Data evenimentului',
      notesPh: 'Locația sau detalii...',
      submitOrder: 'Trimite comanda',
      sending: 'Se trimite...',
      doneTitle: 'Comandă recepționată!',
      doneSub: 'Am primit coșul dvs. complet și vă vom contacta în cel mai scurt timp.',
      close: 'Închide',
    },
    en: {
      cartPill: 'Cart',
      title: 'Your Selection',
      emptyTitle: 'Your cart is empty',
      emptySub: 'Add services or combo bundles from our catalog — bundle discounts apply automatically.',
      upsellPrefix: 'Combo deal:',
      upsellAction: 'Complete bundle & save',
      subtotal: 'Subtotal',
      bundleDiscount: 'Bundle savings',
      total: 'Estimated Total',
      proceedBtn: 'Proceed to Booking',
      backToCart: '← Back to items',
      namePh: 'Your Name *',
      phonePh: 'Phone Number (+373 ...) *',
      datePh: 'Event Date',
      notesPh: 'Venue or preferences...',
      submitOrder: 'Confirm Order',
      sending: 'Sending...',
      doneTitle: 'Order Received!',
      doneSub: 'We received your selection and bundle details. Our team will contact you shortly.',
      close: 'Close',
    },
  }[lang];

  const getLoc = (obj: any): string => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj['ru'] || obj['ro'] || obj['en'] || '';
  };

  const handleClose = () => {
    closeCart();
    setTimeout(() => {
      if (checkoutStep === 'done') setCheckoutStep('cart');
      setErrorMsg('');
    }, 250);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (entries.length === 0) return;

    setSubmitting(true);
    setErrorMsg('');

    try {
      const lines: string[] = [];
      for (const entry of entries) {
        const item = catalogItems.find((i) => i.id === entry.itemId);
        if (!item) continue;
        const titleRu = item.title.ru || getLoc(item.title);
        lines.push(`${titleRu} ×${entry.qty} (${formatPrice(item, 'ru')})`);
      }

      const bundleSummary =
        appliedBundles.length > 0
          ? ` | Комбо-скидки: ${appliedBundles
              .map(
                (ab) =>
                  `${ab.bundle.title.ru} (-${ab.bundle.discountPercent}%, ${formatDualCurrencyTotals(
                    ab.discountEur,
                    ab.discountMdl,
                    'ru',
                    false,
                    '-'
                  )})`
              )
              .join(', ')}`
          : '';

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          service: `Корзина (${totalCount} поз.) — ${totalDisplay}`,
          message: `Заказ из корзины: ${lines.join('; ')}${bundleSummary}. Итого: ${totalDisplay}. Дата: ${form.date || 'Не указана'}. Пожелания: ${form.notes || 'Нет'}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error');
      }

      clearCart();
      setForm({ name: '', phone: '', date: '', notes: '' });
      setCheckoutStep('done');
    } catch (err: any) {
      setErrorMsg(err.message || 'Ошибка при отправке заказа');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Floating Cart Button (shown whenever cart has items) */}
      <AnimatePresence>
        {totalCount > 0 && !isOpen && (
          <motion.button
            type="button"
            className={styles.floatingCartBtn}
            onClick={() => {
              setCheckoutStep('cart');
              openCart();
            }}
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.9 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className={styles.floatingIconWrap}>
              <ShoppingBag size={20} />
            </div>
            <div className={styles.floatingText}>
              <span className={styles.floatingLabel}>{t.cartPill}</span>
              <span className={styles.floatingTotal}>{totalDisplay}</span>
            </div>
            <span className={styles.floatingBadge}>{totalCount}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Slide-Over Cart Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={handleClose}
          >
            <motion.aside
              className={styles.drawer}
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className={styles.drawerHeader}>
                <div>
                  <h2 className={styles.drawerTitle}>{t.title}</h2>
                </div>

                <div className={styles.headerRight}>
                  <button
                    type="button"
                    className={styles.closeBtn}
                    onClick={handleClose}
                    aria-label="Close cart"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className={styles.drawerBody}>
                {checkoutStep === 'done' ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>
                      <CheckCircle2 size={28} />
                    </div>
                    <div className={styles.emptyTitle}>{t.doneTitle}</div>
                    <p className={styles.emptySub}>{t.doneSub}</p>
                    <button
                      type="button"
                      className={styles.checkoutBtn}
                      style={{ marginTop: '1.5rem' }}
                      onClick={handleClose}
                    >
                      {t.close}
                    </button>
                  </div>
                ) : entries.length === 0 ? (
                  <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>
                      <ShoppingBag size={24} />
                    </div>
                    <div className={styles.emptyTitle}>{t.emptyTitle}</div>
                    <p className={styles.emptySub}>{t.emptySub}</p>
                  </div>
                ) : (
                  <>
                    <div className={styles.itemList}>
                      {entries.map((entry) => {
                        const item = catalogItems.find((i) => i.id === entry.itemId);
                        if (!item) return null;
                        const itemTitle = getLoc(item.title);
                        const mainPrice = formatPrice(item, lang);

                        return (
                          <div key={entry.itemId} className={styles.cartItem}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.image || '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg'}
                              alt={itemTitle}
                              className={styles.itemThumb}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src =
                                  '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg';
                              }}
                            />
                            <div className={styles.itemInfo}>
                              <div className={styles.itemName}>{itemTitle}</div>
                              <div>
                                <span className={styles.itemPriceMain}>{mainPrice}</span>
                              </div>
                            </div>
                            <div className={styles.itemControls}>
                              <button
                                type="button"
                                className={styles.qtyBtn}
                                onClick={() => updateQty(entry.itemId, entry.qty - 1)}
                                aria-label="Decrease"
                              >
                                <Minus size={13} />
                              </button>
                              <span className={styles.qtyVal}>{entry.qty}</span>
                              <button
                                type="button"
                                className={styles.qtyBtn}
                                onClick={() => updateQty(entry.itemId, entry.qty + 1)}
                                aria-label="Increase"
                              >
                                <Plus size={13} />
                              </button>
                              <button
                                type="button"
                                className={styles.removeBtn}
                                onClick={() => removeItem(entry.itemId)}
                                aria-label="Remove"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Applied Bundles */}
                    {appliedBundles.length > 0 && (
                      <div className={styles.appliedBox}>
                        {appliedBundles.map(({ bundle, discountEur: dEur, discountMdl: dMdl }) => (
                          <div key={bundle.id} className={styles.appliedRow}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                              <Sparkles size={15} />
                              {getLoc(bundle.title)} (-{bundle.discountPercent}%)
                            </span>
                            <span>
                              {formatDualCurrencyTotals(dEur, dMdl, lang, false, '-')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Smart Bundle Upsells:
                        - If NO bundle applied yet: at most 1 Double + 1 Triple
                        - If a Triple (3+ items) is already applied: show NO other bundles
                        - If a Double (2 items) is applied: ONLY suggest at most 1 Triple that contains BOTH items of that applied Double */}
                    {(() => {
                      const hasAppliedTriple = appliedBundles.some(
                        (ab) => ab.bundle.itemIds.length >= 3
                      );
                      if (hasAppliedTriple) return null;

                      const pickBest = (list: typeof suggestedBundles) =>
                        [...list].sort((a, b) => {
                          if (a.missingItems.length !== b.missingItems.length) {
                            return a.missingItems.length - b.missingItems.length;
                          }
                          return b.potentialDiscountPercent - a.potentialDiscountPercent;
                        })[0];

                      const appliedDoubles = appliedBundles.filter(
                        (ab) => ab.bundle.itemIds.length === 2
                      );

                      let curated: Array<
                        (typeof suggestedBundles)[number] & { kindLabel: string }
                      > = [];

                      if (appliedDoubles.length > 0) {
                        // Only suggest a Triple bundle that includes BOTH items of an applied Double
                        const matchingTriples = suggestedBundles.filter(
                          (s) =>
                            s.bundle.itemIds.length >= 3 &&
                            appliedDoubles.some((ad) =>
                              ad.bundle.itemIds.every((id) => s.bundle.itemIds.includes(id))
                            )
                        );
                        const bestTripleUpgrade = pickBest(matchingTriples);
                        if (bestTripleUpgrade) {
                          curated = [
                            {
                              ...bestTripleUpgrade,
                              kindLabel: {
                                ru: 'Улучшить до Трио',
                                ro: 'Upgrade la Trio',
                                en: 'Upgrade to Trio',
                              }[lang],
                            },
                          ];
                        }
                      } else {
                        const bestDouble = pickBest(
                          suggestedBundles.filter((s) => s.bundle.itemIds.length === 2)
                        );
                        const bestTriple = pickBest(
                          suggestedBundles.filter((s) => s.bundle.itemIds.length >= 3)
                        );
                        curated = [
                          bestDouble
                            ? {
                                ...bestDouble,
                                kindLabel: {
                                  ru: 'Двойное предложение',
                                  ro: 'Ofertă Duo',
                                  en: 'Double Offer',
                                }[lang],
                              }
                            : null,
                          bestTriple
                            ? {
                                ...bestTriple,
                                kindLabel: {
                                  ru: 'Тройное предложение',
                                  ro: 'Ofertă Trio',
                                  en: 'Triple Offer',
                                }[lang],
                              }
                            : null,
                        ].filter(Boolean) as Array<
                          (typeof suggestedBundles)[number] & { kindLabel: string }
                        >;
                      }

                      if (curated.length === 0) return null;

                      return curated.map(({ bundle, missingItems, kindLabel }) => (
                        <div key={bundle.id} className={styles.upsellBox}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '0.4rem',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.08em',
                                color: '#8c6b11',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                              }}
                            >
                              <Gift size={13} color="#9f7d1b" />
                              {kindLabel}
                            </span>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                padding: '0.15rem 0.5rem',
                                borderRadius: '999px',
                                background: 'linear-gradient(135deg, #b89225 0%, #9f7d1b 100%)',
                                color: '#ffffff',
                              }}
                            >
                              -{bundle.discountPercent}%
                            </span>
                          </div>
                          <div className={styles.upsellText}>
                            <strong>{getLoc(bundle.title)}</strong> —{' '}
                            {missingItems.map((m) => `«${getLoc(m.title)}»`).join(' + ')}
                          </div>
                          <button
                            type="button"
                            className={styles.upsellAddBtn}
                            onClick={() => addBundle(bundle)}
                          >
                            <Plus size={13} />
                            <span>
                              {t.upsellAction} (-{bundle.discountPercent}%)
                            </span>
                          </button>
                        </div>
                      ));
                    })()}
                  </>
                )}
              </div>

              {/* Footer Totals & Checkout */}
              {entries.length > 0 && checkoutStep !== 'done' && (
                <div className={styles.drawerFooter}>
                  <div className={styles.summaryRow}>
                    <span>{t.subtotal}</span>
                    <span>{subtotalDisplay}</span>
                  </div>

                  {hasDiscount && discountDisplay && (
                    <div className={styles.discountRow}>
                      <span>{t.bundleDiscount}</span>
                      <span>{discountDisplay}</span>
                    </div>
                  )}

                  <div className={styles.totalRow}>
                    <span className={styles.totalLabel}>{t.total}</span>
                    <div className={styles.totalRight}>
                      <div className={styles.totalPrimary}>{totalDisplay}</div>
                    </div>
                  </div>

                  {checkoutStep === 'cart' ? (
                    <button
                      type="button"
                      className={styles.checkoutBtn}
                      onClick={() => setCheckoutStep('form')}
                    >
                      <span>{t.proceedBtn}</span>
                      <ArrowRight size={15} />
                    </button>
                  ) : (
                    <form onSubmit={handleSubmitOrder} className={styles.checkoutForm}>
                      {errorMsg && (
                        <div style={{ color: '#dc2626', fontSize: '0.82rem' }}>{errorMsg}</div>
                      )}
                      <input
                        type="text"
                        required
                        className={styles.input}
                        placeholder={t.namePh}
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                      />
                      <input
                        type="tel"
                        required
                        className={styles.input}
                        placeholder={t.phonePh}
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                      <input
                        type="date"
                        className={styles.input}
                        aria-label={t.datePh}
                        value={form.date}
                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                      />
                      <input
                        type="text"
                        className={styles.input}
                        placeholder={t.notesPh}
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className={styles.checkoutBtn}
                      >
                        {submitting && (
                          <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                        )}
                        <span>{submitting ? t.sending : t.submitOrder}</span>
                      </button>
                      <button
                        type="button"
                        className={styles.backLinkBtn}
                        onClick={() => setCheckoutStep('cart')}
                      >
                        {t.backToCart}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
