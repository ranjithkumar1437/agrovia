import React from 'react';
import { Languages } from 'lucide-react';
import { SupportedLanguage } from '@mandimitra/shared';
import { LandingCopy } from '../../i18n/landing.js';
import type { TabId } from '../../types/navigation.js';

/** Landing CTAs can drop the visitor straight onto any application tab. */
export type LandingTabTarget = TabId;

export interface LandingFooterProps {
  copy: LandingCopy;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onOpenApp: (tab: LandingTabTarget) => void;
  onShowDoc: (doc: 'privacy' | 'terms') => void;
}

const LANGUAGES: Array<{ code: SupportedLanguage; label: string }> = [
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
];

export const LandingFooter: React.FC<LandingFooterProps> = ({
  copy,
  language,
  onLanguageChange,
  onOpenApp,
  onShowDoc,
}) => {
  const productLinks = [
    { label: copy.footer.product[0], href: '#features' },
    { label: copy.footer.product[1], href: '#how-it-works' },
    { label: copy.footer.product[2], href: '#live-prices' },
    { label: copy.footer.product[3], onClick: () => onOpenApp('calculator') },
  ];

  const featureLinks = [
    { label: copy.footer.features[0], onClick: () => onOpenApp('voice') },
    { label: copy.footer.features[1], onClick: () => onOpenApp('calculator') },
    { label: copy.footer.features[2], onClick: () => onOpenApp('msp') },
    { label: copy.footer.features[3], onClick: () => onOpenApp('history') },
  ];

  const supportLinks = [
    { label: copy.footer.support[0], href: '#about' },
    { label: copy.footer.support[1], onClick: () => onOpenApp('home') },
    { label: copy.footer.support[2], onClick: () => onOpenApp('settings') },
    { label: copy.footer.support[3], onClick: () => onOpenApp('settings') },
  ];

  const renderLinks = (
    links: Array<{ label: string; href?: string; onClick?: () => void }>
  ) => (
    <ul className="mt-3 grid gap-2.5">
      {links.map((link) => (
        <li key={link.label}>
          {link.href ? (
            <a
              href={link.href}
              className="text-sm font-semibold text-brand-100 underline decoration-brand-400/60 underline-offset-4 hover:text-white hover:decoration-white"
            >
              {link.label}
            </a>
          ) : (
            <button
              type="button"
              onClick={link.onClick}
              className="text-left text-sm font-semibold text-brand-100 underline decoration-brand-400/60 underline-offset-4 hover:text-white hover:decoration-white"
            >
              {link.label}
            </button>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <footer className="border-t border-white/10 bg-brand-950 text-brand-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <p className="text-lg font-extrabold text-white">AGROVIA</p>
          <p className="mt-2 text-sm text-brand-100/85">{copy.footer.tagline}</p>
        </div>

        <nav aria-label={copy.footer.productTitle}>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-gold">
            {copy.footer.productTitle}
          </h2>
          {renderLinks(productLinks)}
        </nav>

        <nav aria-label={copy.footer.featuresTitle}>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-gold">
            {copy.footer.featuresTitle}
          </h2>
          {renderLinks(featureLinks)}
        </nav>

        <nav aria-label={copy.footer.supportTitle}>
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-gold">
            {copy.footer.supportTitle}
          </h2>
          {renderLinks(supportLinks)}

          <div className="mt-4 flex gap-3 text-sm font-semibold">
            <button
              type="button"
              onClick={() => onShowDoc('privacy')}
              className="underline decoration-brand-400/60 underline-offset-4 hover:text-white"
            >
              {copy.footer.privacy}
            </button>
            <button
              type="button"
              onClick={() => onShowDoc('terms')}
              className="underline decoration-brand-400/60 underline-offset-4 hover:text-white"
            >
              {copy.footer.terms}
            </button>
          </div>

          <div
            role="group"
            aria-label={copy.footer.languageTitle}
            className="mt-5 flex flex-wrap items-center gap-2"
          >
            <Languages aria-hidden="true" className="h-4 w-4 text-gold" />
            {LANGUAGES.map((opt) => (
              <button
                key={opt.code}
                type="button"
                aria-pressed={language === opt.code}
                onClick={() => onLanguageChange(opt.code)}
                className={[
                  'rounded-full px-3 py-1.5 text-xs font-bold transition',
                  language === opt.code
                    ? 'bg-gold text-forest'
                    : 'border border-white/25 text-brand-100 hover:bg-white/10',
                ].join(' ')}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </nav>
      </div>

      <div className="border-t border-white/10 py-5 text-center text-xs font-semibold text-brand-100/70">
        AGROVIA
      </div>
    </footer>
  );
};

LandingFooter.displayName = 'LandingFooter';
