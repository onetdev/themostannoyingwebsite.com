import { buttonVariants, Icon } from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/core/i18n/navigation';

/**
 * The closing call to action. The only honest way to end a tour of annoyances
 * is to offer the escape hatch.
 */
export async function LandingOutro() {
  const t = await getTranslations('landing.outro');

  return (
    <section
      className="border-border col-span-1 border-y-5 border-double px-4 py-10 text-center lg:col-span-4 lg:py-14"
      data-testid="landing-outro"
      data-track-section="content:home:outro"
    >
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
        <Link
          href="/virgin"
          prefetch={false}
          // Anchors styled with `buttonVariants` must opt out of the global
          // link color or the label becomes primary-on-primary.
          data-slot="button"
          className={buttonVariants({ size: 'lg' })}
          data-track="content:home:outro:virgin"
        >
          {t('virginCta')}
          <Icon icon="check" className="text-xs" />
        </Link>
        <Link
          href="/settings"
          prefetch={false}
          data-slot="button"
          className={buttonVariants({ variant: 'outline', size: 'lg' })}
          data-track="content:home:outro:settings"
        >
          {t('settingsCta')}
        </Link>
      </div>
    </section>
  );
}
