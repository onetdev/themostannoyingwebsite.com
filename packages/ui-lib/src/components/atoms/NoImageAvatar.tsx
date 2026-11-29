import { createAvatarArtwork, getAvatarInitials } from '@maw/utils/avatar';
import { cn } from 'cn';
import type { ComponentProps } from 'react';

export type NoImageAvatarProps = Omit<ComponentProps<'span'>, 'children'> & {
  /** Display name the initials are derived from. */
  name: string;
  /**
   * Stable seed for the generated background. Defaults to `name`; pass an ID or
   * slug when the display name can change.
   */
  seed?: string;
};

/**
 * Deterministic fallback avatar for accounts, users and authors without an
 * image. The initials come from `name`, while the background gradient is
 * generated from `seed` through the shared pseudo-random utilities — the same
 * seed always renders the same artwork on the server and the client.
 */
export function NoImageAvatar({
  name,
  seed = name,
  className,
  style,
  ...props
}: NoImageAvatarProps) {
  const artwork = createAvatarArtwork(seed);

  return (
    <span
      data-slot="no-image-avatar"
      className={cn(
        'flex size-8 shrink-0 select-none items-center justify-center overflow-hidden rounded-full text-sm font-semibold text-white',
        className,
      )}
      style={{
        backgroundImage: artwork.backgroundImage,
        textShadow: '0 1px 2px oklch(0 0 0 / 0.55), 0 0 6px oklch(0 0 0 / 0.3)',
        ...style,
      }}
      {...props}
    >
      {getAvatarInitials(name)}
    </span>
  );
}
