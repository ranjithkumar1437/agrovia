import React from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Mic, Store } from 'lucide-react';
import { SupportedLanguage } from '@mandimitra/shared';
import { LandingCopy } from '../../i18n/landing.js';
import { GlassCard, MetricCard, StatusBadge, VoiceVisualizer } from '../ui/index.js';

export interface HeroProps {
  copy: LandingCopy;
  onExplorePrices: () => void;
  onStartApp: () => void;
}

const SAMPLE_ROWS: Array<{ crop: string; market: string; range: string; modal: string }> = [
  { crop: 'Paddy', market: 'Guntur APMC', range: '₹2,300 – ₹2,550', modal: '₹2,450' },
  { crop: 'Cotton', market: 'Kurnool APMC', range: '₹7,700 – ₹8,100', modal: '₹7,900' },
  { crop: 'Maize', market: 'Nizamabad APMC', range: '₹2,180 – ₹2,320', modal: '₹2,250' },
];

/** Hero: headline + CTAs beside a frosted, clearly-labelled product preview. */
export const Hero: React.FC<HeroProps> = ({ copy, onExplorePrices, onStartApp }) => (
  <section
    id="top"
    className="relative overflow-hidden"
    aria-labelledby="hero-heading"
  >
    {/* Decorative agricultural light */}
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand-400/25 blur-3xl animate-float" />
      <div className="absolute -right-16 top-16 h-64 w-64 rounded-full bg-gold/25 blur-3xl animate-float [animation-delay:1.4s]" />
      <div className="absolute bottom-0 left-1/3 h-56 w-56 rounded-full bg-brand-500/20 blur-3xl animate-float [animation-delay:2.6s]" />
    </div>

    <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:pb-24 lg:pt-16">
      <div className="animate-rise">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-white/70 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-brand-700">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
          Agmarknet · Telugu · हिन्दी · English
        </p>

        <h1 id="hero-heading" className="text-display text-forest">
          {copy.hero.headline}
        </h1>

        <p className="mt-5 max-w-xl text-lead text-ink-soft">{copy.hero.subhead}</p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={onExplorePrices} className="btn btn-primary btn-lg">
            <Store aria-hidden="true" className="h-5 w-5" />
            {copy.hero.primaryCta}
            <ArrowRight aria-hidden="true" className="h-5 w-5" />
          </button>
          <button type="button" onClick={onStartApp} className="btn btn-secondary btn-lg">
            {copy.hero.secondaryCta}
          </button>
        </div>

        <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-ink-soft">
          {copy.trust.items.slice(0, 3).map((item) => (
            <li key={item} className="flex items-start gap-2">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Product preview — every figure carries an explicit SAMPLE badge */}
      <div className="relative animate-rise [animation-delay:120ms]">
        <GlassCard variant="solid" className="shadow-lift">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">
                {copy.hero.mockMandiLabel}
              </p>
              <p className="text-lg font-extrabold text-forest">AGROVIA</p>
            </div>
            <StatusBadge status="SAMPLE" label={copy.hero.sampleBadge} />
          </div>

          <div className="mt-4 grid gap-2.5">
            {SAMPLE_ROWS.map((row) => (
              <div
                key={row.crop}
                className="flex items-center justify-between gap-3 rounded-xl border border-glass-edge bg-brand-50/60 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="font-extrabold text-forest">{row.crop}</p>
                  <p className="truncate text-xs font-semibold text-ink-faint">{row.market}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-ink-faint">{row.range}</p>
                  <p className="text-base font-extrabold tabular-nums text-brand-700">
                    {row.modal}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <MetricCard
              tone="gold"
              icon={<BookOpen aria-hidden="true" className="h-4 w-4" />}
              label={copy.hero.mockMsp}
              value="₹2,441"
              hint="Paddy · Kharif"
            />
            <div className="rounded-xl border border-brand-500/30 bg-brand-50 p-4">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-white">
                  <Mic aria-hidden="true" className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-forest">{copy.hero.mockVoiceLabel}</p>
                  <p className="truncate text-xs font-semibold text-ink-faint">
                    {copy.hero.mockVoiceHint}
                  </p>
                </div>
              </div>
              <VoiceVisualizer active bars={16} className="mt-2.5 h-8" />
            </div>
          </div>

          <p className="mt-4 border-t border-glass-edge pt-3 text-xs font-semibold text-ink-faint">
            {copy.hero.sampleNote}
          </p>
        </GlassCard>
      </div>
    </div>
  </section>
);

Hero.displayName = 'Hero';
