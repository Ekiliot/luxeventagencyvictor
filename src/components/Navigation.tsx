'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { Menu, X, Phone, ShoppingBag } from 'lucide-react';
import { useCart } from './CartContext';
import styles from './Navigation.module.css';

const navVariants: Variants = {
  hidden: { y: -100, x: "-50%", opacity: 0 },
  visible: { 
    y: 0, 
    x: "-50%",
    opacity: 1, 
    transition: { 
      duration: 1.2, 
      ease: [0.16, 1, 0.3, 1],
      staggerChildren: 0.1,
      delayChildren: 0.2
    } 
  }
};

const itemVariants: Variants = {
  hidden: { y: -20, opacity: 0 },
  visible: { 
    y: 0, 
    opacity: 1,
    transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] }
  }
};

export function Navigation({ lang, dict }: { lang: string, dict: any }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { totalCount, openCart } = useCart();

  const getLangHref = (newLang: string) => {
    const cleanPath = (pathname || '/').replace(/^\/(en|ro|ru)(?=\/|$)/, '');
    return `/${newLang}${cleanPath}`;
  };

  const switchLanguage = (newLang: string) => {
    setMobileMenuOpen(false);
    if (newLang === lang) return;
    window.location.assign(getLangHref(newLang));
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  return (
    <>
      {/* SVG filter for the liquid glass effect */}
      <svg style={{ display: 'none' }}>
        <filter id="glass-distortion">
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="1" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>

      <motion.header 
        className={styles.liquidGlassWrapper}
        variants={navVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Liquid Glass Layers */}
        <div className={styles.liquidGlassEffect}></div>
        <div className={styles.liquidGlassTint}></div>
        <div className={styles.liquidGlassShine}></div>

        <div className={styles.container}>
          <nav className={styles.nav}>
            <motion.div variants={itemVariants}>
              <Link href={`/${lang}`} className={styles.logo} onClick={() => setMobileMenuOpen(false)}>
                LUXE<span className={styles.goldDot}>.</span>
              </Link>
            </motion.div>
            
            <div className={styles.links}>
              <motion.a variants={itemVariants} href={`/${lang}#services`} className={styles.link}>{dict.services}</motion.a>
              <motion.div variants={itemVariants}>
                <Link href={`/${lang}/prices`} className={styles.link}>
                  {dict.prices || 'Прайс'}
                </Link>
              </motion.div>
              <motion.div variants={itemVariants}>
                <Link href={`/${lang}/portfolio`} className={styles.link}>
                  {dict.portfolio || 'Портфолио'}
                </Link>
              </motion.div>
              <motion.div variants={itemVariants}>
                <Link href={`/${lang}/b2b`} className={styles.link}>
                  {dict.b2b || 'B2B'}
                </Link>
              </motion.div>
              <motion.a variants={itemVariants} href={`/${lang}#contact`} className={styles.link}>{dict.contact}</motion.a>
              
              <motion.div variants={itemVariants} className={styles.rightGroup}>
                <a href="tel:+37360804418" className={styles.navPhone}>
                  +373 60 804 418
                </a>
                
                <div className={styles.langSwitcher}>
                  {['en', 'ro', 'ru'].map((l) => (
                    <a
                      key={l}
                      href={getLangHref(l)}
                      onClick={(e) => {
                        e.preventDefault();
                        switchLanguage(l);
                      }}
                      className={`${styles.langBtn} ${lang === l ? styles.active : ''}`}
                    >
                      {l}
                    </a>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={openCart}
                  className={styles.cartNavBtn}
                  aria-label="Cart"
                >
                  <ShoppingBag size={16} />
                  {totalCount > 0 && (
                    <span className={styles.cartNavBadge}>{totalCount}</span>
                  )}
                </button>
              </motion.div>
            </div>

            {/* Mobile Controls (hidden on desktop > 900px) */}
            <div className={styles.mobileControls}>
              <div className={styles.mobileLangSwitcher}>
                {['en', 'ro', 'ru'].map((l) => (
                  <a
                    key={l}
                    href={getLangHref(l)}
                    onClick={(e) => {
                      e.preventDefault();
                      switchLanguage(l);
                    }}
                    className={`${styles.mobileLangBtn} ${lang === l ? styles.mobileLangActive : ''}`}
                  >
                    {l}
                  </a>
                ))}
              </div>
              <button
                type="button"
                onClick={openCart}
                className={styles.cartNavBtn}
                aria-label="Cart"
              >
                <ShoppingBag size={16} />
                {totalCount > 0 && (
                  <span className={styles.cartNavBadge}>{totalCount}</span>
                )}
              </button>
              <button
                type="button"
                className={styles.menuToggleBtn}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </nav>
        </div>
      </motion.header>

      {/* Mobile Glass Drawer Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            className={styles.mobileMenuBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.div
              className={styles.mobileMenuPanel}
              initial={{ opacity: 0, y: -16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.97 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.mobileNavLinks}>
                <a
                  href={`/${lang}#services`}
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {dict.services}
                </a>
                <Link
                  href={`/${lang}/prices`}
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {dict.prices || 'Прайс'}
                </Link>
                <Link
                  href={`/${lang}/portfolio`}
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {dict.portfolio || 'Портфолио'}
                </Link>
                <Link
                  href={`/${lang}/b2b`}
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {dict.b2b || 'B2B'}
                </Link>
                <a
                  href={`/${lang}#contact`}
                  className={styles.mobileNavLink}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {dict.contact}
                </a>
              </div>

              <div className={styles.mobileMenuDivider} />

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <a href="tel:+37360804418" className={styles.mobilePhoneBtn}>
                  <Phone size={15} />
                  <span>+373 60 804 418</span>
                </a>
                <a href="tel:+37368123246" className={styles.mobilePhoneBtn}>
                  <Phone size={15} />
                  <span>+373 68 123 246</span>
                </a>
                <a
                  href="https://instagram.com/Luxe_event_agency"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.mobileNavLink}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem', fontSize: '0.85rem' }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  <span>@Luxe_event_agency</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
