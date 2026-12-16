import { Icon } from '@maw/ui-lib';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/platform/react';
import { LANDING_EXPERIENCES } from '../../experiences';
import { LandingSection, SectionHeading } from '../LandingSection';

/**
 * A static directory of the satirical products and side quests, framed as the
 * "district" of the website so the home page represents more than articles.
 */
export async function ExperienceBakedIn() {
  const t = await getTranslations();

  return (
    <LandingSection
      testId="experience-district"
      trackSection="content:home:experiences"
    >
      <SectionHeading
        eyebrow={t('landing.experiences.eyebrow')}
        title={t('landing.experiences.title')}
        description={t('landing.experiences.description')}
      />

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LANDING_EXPERIENCES.map((experience, index) => (
          <li key={experience.id} className="h-full">
            <Link
              hrefFor={experience.hrefFor}
              prefetch={false}
              className="group border-border bg-card/50 hover:border-primary hover:bg-card focus-visible:ring-ring/60 flex h-full flex-col gap-4 rounded-sm border p-4 transition-colors duration-150 outline-none focus-visible:ring-2"
              data-testid="experience-card"
              data-track={`content:home:experiences:${experience.id}`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.2em] uppercase">
                  {String(index + 1).padStart(2, '0')} /{' '}
                  {t(`landing.experiences.categories.${experience.category}`)}
                </span>
                <Icon
                  icon="arrowUp"
                  className="text-muted-foreground group-hover:text-primary size-4! rotate-45 transition-all duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </div>

              <div className="flex flex-1 flex-col gap-2">
                <h3 className="text-xl leading-tight font-bold">
                  {t(experience.labelKey)}
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  {t(experience.blurbKey)}
                </p>
              </div>

              <span className="text-primary mt-auto font-mono text-[10px] font-bold tracking-[0.2em] uppercase opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
                {t('landing.experiences.open')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </LandingSection>
  );
}
