import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  History,
  Mic,
  Scale,
  Store,
} from 'lucide-react';
import { MandiPriceRecord } from '@mandimitra/shared';
import { LandingCopy } from '../../i18n/landing.js';
import { GlassCard, PriceCard, StatusBadge } from '../ui/index.js';

const FEATURE_ICONS = [Mic, Store, Scale, Calculator, BookOpen, History] as const;

const SAMPLE_RECORD: MandiPriceRecord = {
  state: 'Andhra Pradesh',
  district: 'Guntur',
  mandi: 'Guntur APMC',
  commodity: 'Paddy',
  variety: 'BPT-5204',
  minPrice: {
    value: null,
    unit: 'INR/quintal',
    source: 'Sample display',
    sourceUrl: null,
    reportingDate: null,
    fetchedAt: null,
    status: 'UNAVAILABLE',
  },
  modalPrice: {
    value: 2450,
    unit: 'INR/quintal',
    source: 'Sample display',
    sourceUrl: null,
    reportingDate: '2026-11-26',
    fetchedAt: null,
    status: 'SAMPLE',
  },
  maxPrice: {
    value: null,
    unit: 'INR/quintal',
    source: 'Sample display',
    sourceUrl: null,
    reportingDate: null,
    fetchedAt: null,
    status: 'UNAVAILABLE',
  },
};

export interface LandingSectionsProps {
  copy: LandingCopy;
  onStartApp: () => void;
  onExplorePrices: () => void;
}

const SectionHeading: React.FC<{ id: string; title: string; subtitle?: string }> = ({
  id,
  title,
  subtitle,
}) => (
  <div className="mx-auto max-w-2xl text-center">
    <h2 id={id} className="text-title text-forest">
      {title}
    </h2>
    {subtitle ? <p className="mt-3 text-lead text-ink-soft">{subtitle}</p> : null}
  </div>
);

/** Verified-capability strip — no invented metrics, partners or certifications. */
const TrustStrip: React.FC<{ copy: LandingCopy }> = ({ copy }) => (
  <section aria-labelledby="trust-heading" className="mx-auto max-w-7xl px-4 sm:px-6">
    <GlassCard variant="tint" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <h2 id="trust-heading" className="sr-only">
        {copy.trust.title}
      </h2>
      {copy.trust.items.map((item) => (
        <p
          key={item}
          className="flex items-start gap-2.5 text-sm font-semibold leading-relaxed text-forest"
        >
          <span
            aria-hidden="true"
            className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-600 text-[11px] font-black text-white"
          >
            ✓
          </span>
          {item}
        </p>
      ))}
    </GlassCard>
  </section>
);

const Features: React.FC<{ copy: LandingCopy }> = ({ copy }) => (
  <section
    id="features"
    aria-labelledby="features-heading"
    className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24"
  >
    <SectionHeading id="features-heading" title={copy.features.title} subtitle={copy.features.subtitle} />

    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {copy.features.items.map((feature, i) => {
        const Icon = FEATURE_ICONS[i % FEATURE_ICONS.length] ?? Mic;
        return (
          <article
            key={feature.title}
            className="card card-hover flex flex-col gap-3 p-6"
          >
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-brand">
              <Icon aria-hidden="true" className="h-6 w-6" />
            </span>
            <h3 className="text-lg font-extrabold text-forest">{feature.title}</h3>
            <p className="text-ink-soft">{feature.description}</p>
          </article>
        );
      })}
    </div>
  </section>
);

