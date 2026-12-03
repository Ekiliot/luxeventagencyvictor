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
import { useCart } from './CartContext';
import {
  formatAmountNumber,
  formatPrice,
  formatSecondaryEquivalent,
  getCurrencyLabel,
  getFromPrefix,
} from '@/lib/formatPrice';
import styles from './CartDrawer.module.css';

export function CartDrawer() {
  const {
    lang,
    catalogItems,
    bnmRate,
    bnmDate,
    entries,
    totalCount,
    isOpen,
    openCart,
    closeCart,
    updateQty,
    removeItem,
    addBundle,
    clearCart,
    displayCurrency,
    setDisplayCurrency,
    subtotalEur,
    subtotalMdl,
    discountEur,
    discountMdl,
    totalEur,
    totalMdl,
    hasPriceFrom,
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
      bnmLabel: 'Курс НБМ',
      emptyTitle: 'Корзина пока пуста',
      emptySub: 'Добавляйте услуги или выгодные комбо-бандлы из прайс-листа — скидки рассчитаются автоматически.',
      comboApplied: 'Скидка по комбо применена',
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
      bnmLabel: 'Curs BNM',
      emptyTitle: 'Coșul este gol',
      emptySub: 'Adăugați servicii sau pachete combo din lista de prețuri — reducerile se calculează automat.',
      comboApplied: 'Reducere combo aplicată',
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
      bnmLabel: 'BNM Rate',
      emptyTitle: 'Your cart is empty',
      emptySub: 'Add services or combo bundles from our catalog — bundle discounts apply automatically.',
      comboApplied: 'Bundle discount applied',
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

  const fromPrefix = hasPriceFrom ? `${getFromPrefix(lang)} ` : '';
  const primaryTotal =
    displayCurrency === 'EUR'
      ? `${fromPrefix}${formatAmountNumber(totalEur)} €`
      : `${fromPrefix}${formatAmountNumber(totalMdl)} ${getCurrencyLabel('MDL', lang)}`;

  const secondaryTotal =
    displayCurrency === 'EUR'
      ? `≈ ${fromPrefix}${formatAmountNumber(totalMdl)} ${getCurrencyLabel('MDL', lang)}`
      : `≈ ${fromPrefix}${formatAmountNumber(totalEur)} €`;

  const primarySubtotal =
    displayCurrency === 'EUR'
      ? `${formatAmountNumber(subtotalEur)} €`
      : `${formatAmountNumber(subtotalMdl)} ${getCurrencyLabel('MDL', lang)}`;

  const primaryDiscount =
    displayCurrency === 'EUR'
      ? `-${formatAmountNumber(discountEur)} €`
      : `-${formatAmountNumber(discountMdl)} ${getCurrencyLabel('MDL', lang)}`;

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
              .map((ab) => `${ab.bundle.title.ru} (-${ab.bundle.discountPercent}%, -${ab.discountEur} €)`)
              .join(', ')}`
          : '';

      const totalSummary = `Итого: ${hasPriceFrom ? 'от ' : ''}${formatAmountNumber(totalEur)} € (≈ ${formatAmountNumber(totalMdl)} лей по курсу НБМ ${bnmRate})`;

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          service: `Корзина (${totalCount} поз.) — ${formatAmountNumber(totalEur)} €`,
          message: `Заказ из корзины: ${lines.join('; ')}${bundleSummary}. ${totalSummary}. Дата: ${form.date || 'Не указана'}. Пожелания: ${form.notes || 'Нет'}`,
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
              <span className={styles.floatingTotal}>{primaryTotal}</span>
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
                  <div className={styles.bnmPill}>
                    <span>
                      {t.bnmLabel}: 1 € = {bnmRate.toFixed(2)} {getCurrencyLabel('MDL', lang)}
                      {bnmDate ? ` (${bnmDate})` : ''}
                    </span>
                  </div>
                </div>

                <div className={styles.headerRight}>
                  <div className={styles.currencyToggle}>
                    <button
                      type="button"
                      className={`${styles.currBtn} ${displayCurrency === 'EUR' ? styles.currBtnActive : ''}`}
                      onClick={() => setDisplayCurrency('EUR')}
                    >
                      EUR
                    </button>
                    <button
                      type="button"
                      className={`${styles.currBtn} ${displayCurrency === 'MDL' ? styles.currBtnActive : ''}`}
                      onClick={() => setDisplayCurrency('MDL')}
                    >
                      MDL
                    </button>
                  </div>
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
                        const subPrice = formatSecondaryEquivalent(item, bnmRate, lang);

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
                                {subPrice && <span className={styles.itemPriceSub}>{subPrice}</span>}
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
                              -{displayCurrency === 'EUR'
                                ? `${formatAmountNumber(dEur)} €`
                                : `${formatAmountNumber(dMdl)} ${getCurrencyLabel('MDL', lang)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Smart Bundle Upsells */}
                    {suggestedBundles.slice(0, 2).map(({ bundle, missingItems }) => (
                      <div key={bundle.id} className={styles.upsellBox}>
                        <div className={styles.upsellText}>
                          <Gift
                            size={14}
                            style={{ display: 'inline', verticalAlign: '-2px', marginRight: '5px', color: '#9f7d1b' }}
                          />
                          <strong>{t.upsellPrefix}</strong> {getLoc(bundle.title)} —{' '}
                          {missingItems.map((m) => `«${getLoc(m.title)}»`).join(' + ')} (
                          <strong>-{bundle.discountPercent}%</strong>)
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
                    ))}
                  </>
                )}
              </div>

              {/* Footer Totals & Checkout */}
              {entries.length > 0 && checkoutStep !== 'done' && (
                <div className={styles.drawerFooter}>
                  <div className={styles.summaryRow}>
                    <span>{t.subtotal}</span>
                    <span>{primarySubtotal}</span>
                  </div>

                  {discountEur > 0 && (
                    <div className={styles.discountRow}>
                      <span>{t.bundleDiscount}</span>
                      <span>{primaryDiscount}</span>
                    </div>
                  )}

                  <div className={styles.totalRow}>
                    <span className={styles.totalLabel}>{t.total}</span>
                    <div className={styles.totalRight}>
                      <div className={styles.totalPrimary}>{primaryTotal}</div>
                      <div className={styles.totalSecondary}>{secondaryTotal}</div>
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
