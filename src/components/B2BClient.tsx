'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ArrowRight, X, Loader2, CheckCircle2 } from 'lucide-react';
import { B2BItem } from '@/lib/types';
import { formatPrice, formatSecondaryEquivalent } from '@/lib/formatPrice';
import { useCart } from './CartContext';
import styles from './B2BClient.module.css';
import modalStyles from './PricesClient.module.css';

interface B2BClientProps {
  items: B2BItem[];
  lang: 'en' | 'ro' | 'ru';
}

export function B2BClient({ items, lang }: B2BClientProps) {
  const { bnmRate } = useCart();
  const [selectedItem, setSelectedItem] = useState<B2BItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    company: '',
    phone: '',
    email: '',
    notes: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const getLoc = (obj: any): string => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj['ru'] || obj['ro'] || obj['en'] || '';
  };

  const ui = {
    ru: {
      eyebrow: 'LUXE FOR BUSINESS · B2B',
      title: 'Решения для бизнеса и партнёров',
      subtitle:
        'Корпоративный декор, сезонное оформление ресторанов и отелей, брендированные инсталляции и партнёрские программы с работой по договору.',
      inquireBtn: 'Запросить предложение',
      generalCtaTitle: 'Индивидуальный B2B-запрос или тендер?',
      generalCtaSub:
        'Оставьте контакты вашей компании — подготовим смету, презентацию и 3D-концепт под ваш бренд и бюджет.',
      generalCtaBtn: 'Обсудить сотрудничество',
      customTerms: 'Индивидуальные условия',
      modalTitle: 'Запрос коммерческого предложения',
      companyLabel: 'Компания / Ваше имя *',
      companyPlaceholder: 'Название компании или имя',
      phoneLabel: 'Контактный телефон *',
      phonePlaceholder: '+373 60 ...',
      emailLabel: 'Корпоративный Email',
      emailPlaceholder: 'office@company.md',
      notesLabel: 'Задача, локация или даты',
      notesPlaceholder: 'Кратко опишите формат проекта или сотрудничества...',
      sendBtn: 'Отправить запрос',
      sending: 'Отправка...',
      successTitle: 'Запрос принят!',
      successDesc: 'Наш B2B-менеджер свяжется с вами в ближайшее время с предложением.',
      closeBtn: 'Закрыть',
    },
    ro: {
      eyebrow: 'LUXE FOR BUSINESS · B2B',
      title: 'Soluții pentru Business și Parteneri',
      subtitle:
        'Decor corporativ, amenajări sezoniere pentru restaurante și hoteluri, instalații de brand și programe de parteneriat pe bază de contract.',
      inquireBtn: 'Solicită ofertă',
      generalCtaTitle: 'Proiect B2B personalizat sau licitație?',
      generalCtaSub:
        'Lăsați datele companiei dvs. — vom pregăti devizul, prezentarea și conceptul 3D adaptat brandului și bugetului dvs.',
      generalCtaBtn: 'Discută colaborarea',
      customTerms: 'Condiții individuale',
      modalTitle: 'Solicitare ofertă comercială B2B',
      companyLabel: 'Companie / Numele dvs. *',
      companyPlaceholder: 'Denumirea companiei sau numele',
      phoneLabel: 'Telefon de contact *',
      phonePlaceholder: '+373 60 ...',
      emailLabel: 'Email corporativ',
      emailPlaceholder: 'office@company.md',
      notesLabel: 'Detalii proiect, locație sau perioadă',
      notesPlaceholder: 'Descrieți pe scurt formatul proiectului sau colaborării...',
      sendBtn: 'Trimite solicitarea',
      sending: 'Se trimite...',
      successTitle: 'Solicitare recepționată!',
      successDesc: 'Managerul nostru B2B vă va contacta în curând cu o propunere personalizată.',
      closeBtn: 'Închide',
    },
    en: {
      eyebrow: 'LUXE FOR BUSINESS · B2B',
      title: 'Corporate & B2B Solutions',
      subtitle:
        'Corporate event styling, seasonal HoReCa & retail installations, custom brand activations, and agency partnership programs.',
      inquireBtn: 'Request Proposal',
      generalCtaTitle: 'Custom B2B Brief or Retainer?',
      generalCtaSub:
        'Share your company details — our team will prepare a tailored estimate, deck, and 3D concept aligned with your brand.',
      generalCtaBtn: 'Start B2B Inquiry',
      customTerms: 'Bespoke Terms',
      modalTitle: 'Request B2B Proposal',
      companyLabel: 'Company / Contact Name *',
      companyPlaceholder: 'Company or your name',
      phoneLabel: 'Phone Number *',
      phonePlaceholder: '+373 60 ...',
      emailLabel: 'Business Email',
      emailPlaceholder: 'office@company.com',
      notesLabel: 'Project brief, venue, or dates',
      notesPlaceholder: 'Briefly describe your project or partnership inquiry...',
      sendBtn: 'Submit Inquiry',
      sending: 'Sending...',
      successTitle: 'Proposal Request Received!',
      successDesc: 'Our B2B account manager will get back to you shortly.',
      closeBtn: 'Close',
    },
  }[lang];

  const activeItems = (items || []).filter((item) => item.active !== false);

  const openInquiry = (item: B2BItem | null) => {
    setSelectedItem(item);
    setIsSent(false);
    setErrorMsg('');
    setForm({ company: '', phone: '', email: '', notes: '' });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const topicTitle = selectedItem ? getLoc(selectedItem.title) : 'Общий B2B запрос';
      const priceInfo =
        selectedItem && selectedItem.price
          ? ` (${formatPrice(
              {
                price: selectedItem.price,
                currency: selectedItem.currency,
                priceFrom: selectedItem.priceFrom,
              },
              lang
            )})`
          : '';

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.company,
          phone: form.phone,
          email: form.email,
          service: `B2B: ${topicTitle}${priceInfo}`,
          message: `B2B запрос: ${topicTitle}${priceInfo}. Описание: ${form.notes || '—'}`,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error');
      }
      setIsSent(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Ошибка при отправке');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className={styles.b2bSection}>
      {/* Header */}
      <motion.div
        className={styles.header}
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className={styles.eyebrow}>{ui.eyebrow}</div>
        <h1 className={styles.title}>{ui.title}</h1>
        <p className={styles.subtitle}>{ui.subtitle}</p>
      </motion.div>

      {/* B2B Editorial Publications List */}
      <div className={styles.cardsStack}>
        {activeItems.map((item, idx) => {
          const title = getLoc(item.title);
          const subtitle = getLoc(item.subtitle);
          const desc = getLoc(item.description);
          const hasImage = Boolean(item.image);
          const hasPrice = Boolean(item.price && String(item.price).trim());

          return (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.55, delay: idx * 0.05 }}
              className={`${styles.b2bCard} ${!hasImage ? styles.b2bCardFull : ''}`}
            >
              {hasImage && (
                <div className={styles.imageCol}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt={title}
                    className={styles.cardImg}
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = '/events.png';
                    }}
                  />
                  {subtitle && <span className={styles.imageBadge}>{subtitle}</span>}
                </div>
              )}

              <div className={styles.contentCol}>
                {(!hasImage && subtitle) && (
                  <span className={styles.textEyebrow}>{subtitle}</span>
                )}
                <h2 className={styles.cardTitle}>{title}</h2>

                <div className={styles.rateTag}>
                  {hasPrice ? (
                    <>
                      <span>
                        {formatPrice(
                          {
                            price: item.price!,
                            currency: item.currency,
                            priceFrom: item.priceFrom,
                          },
                          lang
                        )}
                      </span>
                      {(() => {
                        const eq = formatSecondaryEquivalent(
                          {
                            price: item.price!,
                            currency: item.currency,
                            priceFrom: item.priceFrom,
                          },
                          bnmRate,
                          lang
                        );
                        return eq ? (
                          <span style={{ fontSize: '0.82rem', fontWeight: 400, opacity: 0.72, marginLeft: '0.55rem', fontFamily: 'Inter, sans-serif' }}>
                            ({eq})
                          </span>
                        ) : null;
                      })()}
                    </>
                  ) : (
                    ui.customTerms
                  )}
                </div>

                <p className={styles.cardDesc}>{desc}</p>

                {item.features && item.features.length > 0 && (
                  <ul className={styles.featuresList}>
                    {item.features.map((feat, fIdx) => (
                      <li key={fIdx} className={styles.featureItem}>
                        <Check size={16} className={styles.featureIcon} />
                        <span>{getLoc(feat)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className={styles.cardFooter}>
                  <button
                    type="button"
                    onClick={() => openInquiry(item)}
                    className={styles.inquireBtn}
                  >
                    <span>{ui.inquireBtn}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* B2B Proposal Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className={modalStyles.modalOverlay} onClick={() => setModalOpen(false)}>
            <motion.div
              className={modalStyles.modalContent}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 18 }}
              transition={{ duration: 0.25 }}
            >
              <button
                type="button"
                className={modalStyles.modalClose}
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>

              {isSent ? (
                <div style={{ textAlign: 'center', padding: '1.5rem 0.5rem' }}>
                  <CheckCircle2
                    size={52}
                    color="#0d0d0f"
                    style={{ margin: '0 auto 1.2rem' }}
                  />
                  <h3 className={modalStyles.modalTitle}>{ui.successTitle}</h3>
                  <p className={modalStyles.subtitle} style={{ marginTop: '0.5rem' }}>
                    {ui.successDesc}
                  </p>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className={modalStyles.submitModalBtn}
                    style={{ marginTop: '1.8rem' }}
                  >
                    {ui.closeBtn}
                  </button>
                </div>
              ) : (
                <>
                  <h3 className={modalStyles.modalTitle}>{ui.modalTitle}</h3>
                  {selectedItem && (
                    <div className={modalStyles.modalItemName}>
                      {getLoc(selectedItem.title)}
                    </div>
                  )}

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

                  <form onSubmit={handleSubmit}>
                    <div className={modalStyles.formGroup}>
                      <label className={modalStyles.formLabel}>{ui.companyLabel}</label>
                      <input
                        type="text"
                        required
                        className={modalStyles.formInput}
                        placeholder={ui.companyPlaceholder}
                        value={form.company}
                        onChange={(e) => setForm({ ...form, company: e.target.value })}
                      />
                    </div>

                    <div className={modalStyles.formGroup}>
                      <label className={modalStyles.formLabel}>{ui.phoneLabel}</label>
                      <input
                        type="tel"
                        required
                        className={modalStyles.formInput}
                        placeholder={ui.phonePlaceholder}
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </div>

                    <div className={modalStyles.formGroup}>
                      <label className={modalStyles.formLabel}>{ui.emailLabel}</label>
                      <input
                        type="email"
                        className={modalStyles.formInput}
                        placeholder={ui.emailPlaceholder}
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                      />
                    </div>

                    <div className={modalStyles.formGroup}>
                      <label className={modalStyles.formLabel}>{ui.notesLabel}</label>
                      <textarea
                        rows={3}
                        className={modalStyles.formInput}
                        placeholder={ui.notesPlaceholder}
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={modalStyles.submitModalBtn}
                    >
                      {isSubmitting && (
                        <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                      )}
                      {isSubmitting ? ui.sending : ui.sendBtn}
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