const HowItWorks: React.FC<{ copy: LandingCopy }> = ({ copy }) => (
  <section
    id="how-it-works"
    aria-labelledby="how-heading"
    className="bg-sage/70 border-y border-glass-edge"
  >
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
      <SectionHeading id="how-heading" title={copy.how.title} subtitle={copy.how.subtitle} />

      <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        {copy.how.steps.map((step, i) => (
          <li key={step} className="card flex flex-col gap-3 p-5">
            <span
              className="grid h-10 w-10 place-items-center rounded-full bg-forest text-sm font-black text-white"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <p className="font-bold leading-snug text-forest">{step}</p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

/** Demonstrates how verified (and unverified) prices are honestly displayed. */
const LivePrices: React.FC<{ copy: LandingCopy; onExplorePrices: () => void }> = ({
  copy,
  onExplorePrices,
}) => (
  <section
    id="live-prices"
    aria-labelledby="live-prices-heading"
    className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24"
  >
    <SectionHeading
      id="live-prices-heading"
      title={copy.nav.livePrices}
      subtitle={copy.trust.title}
    />

    <div className="mt-10 grid items-start gap-6 lg:grid-cols-2">
      <PriceCard record={SAMPLE_RECORD} />

      <GlassCard variant="solid" className="flex flex-col gap-4">
        <h3 className="text-lg font-extrabold text-forest">
          Every figure shows where it came from
        </h3>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status="LIVE" />
          <StatusBadge status="CACHED" />
          <StatusBadge status="STALE" />
          <StatusBadge status="SAMPLE" />
          <StatusBadge status="UNAVAILABLE" />
        </div>
        <p className="text-ink-soft">
          Missing data always shows <strong>Unavailable</strong> — AGROVIA never guesses a
          market price.
        </p>
        <button type="button" onClick={onExplorePrices} className="btn btn-primary self-start">
          <Store aria-hidden="true" className="h-5 w-5" />
          {copy.hero.primaryCta}
          <ArrowRight aria-hidden="true" className="h-5 w-5" />
        </button>
      </GlassCard>
    </div>
  </section>
);

const About: React.FC<{ copy: LandingCopy }> = ({ copy }) => (
  <section id="about" aria-labelledby="about-heading" className="bg-forest text-white">
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
      <div>
        <h2 id="about-heading" className="text-title">
          {copy.nav.about}
        </h2>
        <p className="mt-4 text-lead text-brand-100">
          A multilingual, voice-first agricultural market companion that helps Indian farmers
          understand whether a trader's offer is fair and how much money they will actually
          receive.
        </p>
      </div>
      <ul className="grid gap-3 self-center text-brand-100">
        <li className="flex gap-2.5">
          <span aria-hidden="true" className="text-gold">◆</span>
          Small and marginal farmers
        </li>
        <li className="flex gap-2.5">
          <span aria-hidden="true" className="text-gold">◆</span>
          Designed for limited digital literacy
        </li>
        <li className="flex gap-2.5">
          <span aria-hidden="true" className="text-gold">◆</span>
          Telugu, Hindi and English, voice-first
        </li>
        <li className="flex gap-2.5">
          <span aria-hidden="true" className="text-gold">◆</span>
          Works on low-end Android with intermittent 2G/3G
        </li>
      </ul>
    </div>
  </section>
);

const FinalCta: React.FC<{ copy: LandingCopy; onGetStarted: () => void; onExplorePrices: () => void }> =
  ({ copy, onGetStarted, onExplorePrices }) => (
    <section aria-labelledby="cta-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
      <GlassCard variant="tint" className="relative overflow-hidden text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-gold/25 blur-3xl animate-float"
        />
        <h2 id="cta-heading" className="relative mx-auto max-w-2xl text-hero text-forest">
          {copy.cta.headline}
        </h2>
        <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" onClick={onGetStarted} className="btn btn-dark btn-lg">
            {copy.cta.primary}
          </button>
          <button type="button" onClick={onExplorePrices} className="btn btn-secondary btn-lg">
            {copy.cta.secondary}
          </button>
        </div>
      </GlassCard>
    </section>
  );

export const LandingSections: React.FC<LandingSectionsProps> = ({
  copy,
  onStartApp,
  onExplorePrices,
}) => (
  <>
    <TrustStrip copy={copy} />
    <Features copy={copy} />
    <HowItWorks copy={copy} />
    <LivePrices copy={copy} onExplorePrices={onExplorePrices} />
    <About copy={copy} />
    <FinalCta copy={copy} onGetStarted={onStartApp} onExplorePrices={onExplorePrices} />
  </>
);

LandingSections.displayName = 'LandingSections';
