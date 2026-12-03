'use client';

import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Play, ExternalLink } from 'lucide-react';
import { ReviewItem } from '@/lib/types';
import styles from './ReviewsSection.module.css';

interface ReviewsSectionProps {
  reviews: ReviewItem[];
  lang: 'en' | 'ro' | 'ru';
}

export function ReviewsSection({ reviews, lang }: ReviewsSectionProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

  const activeReviews = (reviews || []).filter((r) => r.active !== false);
  if (activeReviews.length === 0) return null;

  const ui = {
    ru: {
      eyebrow: 'ОТЗЫВЫ КЛИЕНТОВ · LIVE STORIES',
      title: 'Эмоции и Видео-отзывы',
      subtitle: 'Реальные публикации, сторис и видео наших клиентов с прошедших событий и вручений',
      watchBtn: 'Посмотреть отзыв',
    },
    ro: {
      eyebrow: 'RECENZII CLIENȚI · LIVE STORIES',
      title: 'Emoții și Video-Recenzii',
      subtitle: 'Postări reale și impresii video ale clienților noștri de la evenimente',
      watchBtn: 'Vezi recenzia',
    },
    en: {
      eyebrow: 'CLIENT STORIES & REVIEWS',
      title: 'Real Moments & Video Reviews',
      subtitle: 'Authentic posts, reels, and impressions shared by our clients',
      watchBtn: 'Watch Review',
    },
  }[lang];

  const getLoc = (obj: any): string => {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj['ru'] || obj['ro'] || obj['en'] || '';
  };

  const scroll = (dir: 'left' | 'right') => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: dir === 'left' ? -330 : 330,
        behavior: 'smooth',
      });
    }
  };

  const platformLabel = (p: ReviewItem['platform']) => {
    if (p === 'tiktok') return 'TikTok';
    if (p === 'instagram') return 'Instagram';
    if (p === 'youtube') return 'YouTube';
    if (p === 'facebook') return 'Facebook';
    return 'Social';
  };

  return (
    <section className={styles.reviewsSection}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>{ui.eyebrow}</span>
          <h2 className={styles.title}>{ui.title}</h2>
          <p className={styles.subtitle}>{ui.subtitle}</p>
        </div>

        {activeReviews.length > 2 && (
          <div className={styles.navControls}>
            <button
              type="button"
              onClick={() => scroll('left')}
              className={styles.arrowBtn}
              aria-label="Previous review"
            >
              <ChevronLeft size={21} />
            </button>
            <button
              type="button"
              onClick={() => scroll('right')}
              className={styles.arrowBtn}
              aria-label="Next review"
            >
              <ChevronRight size={21} />
            </button>
          </div>
        )}
      </div>

      <div ref={scrollRef} className={styles.track}>
        {activeReviews.map((rev, idx) => {
          const handle = rev.authorName.startsWith('@')
            ? rev.authorName
            : `@${rev.authorName}`;
          const initial = handle.replace(/^@/, '').charAt(0).toUpperCase() || 'L';
          const showCover = Boolean(rev.coverImage && !brokenCovers[rev.id]);
          const showAvatar = Boolean(rev.authorAvatar && !brokenAvatars[rev.id]);
          const captionText = getLoc(rev.caption);

          return (
            <motion.a
              key={rev.id}
              href={rev.postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.reviewCard}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{
                duration: 0.6,
                delay: Math.min(idx * 0.06, 0.24),
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {showCover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={rev.coverImage}
                  alt={handle}
                  className={styles.coverMedia}
                  loading="lazy"
                  onError={() =>
                    setBrokenCovers((prev) => ({ ...prev, [rev.id]: true }))
                  }
                />
              ) : (
                <div className={styles.noCoverBg} />
              )}
              <div className={styles.coverShade} />

              {/* Author Header */}
              <div className={styles.cardTop}>
                <div className={styles.authorGroup}>
                  <div className={styles.avatarRing}>
                    {showAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={rev.authorAvatar}
                        alt={handle}
                        className={styles.avatarImg}
                        loading="lazy"
                        onError={() =>
                          setBrokenAvatars((prev) => ({ ...prev, [rev.id]: true }))
                        }
                      />
                    ) : (
                      <div className={styles.avatarFallback}>{initial}</div>
                    )}
                  </div>
                  <div className={styles.authorMeta}>
                    <div className={styles.authorHandle}>{handle}</div>
                    <div className={styles.platformTag}>{platformLabel(rev.platform)}</div>
                  </div>
                </div>
              </div>

              {/* Center Play Icon */}
              <div className={styles.playCenter} aria-hidden="true">
                <Play size={22} fill="currentColor" style={{ marginLeft: '2px' }} />
              </div>

              {/* Caption + Watch Button */}
              <div className={styles.cardBottom}>
                {captionText && <p className={styles.caption}>{captionText}</p>}
                <span className={styles.watchBtn}>
                  <span>{ui.watchBtn}</span>
                  <ExternalLink size={13} />
                </span>
              </div>
            </motion.a>
          );
        })}
      </div>
    </section>
  );
}
