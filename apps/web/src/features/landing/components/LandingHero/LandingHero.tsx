import { buttonVariants, Icon } from '@maw/ui-lib';
import { cn } from 'cn';
import { getTranslations } from 'next-intl/server';
import { PainMeter } from '../PainMeter';
import styles from './LandingHero.module.css';
import { ToggleAllExperimentsButton } from './ToggleAllExperimentsButton';

const TICKER_TERMS = [
  'cookieBanners',
  'fakeUrgency',
  'newsletterModals',
  'infiniteScroll',
  'exitPrompts',
  'growthHacks',
  'stickyVideo',
  'darkPatterns',
] as const;

/**
 * Landing hero: the manifesto, the primary calls to action, and a live pain
 * readout. The decorative grid and ticker are CSS-only so the page stays fast.
 */
export async function LandingHero() {
  const t = await getTranslations('landing.hero');

  return (
    <section
      className="border-border relative col-span-1 overflow-hidden border-b-5 border-double lg:col-span-4"
      data-testid="landing-hero"
      data-track-section="content:home:hero"
      data-track-impression="home:hero"
    >
      <div
        className={cn(
          'pointer-events-none absolute inset-0 opacity-20',
          styles.gridBackdrop,
        )}
        aria-hidden="true"
      />

      <div className="relative grid gap-8 py-10 md:grid-cols-[minmax(0,1fr)_18rem] md:items-end lg:py-14">
        <div className="flex flex-col gap-5">
          <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.3em] uppercase">
            {t('eyebrow')}
          </p>
          <h1 className="max-w-[18ch] text-4xl leading-[0.95] font-black tracking-tight text-balance sm:text-5xl xl:text-6xl">
            {t('title')}
          </h1>
          <p className="text-muted-foreground max-w-2xl text-base leading-relaxed md:text-lg">
            {t('description')}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#experiments"
              // Anchors styled with `buttonVariants` must opt out of the
              // global link color or the label becomes primary-on-primary.
              data-slot="button"
              className={buttonVariants({ size: 'lg' })}
              data-track="content:home:hero:start"
            >
              {t('primaryCta')}
              <Icon icon="chevronDown" className="text-xs" />
            </a>
            <ToggleAllExperimentsButton />
          </div>
        </div>

        <PainMeter />
      </div>

      <div className="border-border relative overflow-hidden border-t py-2">
        <div
          className={cn(
            'text-muted-foreground flex w-max items-center font-mono text-[10px] tracking-[0.25em] whitespace-nowrap uppercase',
            styles.ticker,
          )}
          aria-hidden="true"
        >
          {[0, 1].map((copy) => (
            <div key={copy} className="flex items-center gap-8 pr-8">
              {TICKER_TERMS.map((term) => (
                <span
                  key={`${copy}-${term}`}
                  className="flex items-center gap-8 whitespace-nowrap"
                >
                  <span>{t(`ticker.${term}`)}</span>
                  <span className="text-tertiary">◆</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
