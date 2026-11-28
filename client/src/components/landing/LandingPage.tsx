import React, { useState } from 'react';
import { SupportedLanguage } from '@mandimitra/shared';
import { getLandingCopy } from '../../i18n/landing.js';
import { Modal } from '../ui/index.js';
import { Hero } from './Hero.js';
import { LandingFooter, LandingTabTarget } from './LandingFooter.js';
import { LandingNavbar } from './LandingNavbar.js';
import { LandingSections } from './Sections.js';

export interface LandingPageProps {
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  /** Enter the application, optionally on a specific tab. */
  onStartApp: (tab?: LandingTabTarget) => void;
  onLogin: () => void;
}

const DOC_CONTENT: Record<'privacy' | 'terms', { title: string; body: string[] }> = {
  privacy: {
    title: 'Privacy',
    body: [
      'AGROVIA works for guests first: you can calculate and compare without creating an account.',
      'Your calculations and settings are stored on your own device. Raw voice audio is never stored — only the text your device recognises is used.',
      'API keys and market-data credentials stay on the server and are never sent to your browser.',
      'You can erase everything at any time with “Delete My Data” in Settings.',
    ],
  },
  terms: {
    title: 'Terms',
    body: [
      'AGROVIA explains calculations and shows verified reference prices. It never tells you to accept or reject a trader’s offer.',
      'MSP is a Government of India reference and procurement price, not a guaranteed local selling price.',
      'Mandi prices depend on crop grade, moisture, arrivals and transport. Always confirm locally before selling.',
    ],
  },
};

/** Public marketing surface: transparent → frosted navbar, hero, sections, footer. */
export const LandingPage: React.FC<LandingPageProps> = ({
  language,
  onLanguageChange,
  onStartApp,
  onLogin,
}) => {
  const copy = getLandingCopy(language);
  const [doc, setDoc] = useState<'privacy' | 'terms' | null>(null);

  return (
    <div className="mesh-bg min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 rounded-lg bg-forest px-4 py-2.5 text-sm font-bold text-white"
      >
        Skip to main content
      </a>

      <LandingNavbar
        copy={copy}
        language={language}
        onLanguageChange={onLanguageChange}
        onLogin={onLogin}
        onStartApp={() => onStartApp()}
      />

      <main id="main-content">
        <Hero
          copy={copy}
          onExplorePrices={() => onStartApp('mandi')}
          onStartApp={() => onStartApp()}
        />
        <LandingSections
          copy={copy}
          onStartApp={() => onStartApp()}
          onExplorePrices={() => onStartApp('mandi')}
        />
      </main>

      <LandingFooter
        copy={copy}
        language={language}
        onLanguageChange={onLanguageChange}
        onOpenApp={(tab) => onStartApp(tab)}
        onShowDoc={(d) => setDoc(d)}
      />

      <Modal
        open={doc !== null}
        onClose={() => setDoc(null)}
        title={doc ? DOC_CONTENT[doc].title : ''}
      >
        <div className="grid gap-3 text-ink-soft">
          {doc
            ? DOC_CONTENT[doc].body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))
            : null}
        </div>
      </Modal>
    </div>
  );
};

LandingPage.displayName = 'LandingPage';
