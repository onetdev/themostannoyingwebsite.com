import { getTranslations } from 'next-intl/server';
import { FeelingLuckyButton } from './FeelingLuckyButton';
import { TriangleWave } from './TriangleWave';
import { TurnOnExperimentsButton } from './TurnOnExperimentsButton';

/**
 * The closing call to action. The only honest way to end a tour of annoyances
 * is to invite the visitor to keep going.
 */
export async function LandingOutro() {
  const t = await getTranslations('landing.outro');

  return (
    <section
      className="relative col-span-1 px-4 py-10 text-center lg:col-span-4 lg:py-14"
      data-testid="landing-outro"
      data-track-section="content:home:outro"
      data-track-impression="home:outro"
    >
      <TriangleWave className="text-border absolute inset-x-0 top-0 h-2 w-full" />
      <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.3em] uppercase">
        {t('eyebrow')}
      </p>
      <h2 className="mx-auto mt-3 max-w-2xl text-3xl font-black tracking-tight text-balance sm:text-4xl">
        {t('title')}
      </h2>
      <p className="text-muted-foreground mx-auto mt-3 max-w-xl text-sm leading-relaxed md:text-base">
        {t('description')}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <TurnOnExperimentsButton />
        <FeelingLuckyButton />
      </div>
    </section>
  );
}
