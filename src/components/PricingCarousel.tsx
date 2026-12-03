'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  X,
  Loader2,
  CheckCircle2,
  ShoppingBag,
  Check,
  Sparkles,
} from 'lucide-react';
import { CatalogData, CatalogItem } from '@/lib/types';
import {
  formatPrice,
  localizeBundleBadge,
  parsePriceFields,
} from '@/lib/formatPrice';
import { useCart, formatDualCurrencyTotals } from './CartContext';
import styles from './PricingCarousel.module.css';
import modalStyles from './PricesClient.module.css';

interface PricingCarouselProps {
  catalog: CatalogData;
  lang: 'en' | 'ro' | 'ru';
  dict: any;
}

export function PricingCarousel({ catalog, lang, dict }: PricingCarouselProps) {
  const { bundles, addItem, addBundle, isInCart, openCart } = useCart();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [bookingForm, setBookingForm] = useState({
    name: '',
    phone: '',
    date: '',
    notes: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBooked, setIsBooked] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const getLoc = (obj: any): string => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj['ru'] || obj['ro'] || obj['en'] || '';
  };

  const categories = catalog.categories || [];
  const items = (catalog.items || []).filter((item) => item.active !== false);

  const activeBundlesWithItems = (bundles || [])
    .filter((b) => b.active !== false)
    .map((b) => {
      const included = b.itemIds
        .map((id) => items.find((it) => it.id === id))
        .filter(Boolean) as CatalogItem[];
      return { bundle: b, included };
    })
    .filter((entry) => entry.included.length >= 2);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const offset = direction === 'left' ? -380 : 380;
      scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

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
          message: `Заявка с карусели: ${itemTitle} (${displayPrice}). Дата: ${bookingForm.date || 'Не указана'}. Пожелания: ${bookingForm.notes || 'Нет'}`,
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

  const viewAllText =
    {
      ru: 'Смотреть весь прайс и комбо-пакеты',
      ro: 'Vezi toate pachetele și ofertele combo',
      en: 'Explore Full Pricing & Combo Bundles',
    }[lang] || 'Смотреть весь прайс-лист';

  const eyebrowText =
    {
      ru: 'КОЛЛЕКЦИИ & ПРАЙС',
      ro: 'COLECȚII & PREȚURI',
      en: 'COLLECTIONS & PRICING',
    }[lang] || 'КОЛЛЕКЦИИ';

  const headingText =
    {
      ru: 'Пакеты и Цены',
      ro: 'Pachete și Prețuri',
      en: 'Signature Packages & Rates',
    }[lang] || 'Пакеты и Цены';

  const subtitleText =
    {
      ru: 'Прозрачные тарифы на декор, фотозоны и организацию событий под ключ',
      ro: 'Tarife transparente pentru decor, fotozone și organizarea evenimentelor',
      en: 'Transparent rates for luxury decor, photozones, and full event planning',
    }[lang] || 'Прозрачные тарифы';

  const stub = {
    ru: { label: 'Добавить', word: 'в корзину', inLabel: 'В корзине' },
    ro: { label: 'Adaugă', word: 'în coș', inLabel: 'În coș' },
    en: { label: 'Add to', word: 'cart', inLabel: 'In cart' },
  }[lang];

  const comboLabel =
    {
      ru: 'ВЫГОДНОЕ КОМБО',
      ro: 'PACHET COMBO',
      en: 'COMBO BUNDLE',
    }[lang] || 'КОМБО';

  const addComboText =
    {
      ru: 'В корзину со скидкой',
      ro: 'Adaugă combo în coș',
      en: 'Add Bundle to Cart',
    }[lang] || 'В корзину';

  return (
    <section className={styles.carouselSection}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>{eyebrowText}</span>
          <h2 className={styles.title}>{headingText}</h2>
          <p className={styles.subtitle}>{subtitleText}</p>
        </div>

        <div className={styles.navControls}>
          <button
            onClick={() => scroll('left')}
            className={styles.arrowBtn}
            aria-label="Предыдущий слайд"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            onClick={() => scroll('right')}
            className={styles.arrowBtn}
            aria-label="Следующий слайд"
          >
            <ChevronRight size={22} />
          </button>
        </div>
      </div>

      <div className={styles.trackContainer}>
        <div ref={scrollRef} className={styles.track}>
          {/* Featured Combo Bundle Cards First (up to 3 on homepage carousel) */}
          {activeBundlesWithItems.slice(0, 3).map(({ bundle, included }) => {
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
              <div
                key={bundle.id}
                className={styles.card}
                style={{
                  border: '1px solid rgba(159, 125, 27, 0.42)',
                  background:
                    'linear-gradient(145deg, rgba(255,255,255,0.68) 0%, rgba(235,230,214,0.62) 100%)',
                }}
              >
                <div className={styles.imageWrapper}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      included[0]?.image ||
                      '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg'
                    }
                    alt={getLoc(bundle.title)}
                    className={styles.cardImage}
                    loading="lazy"
                  />
                  <span
                    className={styles.badge}
                    style={{
                      background: 'linear-gradient(135deg, #b89225 0%, #9f7d1b 100%)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <Sparkles size={11} />
                    {localizeBundleBadge(bundle.badge, pct, lang)}
                  </span>
                </div>

                <div className={styles.cardContent}>
                  <span className={styles.category} style={{ color: '#9f7d1b' }}>
                    {comboLabel}
                  </span>
                  <h3 className={styles.cardTitle}>{getLoc(bundle.title)}</h3>
                  <div className={styles.price} style={{ marginBottom: '0.8rem' }}>
                    {(origEur > 0 || origMdl > 0) && (
                      <span
                        style={{
                          fontSize: '0.9rem',
                          textDecoration: 'line-through',
                          color: 'var(--silver-dark)',
                          marginRight: '0.5rem',
                          fontWeight: 400,
                        }}
                      >
                        {formatDualCurrencyTotals(origEur, origMdl, lang, false)}
                      </span>
                    )}
                    {formatDualCurrencyTotals(newEur, newMdl, lang, anyFrom)}
                  </div>
                  <p className={styles.desc}>
                    {included.map((it) => getLoc(it.title)).join(' + ')}
                  </p>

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
                            <span>{dict?.orderBtn || 'Забронировать'}</span>
                            <ArrowRight size={14} />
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
                                  <ShoppingBag size={13} />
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
              </div>
            );
          })}

          {/* Individual Service Cards */}
          {items.map((item) => {
            const cat = categories.find((c) => c.id === item.categoryId);
            const titleStr = getLoc(item.title);
            const descStr = getLoc(item.description);
            const inCart = isInCart(item.id);

            return (
              <div key={item.id} className={styles.card}>
                <div className={styles.imageWrapper}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      item.image ||
                      '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg'
                    }
                    alt={titleStr}
                    className={styles.cardImage}
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src =
                        '/photozones/1f4ebfa4-34af-4cbd-8059-3186ce818cb0.jpg';
                    }}
                  />
                  {item.badge && <span className={styles.badge}>{item.badge}</span>}
                </div>

                <div className={styles.cardContent}>
                  {cat && <span className={styles.category}>{getLoc(cat.name)}</span>}
                  <h3 className={styles.cardTitle}>{titleStr}</h3>
                  <div className={styles.price} style={{ marginBottom: '0.8rem' }}>
                    {formatPrice(item, lang)}
                  </div>
                  <p className={styles.desc}>{descStr}</p>

                  <div className={styles.ticketAction}>
                    <div className={styles.ticketBody}>
                      <button
                        type="button"
                        onClick={() => openBooking(item)}
                        className={styles.ticketMain}
                      >
                        <span>{dict?.orderBtn || 'Забронировать'}</span>
                        <ArrowRight size={14} />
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
                            <Check size={14} />
                          ) : (
                            <>
                              <ShoppingBag size={13} />
                              <span>{stub.word}</span>
                            </>
                          )}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className={styles.footerAction}>
        <Link href={`/${lang}/prices`} className={styles.viewAllLink}>
          <span>{viewAllText}</span>
          <ArrowRight size={16} />
        </Link>
      </div>

      {/* Booking Modal */}
      <AnimatePresence>
        {modalOpen && selectedItem && (
          <div
            className={modalStyles.modalOverlay}
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              className={modalStyles.modalContent}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ duration: 0.3 }}
            >
              <button
                className={modalStyles.modalClose}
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
                  <h3 className={modalStyles.modalTitle}>Заявка успешно принята!</h3>
                  <p className={modalStyles.subtitle} style={{ marginTop: '0.5rem' }}>
                    Спасибо! Виктор свяжется с вами в течение 15 минут для подтверждения.
                  </p>
                  <button
                    onClick={() => setModalOpen(false)}
                    className={modalStyles.submitModalBtn}
                    style={{ marginTop: '1.8rem' }}
                  >
                    Закрыть
                  </button>
                </div>
              ) : (
                <>
                  <h3 className={modalStyles.modalTitle}>Бронирование услуги</h3>
                  <div className={modalStyles.modalItemName}>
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
                    <div className={modalStyles.formGroup}>
                      <label className={modalStyles.formLabel}>Ваше имя *</label>
                      <input
                        type="text"
                        required
                        className={modalStyles.formInput}
                        placeholder="Например, Елена"
                        value={bookingForm.name}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, name: e.target.value })
                        }
                      />
                    </div>

                    <div className={modalStyles.formGroup}>
                      <label className={modalStyles.formLabel}>Номер телефона *</label>
                      <input
                        type="tel"
                        required
                        className={modalStyles.formInput}
                        placeholder="+373 69 ..."
                        value={bookingForm.phone}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, phone: e.target.value })
                        }
                      />
                    </div>

                    <div className={modalStyles.formGroup}>
                      <label className={modalStyles.formLabel}>Дата мероприятия</label>
                      <input
                        type="date"
                        className={modalStyles.formInput}
                        value={bookingForm.date}
                        onChange={(e) =>
                          setBookingForm({ ...bookingForm, date: e.target.value })
                        }
                      />
                    </div>

                    <div className={modalStyles.formGroup}>
                      <label className={modalStyles.formLabel}>
                        Пожелания или локация
                      </label>
                      <textarea
                        rows={2}
                        className={modalStyles.formInput}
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
                      className={modalStyles.submitModalBtn}
                    >
                      {isSubmitting && (
                        <Loader2
                          size={18}
                          style={{ animation: 'spin 1s linear infinite' }}
                        />
                      )}
                      {isSubmitting ? 'Отправка...' : 'Подтвердить бронь'}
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
