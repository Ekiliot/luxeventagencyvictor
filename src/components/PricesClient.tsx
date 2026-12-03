'use client';

import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  X,
  ArrowRight,
  Loader2,
  CheckCircle2,
  ShoppingBag,
  Gift,
  Sparkles,
} from 'lucide-react';
import { CatalogData, CatalogItem } from '@/lib/types';
import {
  formatPrice,
  parsePriceFields,
} from '@/lib/formatPrice';
import { useCart, formatDualCurrencyTotals } from './CartContext';
import styles from './PricesClient.module.css';

interface PricesClientProps {
  catalog: CatalogData;
  lang: 'en' | 'ro' | 'ru';
  dict: any;
}

export function PricesClient({ catalog, lang, dict }: PricesClientProps) {
  const {
    bundles,
    addItem,
    addBundle,
    isInCart,
    getItemQty,
    openCart,
  } = useCart();

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [showAllBundles, setShowAllBundles] = useState<boolean>(false);
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Pick a fresh organic placement order on client mount (hydration-safe)
  useEffect(() => {
    setShuffleSeed(Math.floor(Math.random() * 10000) + 1);
  }, []);

  // Booking Form State
  const [bookingForm, setBookingForm] = useState({
    name: '',
    phone: '',
    date: '',
    notes: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBooked, setIsBooked] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const ui = {
    ru: {
      bundlesTitle: 'Выгодные комбо-бандлы',
      bundlesSub: 'Закажите несколько услуг вместе — скидка применится в корзине автоматически',
      addBundleBtn: 'Добавить комбо в корзину',
      addToCart: 'В корзину',
      inCart: 'В корзине',
    },
    ro: {
      bundlesTitle: 'Pachete Combo cu Reducere',
      bundlesSub: 'Comandați serviciile împreună — reducerea se aplică automat în coș',
      addBundleBtn: 'Adaugă combo în coș',
      addToCart: 'În coș',
      inCart: 'În coș',
    },
    en: {
      bundlesTitle: 'Signature Combo Bundles',
      bundlesSub: 'Book paired services together — bundle savings apply automatically in your cart',
      addBundleBtn: 'Add Bundle to Cart',
      addToCart: 'Add to Cart',
      inCart: 'In Cart',
    },
  }[lang];

  const stub = {
    ru: { label: 'Добавить', word: 'в корзину', inLabel: 'В корзине' },
    ro: { label: 'Adaugă', word: 'în coș', inLabel: 'În coș' },
    en: { label: 'Add to', word: 'cart', inLabel: 'In cart' },
  }[lang];

  const getLoc = (obj: any): string => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj['ru'] || obj['ro'] || obj['en'] || '';
  };

  const categories = catalog.categories || [];
  const items = (catalog.items || []).filter((item) => item.active !== false);

  const filteredItems =
    activeCategory === 'all'
      ? items
      : items.filter((item) => item.categoryId === activeCategory);

  const activeBundlesWithItems = useMemo(
    () =>
      (bundles || [])
        .filter((b) => b.active !== false)
        .map((b) => {
          const included = b.itemIds
            .map((id) => items.find((it) => it.id === id))
            .filter(Boolean) as CatalogItem[];
          return { bundle: b, included };
        })
        .filter((entry) => entry.included.length >= 2),
    [bundles, items]
  );

  // Interleave aesthetic double-width spotlight bundle cards at organic spots inside the catalog grid
  const catalogGridEntries = useMemo(() => {
    type GridEntry =
      | { kind: 'item'; item: CatalogItem }
      | { kind: 'bundle'; entry: (typeof activeBundlesWithItems)[number] };

    const result: GridEntry[] = [];
    const eligibleBundles =
      activeCategory === 'all'
        ? activeBundlesWithItems
        : activeBundlesWithItems.filter(({ included }) =>
            included.some((it) => it.categoryId === activeCategory)
          );

    // Pick a varied subset using shuffleSeed (deterministic on SSR when seed === 0, randomized on client)
    const pool = [...eligibleBundles];
    if (shuffleSeed > 0 && pool.length > 1) {
      let s = shuffleSeed;
      for (let i = pool.length - 1; i > 0; i--) {
        s = (s * 1664525 + 1013904223) % 4294967296;
        const j = s % (i + 1);
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    }

    // Insert a double-width bundle card after ~2nd, ~6th, ~10th regular item (varied slightly by seed)
    const offset = shuffleSeed > 0 ? shuffleSeed % 2 : 0;
    const insertAfterIndices = new Set<number>([1 + offset, 5 + offset, 9 + offset]);
    let bundleCursor = 0;

    filteredItems.forEach((item, index) => {
      result.push({ kind: 'item', item });
      if (insertAfterIndices.has(index) && bundleCursor < pool.length && bundleCursor < 3) {
        result.push({ kind: 'bundle', entry: pool[bundleCursor] });
        bundleCursor += 1;
      }
    });

    return result;
  }, [filteredItems, activeBundlesWithItems, activeCategory, shuffleSeed]);

  const openBooking = (item: CatalogItem) => {
    setSelectedItem(item);
    setIsBooked(false);
    setErrorMsg('');
    setBookingForm({ name: '', phone: '', date: '', notes: '' });
    setModalOpen(true);
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const itemTitle = getLoc(selectedItem.title);
      const displayPrice = formatPrice(selectedItem, lang);
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: bookingForm.name,
          phone: bookingForm.phone,
          message: `Бронирование: ${itemTitle} (${displayPrice}). Дата: ${bookingForm.date || 'Не указана'}. Пожелания: ${bookingForm.notes || 'Нет'}`,
          service: `${itemTitle} (${displayPrice})`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Ошибка при отправке');
      }

      setIsBooked(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Произошла ошибка, попробуйте еще раз');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className={styles.pricesSection}>
      {/* Header */}
      <motion.div
        className={styles.header}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className={styles.eyebrow}>LUXE COLLECTIONS</div>
        <h1 className={styles.title}>{dict.title || 'Прайс-лист & Коллекции'}</h1>
        <p className={styles.subtitle}>
          {dict.subtitle ||
            'Прозрачные цены на декор, фотозоны и организацию ваших главных событий'}
        </p>
      </motion.div>

      {/* Combo Bundles Showcase */}
      {activeBundlesWithItems.length > 0 && (
        <motion.div
          className={styles.bundlesSection}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
        >
          <div className={styles.bundlesHeader}>
            <h2 className={styles.bundlesTitle}>
              <Gift size={22} color="#9f7d1b" />
              <span>{ui.bundlesTitle}</span>
            </h2>
            <span className={styles.bundlesSub}>{ui.bundlesSub}</span>
          </div>

          <div className={styles.bundlesGrid}>
            {(showAllBundles
              ? activeBundlesWithItems
              : activeBundlesWithItems.slice(0, 4)
            ).map(({ bundle, included }) => {
              let origEur = 0;
              let origMdl = 0;
              let anyFrom = false;
              for (const it of included) {
                const parsed = parsePriceFields(it.price, it.currency, it.priceFrom);
                if (parsed.priceFrom) anyFrom = true;
                if (parsed.currency === 'MDL') origMdl += parsed.numericAmount;
                else origEur += parsed.numericAmount;
              }
              const pct = Math.max(1, Math.min(90, Number(bundle.discountPercent) || 10));
              const newEur = Math.round(origEur * (1 - pct / 100) * 100) / 100;
              const newMdl = Math.round(origMdl * (1 - pct / 100));

              return (
                <div key={bundle.id} className={styles.bundleCard}>
                  <div className={styles.bundleTopRow}>
                    <span className={styles.bundleDiscountPill}>
                      <Sparkles size={12} />
                      <span>{bundle.badge || `-${pct}%`}</span>
                    </span>
                    <div className={styles.bundleThumbs}>
                      {included.map((it) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={it.id}
                          src={
                            it.image ||
                            '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg'
                          }
                          alt={getLoc(it.title)}
                          className={styles.bundleThumbImg}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src =
                              '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg';
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <h3 className={styles.bundleCardTitle}>{getLoc(bundle.title)}</h3>
                  {getLoc(bundle.description) && (
                    <p className={styles.bundleCardDesc}>{getLoc(bundle.description)}</p>
                  )}

                  <div className={styles.bundleIncludedList}>
                    {included.map((it) => (
                      <span key={it.id} className={styles.bundleIncludedChip}>
                        + {getLoc(it.title)}
                      </span>
                    ))}
                  </div>

                  <div className={styles.bundlePriceRow}>
                    <div>
                      {(origEur > 0 || origMdl > 0) && (
                        <div className={styles.bundleOldPrice}>
                          {formatDualCurrencyTotals(origEur, origMdl, lang, anyFrom)}
                        </div>
                      )}
                      <div className={styles.bundleNewPrice}>
                        {formatDualCurrencyTotals(newEur, newMdl, lang, anyFrom)}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={styles.bundleAddBtn}
                      onClick={() => addBundle(bundle)}
                    >
                      <ShoppingBag size={15} />
                      <span>{ui.addBundleBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {activeBundlesWithItems.length > 4 && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1.6rem' }}>
              <button
                type="button"
                onClick={() => setShowAllBundles((prev) => !prev)}
                className={styles.tabBtn}
                style={{ padding: '0.75rem 1.8rem', fontWeight: 600 }}
              >
                {showAllBundles
                  ? ({ ru: 'Свернуть комбо-наборы', ro: 'Restrânge pachetele', en: 'Show fewer bundles' }[lang])
                  : ({
                      ru: `Показать все комбо-наборы (${activeBundlesWithItems.length})`,
                      ro: `Vezi toate pachetele combo (${activeBundlesWithItems.length})`,
                      en: `Show all combo bundles (${activeBundlesWithItems.length})`,
                    }[lang])}
              </button>
            </div>
          )}
        </motion.div>
      )}

      {/* Category Tabs */}
      <motion.div
        className={styles.tabsContainer}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.15 }}
      >
        <button
          onClick={() => setActiveCategory('all')}
          className={`${styles.tabBtn} ${activeCategory === 'all' ? styles.activeTab : ''}`}
        >
          {dict.allCategories || 'Все категории'}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id)}
            className={`${styles.tabBtn} ${activeCategory === cat.id ? styles.activeTab : ''}`}
          >
            {getLoc(cat.name)}
          </button>
        ))}
      </motion.div>

      {/* Grid of Minimal Luxury Price Cards + Aesthetic Inline Double-Width Value Offers */}
      <motion.div className={styles.grid} layout transition={{ duration: 0.4 }}>
        <AnimatePresence>
          {catalogGridEntries.map((gridEntry, idx) => {
            if (gridEntry.kind === 'bundle') {
              const { bundle, included } = gridEntry.entry;
              let origEur = 0;
              let origMdl = 0;
              let anyFrom = false;
              for (const it of included) {
                const parsed = parsePriceFields(it.price, it.currency, it.priceFrom);
                if (parsed.priceFrom) anyFrom = true;
                if (parsed.currency === 'MDL') origMdl += parsed.numericAmount;
                else origEur += parsed.numericAmount;
              }
              const pct = Math.max(1, Math.min(90, Number(bundle.discountPercent) || 10));
              const newEur = Math.round(origEur * (1 - pct / 100) * 100) / 100;
              const newMdl = Math.round(origMdl * (1 - pct / 100));
              const isTrio = included.length >= 3;
              const eyebrowText = isTrio
                ? ({
                    ru: 'Выгодное предложение · Трио',
                    ro: 'Ofertă Specială · Trio',
                    en: 'Special Value Offer · Trio',
                  }[lang])
                : ({
                    ru: 'Выгодное предложение · Дуэт',
                    ro: 'Ofertă Specială · Duo',
                    en: 'Special Value Offer · Duo',
                  }[lang]);

              return (
                <motion.div
                  key={`inline_${bundle.id}_${idx}`}
                  layout
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.5, delay: Math.min(idx * 0.03, 0.25) }}
                  className={styles.inlineDoubleCard}
                >
                  <div
                    className={`${styles.inlineDoubleVisual} ${
                      isTrio ? styles.inlineDoubleVisualThree : styles.inlineDoubleVisualTwo
                    }`}
                  >
                    <span className={styles.inlineDoubleFloatBadge}>
                      <Sparkles size={12} />
                      <span>{bundle.badge || `-${pct}%`}</span>
                    </span>

                    {included.slice(0, 3).map((it) => (
                      <div key={it.id} className={styles.inlineDoublePhotoWrap}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={
                            it.image ||
                            '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg'
                          }
                          alt={getLoc(it.title)}
                          className={styles.inlineDoublePhoto}
                          loading="lazy"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src =
                              '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg';
                          }}
                        />
                      </div>
                    ))}

                    {!isTrio && (
                      <span className={styles.inlineDoublePlus} aria-hidden="true">
                        +
                      </span>
                    )}
                  </div>

                  <div className={styles.inlineDoubleBody}>
                    <span className={styles.inlineDoubleEyebrow}>{eyebrowText}</span>
                    <h3 className={styles.inlineDoubleTitle}>{getLoc(bundle.title)}</h3>
                    {getLoc(bundle.description) && (
                      <p className={styles.inlineDoubleDesc}>{getLoc(bundle.description)}</p>
                    )}

                    <div className={styles.bundleIncludedList}>
                      {included.map((it) => (
                        <span key={it.id} className={styles.bundleIncludedChip}>
                          + {getLoc(it.title)}
                        </span>
                      ))}
                    </div>

                    <div className={styles.inlineDoubleFooter}>
                      <div>
                        {(origEur > 0 || origMdl > 0) && (
                          <div className={styles.bundleOldPrice}>
                            {formatDualCurrencyTotals(origEur, origMdl, lang, anyFrom)}
                          </div>
                        )}
                        <div className={styles.bundleNewPrice}>
                          {formatDualCurrencyTotals(newEur, newMdl, lang, anyFrom)}
                        </div>
                      </div>

                      <button
                        type="button"
                        className={styles.bundleAddBtn}
                        onClick={() => addBundle(bundle)}
                      >
                        <ShoppingBag size={15} />
                        <span>{ui.addBundleBtn}</span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            }

            const item = gridEntry.item;
            const category = categories.find((c) => c.id === item.categoryId);
            const categoryName = category ? getLoc(category.name) : '';
            const title = getLoc(item.title);
            const desc = getLoc(item.description);
            const inCart = isInCart(item.id);
            const qty = getItemQty(item.id);

            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.5, delay: Math.min(idx * 0.03, 0.25) }}
                className={styles.card}
              >
                <div className={styles.imageWrapper}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      item.image ||
                      '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg'
                    }
                    alt={title}
                    className={styles.cardImage}
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src =
                        '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg';
                    }}
                  />
                  {item.badge && <span className={styles.itemBadge}>{item.badge}</span>}
                </div>

                <div className={styles.cardContent}>
                  {categoryName && (
                    <span className={styles.cardCategory}>{categoryName}</span>
                  )}
                  <h3 className={styles.cardTitle}>{title}</h3>
                  <div className={styles.priceTag} style={{ marginBottom: '1rem' }}>
                    {formatPrice(item, lang)}
                  </div>
                  <p className={styles.cardDesc}>{desc}</p>

                  {item.features && item.features.length > 0 && (
                    <ul className={styles.featuresList}>
                      {item.features.map((feat, fIdx) => (
                        <li key={fIdx} className={styles.featureItem}>
                          <Check size={15} className={styles.featureIcon} />
                          <span>{getLoc(feat)}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className={styles.ticketAction}>
                    <div className={styles.ticketBody}>
                      <button
                        type="button"
                        onClick={() => openBooking(item)}
                        className={styles.ticketMain}
                      >
                        <span>{dict.orderBtn || 'Оставить заявку'}</span>
                        <ArrowRight size={16} />
                      </button>

                      <button
                        type="button"
                        onClick={() => (inCart ? openCart() : addItem(item.id, false))}
                        className={`${styles.ticketStub} ${inCart ? styles.ticketStubAdded : ''}`}
                        aria-label={inCart ? stub.inLabel : `${stub.label} ${stub.word}`}
                      >
                        <span className={styles.ticketStubLabel}>
                          {inCart ? stub.inLabel : stub.label}
                        </span>
                        <span className={styles.ticketStubWord}>
                          {inCart ? (
                            <>
                              <Check size={14} />
                              <span>×{qty}</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag size={14} />
                              <span>{stub.word}</span>
                            </>
                          )}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </motion.div>

      {/* Booking Modal */}
      <AnimatePresence>
        {modalOpen && selectedItem && (
          <div className={styles.modalOverlay} onClick={() => setModalOpen(false)}>
            <motion.div
              className={styles.modalContent}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.3 }}
            >
              <button
                className={styles.modalClose}
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>

              {isBooked ? (
                <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem' }}>
                  <CheckCircle2
                    size={52}
                    color="#0d0d0f"
                    style={{ margin: '0 auto 1.2rem' }}
                  />
                  <h3 className={styles.modalTitle}>
                    {dict.successTitle || 'Заявка успешно принята!'}
                  </h3>
                  <p className={styles.subtitle} style={{ marginTop: '0.5rem' }}>
                    {dict.successDesc ||
                      'Спасибо! Виктор свяжется с вами в течение 15 минут.'}
                  </p>
                  <button
                    onClick={() => setModalOpen(false)}
                    className={styles.submitModalBtn}
                    style={{ marginTop: '1.8rem' }}
                  >
                    Закрыть
                  </button>
                </div>
              ) : (
                <>
                  <h3 className={styles.modalTitle}>
                    {dict.modalTitle || 'Бронирование услуги'}
                  </h3>
                  <div className={styles.modalItemName}>
                    {getLoc(selectedItem.title)} — {formatPrice(selectedItem, lang)}
                  </div>

                  {errorMsg && (
                    <div
                      style={{
                        color: '#ef4444',
                        marginBottom: '1rem',
                        fontSize: '0.88rem',
                      }}
                    >
                      {errorMsg}
                    </div>
                  )}

                  <form onSubmit={handleBookingSubmit}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>
                        {dict.namePlaceholder || 'Ваше имя *'}
                      </label>
                      <input
                        type="text"
                        required
                        className={styles.formInput}
                        placeholder="Например, Анна"
                        value={bookingForm.name}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, name: e.target.value })
                        }
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>
                        {dict.phonePlaceholder || 'Номер телефона *'}
                      </label>
                      <input
                        type="tel"
                        required
                        className={styles.formInput}
                        placeholder="+373 69 ..."
                        value={bookingForm.phone}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, phone: e.target.value })
                        }
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>
                        {dict.datePlaceholder || 'Дата мероприятия'}
                      </label>
                      <input
                        type="date"
                        className={styles.formInput}
                        value={bookingForm.date}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, date: e.target.value })
                        }
                      />
                    </div>

                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>Пожелания или локация</label>
                      <textarea
                        rows={2}
                        className={styles.formInput}
                        placeholder="Дополнительные детали..."
                        value={bookingForm.notes}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, notes: e.target.value })
                        }
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={styles.submitModalBtn}
                    >
                      {isSubmitting && (
                        <Loader2
                          size={18}
                          style={{ animation: 'spin 1s linear infinite' }}
                        />
                      )}
                      {isSubmitting
                        ? 'Отправка...'
                        : dict.sendBtn || 'Подтвердить бронь'}
                    </button>
                  </form>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
