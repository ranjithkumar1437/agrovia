import React, { useEffect, useState } from 'react';
import { Languages, Menu, X } from 'lucide-react';
import { SupportedLanguage } from '@mandimitra/shared';
import { LandingCopy } from '../../i18n/landing.js';
import { AgroviaLogo } from '../AgroviaLogo.js';

interface NavAnchor {
  label: string;
  href: string;
}

export interface LandingNavbarProps {
  copy: LandingCopy;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onLogin: () => void;
  onStartApp: () => void;
}

const LANGUAGES: Array<{ code: SupportedLanguage; label: string }> = [
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
];

/** Transparent glass navbar that frosts into a sticky bar past the hero. */
export const LandingNavbar: React.FC<LandingNavbarProps> = ({
  copy,
  language,
  onLanguageChange,
  onLogin,
  onStartApp,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const anchors: NavAnchor[] = [
    { label: copy.nav.home, href: '#top' },
    { label: copy.nav.features, href: '#features' },
    { label: copy.nav.howItWorks, href: '#how-it-works' },
    { label: copy.nav.livePrices, href: '#live-prices' },
    { label: copy.nav.about, href: '#about' },
  ];

  const anchorsList = anchors.map((a) => (
    <a
      key={a.href}
      href={a.href}
      className="rounded-lg px-3 py-2 text-sm font-bold text-forest/85 hover:bg-brand-500/10 hover:text-forest focus-visible:outline-none"
    >
      {a.label}
    </a>
  ));

  return (
    <header
      className={[
        'sticky top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-300',
        scrolled
          ? 'glass-solid shadow-glass'
          : 'bg-transparent border-b border-white/40',
      ].join(' ')}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a href="#top" className="flex items-center gap-2.5 rounded-lg">
          <AgroviaLogo size="sm" />
          <span className="text-lg font-extrabold tracking-tight text-forest">
            AGROVIA
          </span>
        </a>

        <nav aria-label={copy.nav.menuLabel} className="hidden lg:flex items-center gap-1">
          {anchorsList}
        </nav>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label={copy.nav.languageLabel}
            className="hidden sm:flex items-center gap-1 rounded-full border border-forest/15 bg-white/70 p-1"
          >
            <Languages aria-hidden="true" className="ml-1.5 h-4 w-4 text-ink-faint" />
            {LANGUAGES.map((opt) => (
              <button
                key={opt.code}
                type="button"
                aria-pressed={language === opt.code}
                onClick={() => onLanguageChange(opt.code)}
                className={[
                  'rounded-full px-2.5 py-1 text-xs font-bold transition',
                  language === opt.code
                    ? 'bg-forest text-white shadow-sm'
                    : 'text-forest/80 hover:bg-brand-500/10',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button type="button" onClick={onLogin} className="btn btn-ghost btn-sm hidden sm:inline-flex">
            {copy.nav.login}
          </button>
          <button type="button" onClick={onStartApp} className="btn btn-primary btn-sm">
            {copy.nav.getStarted}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm px-3 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            aria-label={menuOpen ? 'Close menu' : copy.nav.menuLabel}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? (
              <X aria-hidden="true" className="h-5 w-5" />
            ) : (
              <Menu aria-hidden="true" className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div
          id="landing-mobile-menu"
          className="glass-solid border-t border-forest/10 px-4 py-3 lg:hidden animate-rise"
        >
          <nav aria-label={copy.nav.menuLabel} className="flex flex-col gap-1">
            {anchors.map((a) => (
              <a
                key={a.href}
                href={a.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3 py-3 text-base font-bold text-forest hover:bg-brand-500/10"
              >
                {a.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onLogin();
              }}
              className="mt-1 rounded-xl px-3 py-3 text-left text-base font-bold text-forest hover:bg-brand-500/10"
            >
              {copy.nav.login}
            </button>
          </nav>

          <div
            role="group"
            aria-label={copy.nav.languageLabel}
            className="mt-3 flex flex-wrap gap-2 border-t border-forest/10 pt-3"
          >
            {LANGUAGES.map((opt) => (
              <button
                key={opt.code}
                type="button"
                aria-pressed={language === opt.code}
                onClick={() => onLanguageChange(opt.code)}
                className={[
                  'rounded-full px-3.5 py-1.5 text-sm font-bold',
                  language === opt.code
                    ? 'bg-forest text-white'
                    : 'border border-forest/20 text-forest/80',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};

LandingNavbar.displayName = 'LandingNavbar';
