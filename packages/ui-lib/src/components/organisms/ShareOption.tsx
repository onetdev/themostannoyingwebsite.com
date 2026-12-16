import { buttonVariants } from '../atoms/Button';
import { Icon, type IconAliaseKey } from '../atoms/Icon';

export type ShareOptionProps = {
  href: string;
  icon: IconAliaseKey;
  label: string;
};

export function ShareOption({ href, icon, label }: ShareOptionProps) {
  const isExternal = /^https?:\/\//.test(href);

  return (
    <a
      aria-label={label}
      // Anchors styled with `buttonVariants` must opt out of the global link
      // color or the label becomes primary-on-primary.
      data-slot="button"
      className={buttonVariants({ size: 'icon', variant: 'outline' })}
      href={href}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      target={isExternal ? '_blank' : undefined}
      title={label}
      data-track="share:option"
      data-track-key={icon}
    >
      <Icon icon={icon} />
    </a>
  );
}
