import { cn } from 'cn';
import type { ReactNode } from 'react';

export interface SectionHeadingProps {
  title: ReactNode;
  description?: ReactNode;
  /** Small mono label rendered above the title. */
  eyebrow?: ReactNode;
  /** Anchor used by `aria-labelledby` on the section's body. */
  titleId?: string;
  className?: string;
}

/**
 * The heading block shared by every landing section. Keeping it in one place
 * stops the title, description, and eyebrow scales from drifting per section.
 */
export function SectionHeading({
  title,
  description,
  eyebrow,
  titleId,
  className,
}: SectionHeadingProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {eyebrow ? (
        <p className="text-muted-foreground font-mono text-[10px] font-bold tracking-[0.3em] uppercase">
          {eyebrow}
        </p>
      ) : null}
      <h2
        id={titleId}
        className="text-3xl font-black tracking-tight sm:text-4xl"
      >
        {title}
      </h2>
      {description ? (
        <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed md:text-base">
          {description}
        </p>
      ) : null}
    </div>
  );
}
