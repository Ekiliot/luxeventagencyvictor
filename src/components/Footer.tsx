import { Mail } from 'lucide-react';
import styles from './Footer.module.css';

export function Footer({ dict }: { dict: any }) {
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.content}>
          <div className={styles.phonesRow}>
            <a href="tel:+37360804418" className={styles.phoneLink}>
              +373 60 804 418
            </a>
            <span className={styles.dot}>·</span>
            <a href="tel:+37368123246" className={styles.phoneLink}>
              +373 68 123 246
            </a>
          </div>

          <div className={styles.socialsRow}>
            <a href="mailto:Luxeeventagency@gmail.com" className={styles.socialLink}>
              <Mail size={15} />
              <span>Luxeeventagency@gmail.com</span>
            </a>
            <span className={styles.dot}>·</span>
            <a
              href="https://instagram.com/Luxe_event_agency"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.socialLink}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
              </svg>
              <span>@Luxe_event_agency</span>
            </a>
          </div>

          <p className={styles.text}>&copy; {new Date().getFullYear()} {dict.rights}</p>
        </div>
      </div>
    </footer>
  );
}
