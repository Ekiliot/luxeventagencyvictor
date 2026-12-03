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
  localizeBundleBadge,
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
  const [shuffleSeed, setShuffleSeed] = useState<number>(0);
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Pick a fresh random order & placement on mount and whenever category changes (hydration-safe)
  useEffect(() => {
    setShuffleSeed(Math.floor(Math.random() * 1000000) + 1);
  }, [activeCategory]);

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

  // Mix combo bundles organically into the catalog grid at random, non-sorted positions
  const catalogGridEntries = useMemo(() => {
    type GridEntry =
      | { kind: 'item'; item: CatalogItem }
      | { kind: 'bundle'; entry: (typeof activeBundlesWithItems)[number] };

    const eligibleBundles =
      activeCategory === 'all'
        ? activeBundlesWithItems
        : activeBundlesWithItems.filter(({ included }) =>
            included.some((it) => it.categoryId === activeCategory)
          );

    // Seeded PRNG (deterministic on SSR when seed === 0, truly varied on every client visit)
    let state = shuffleSeed || 1337;
    const nextRand = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };

    // Shuffle bundles so different ones appear in different positions each time
    const shuffledBundles = [...eligibleBundles];
    for (let i = shuffledBundles.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand() * (i + 1));
      [shuffledBundles[i], shuffledBundles[j]] = [shuffledBundles[j], shuffledBundles[i]];
    }

    // Decide how many combos to mix in based on catalog length (about 1 combo per ~3 regular items, max 5)
    const maxCombos = Math.min(
      shuffledBundles.length,
      Math.max(1, Math.min(5, Math.ceil(filteredItems.length / 3)))
    );
    const chosenBundles = shuffledBundles.slice(0, maxCombos);

    const result: GridEntry[] = filteredItems.map((item) => ({ kind: 'item', item }));

    if (chosenBundles.length > 0 && result.length > 0) {
      // Pick distinct random slots spread across the whole list (some near top, some middle, some lower)
      const totalSlots = result.length + 1;
      const bucketSize = Math.max(1, Math.floor(totalSlots / chosenBundles.length));
      const positions: number[] = [];

      for (let b = 0; b < chosenBundles.length; b++) {
        const minPos = b * bucketSize;
        const maxPos = Math.min(totalSlots - 1, (b + 1) * bucketSize - 1);
        const pos = minPos + Math.floor(nextRand() * (Math.max(0, maxPos - minPos) + 1));
        positions.push(pos);
      }

      // Insert from back to front so earlier indices don't shift
      positions
        .map((pos, idx) => ({ pos, bundleEntry: chosenBundles[idx] }))
        .sort((a, b) => b.pos - a.pos)
        .forEach(({ pos, bundleEntry }) => {
          result.splice(pos, 0, { kind: 'bundle', entry: bundleEntry });
        });
    }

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

      {/* Category Tabs */}
      <motion.div
        className={styles.tabsContainer}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
      >
        <button
          type="button"
          onClick={(e) => {
            setActiveCategory('all');
            e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          }}
          className={`${styles.tabBtn} ${activeCategory === 'all' ? styles.activeTab : ''}`}
        >
          <span>{dict.allCategories || 'Все категории'}</span>
          <span style={{ opacity: 0.6, fontSize: '0.74rem' }}>{items.length}</span>
        </button>
        {categories.map((cat) => {
          const catCount = items.filter((i) => i.categoryId === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={(e) => {
                setActiveCategory(cat.id);
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }}
              className={`${styles.tabBtn} ${activeCategory === cat.id ? styles.activeTab : ''}`}
            >
              <span>{getLoc(cat.name)}</span>
              <span style={{ opacity: 0.6, fontSize: '0.74rem' }}>{catCount}</span>
            </button>
          );
        })}
      </motion.div>

      {/* Grid of Minimal Luxury Price Cards + Native 2-Cell Combo Offers */}
      <motion.div
        key={activeCategory}
        className={styles.grid}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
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
                  initial={{ opacity: 0, y: 22, scale: 0.985 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.06 }}
                  transition={{
                    duration: 0.65,
                    delay: Math.min((idx % 3) * 0.06, 0.18),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={styles.inlineDoubleCard}
                >
                  <div
                    className={`${styles.inlineDoubleVisual} ${
                      isTrio ? styles.inlineDoubleVisualThree : styles.inlineDoubleVisualTwo
                    }`}
                  >
                    <span className={styles.inlineDoubleFloatBadge}>
                      <Sparkles size={12} />
                      <span>{localizeBundleBadge(bundle.badge, pct, lang)}</span>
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

                  <div className={styles.cardContent}>
                    <span className={styles.cardCategory}>{eyebrowText}</span>
                    <h3 className={styles.cardTitle}>{getLoc(bundle.title)}</h3>

                    <div className={styles.inlineDoublePriceRow}>
                      <div className={styles.priceTag} style={{ marginBottom: 0 }}>
                        {formatDualCurrencyTotals(newEur, newMdl, lang, anyFrom)}
                      </div>
                      {(origEur > 0 || origMdl > 0) && (
                        <span className={styles.inlineDoubleOldPrice}>
                          {formatDualCurrencyTotals(origEur, origMdl, lang, anyFrom)}
                        </span>
                      )}
                    </div>

                    {getLoc(bundle.description) && (
                      <p className={styles.cardDesc}>{getLoc(bundle.description)}</p>
                    )}

                    <div className={styles.inlineDoubleChips}>
                      {included.map((it) => (
                        <span key={it.id} className={styles.inlineDoubleChip}>
                          + {getLoc(it.title)}
                        </span>
                      ))}
                    </div>

                    {(() => {
                      const bundleInCart = included.every((it) => isInCart(it.id));
                      const bundlePriceLabel = formatDualCurrencyTotals(
                        newEur,
                        newMdl,
                        lang,
                        anyFrom
                      );
                      const syntheticBundleItem: CatalogItem = {
                        id: bundle.id,
                        categoryId: 'bundle',
                        title: bundle.title,
                        description: bundle.description,
                        price: bundlePriceLabel,
                        currency: newMdl > 0 && newEur === 0 ? 'MDL' : 'EUR',
                        priceFrom: anyFrom,
                        image: included[0]?.image || '',
                        features: [],
                        order: bundle.order,
                        active: true,
                      };
                      return (
                        <div className={styles.ticketAction}>
                          <div className={styles.ticketBody}>
                            <button
                              type="button"
                              onClick={() => openBooking(syntheticBundleItem)}
                              className={styles.ticketMain}
                            >
                              <span>{dict.orderBtn || 'Оставить заявку'}</span>
                              <ArrowRight size={16} />
                            </button>

                            <button
                              type="button"
                              onClick={() => (bundleInCart ? openCart() : addBundle(bundle))}
                              className={`${styles.ticketStub} ${bundleInCart ? styles.ticketStubAdded : ''}`}
                              aria-label={bundleInCart ? stub.inLabel : `${stub.label} ${stub.word}`}
                            >
                              <span className={styles.ticketStubLabel}>
                                {bundleInCart ? stub.inLabel : stub.label}
                              </span>
                              <span className={styles.ticketStubWord}>
                                {bundleInCart ? (
                                  <Check size={14} />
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
                      );
                    })()}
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
                initial={{ opacity: 0, y: 22, scale: 0.985 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.06 }}
                transition={{
                  duration: 0.65,
                  delay: Math.min((idx % 3) * 0.06, 0.18),
                  ease: [0.22, 1, 0.36, 1],
                }}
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
