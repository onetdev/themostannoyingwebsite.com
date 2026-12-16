export const OAUTH_PROVIDERS = [
  {
    id: 'geeglo',
    nameKey: 'auth.login.providers.geeglo',
    monogram: 'G',
    badgeClassName: 'bg-primary/10 text-primary',
    primary: true,
  },
  {
    id: 'fakebrook',
    nameKey: 'auth.login.providers.fakebrook',
    monogram: 'F',
    badgeClassName: 'bg-secondary text-secondary-foreground',
    primary: true,
  },
  {
    id: 'aqqle',
    nameKey: 'auth.login.providers.aqqle',
    monogram: 'A',
    badgeClassName: 'bg-muted text-foreground',
    primary: true,
  },
  {
    id: 'microsooft',
    nameKey: 'auth.login.providers.microsooft',
    monogram: 'M',
    badgeClassName: 'bg-primary/10 text-primary',
    primary: true,
  },
  {
    id: 'githubb',
    nameKey: 'auth.login.providers.githubb',
    monogram: 'H',
    badgeClassName: 'bg-secondary text-secondary-foreground',
    primary: false,
  },
  {
    id: 'discorrd',
    nameKey: 'auth.login.providers.discorrd',
    monogram: 'D',
    badgeClassName: 'bg-primary/10 text-primary',
    primary: false,
  },
  {
    id: 'ticktock',
    nameKey: 'auth.login.providers.ticktock',
    monogram: 'T',
    badgeClassName: 'bg-accent text-accent-foreground',
    primary: false,
  },
  {
    id: 'spootify',
    nameKey: 'auth.login.providers.spootify',
    monogram: 'S',
    badgeClassName: 'bg-muted text-foreground',
    primary: false,
  },
] as const;

export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];
export type OAuthProviderId = OAuthProvider['id'];

export const PRIMARY_OAUTH_PROVIDERS = OAUTH_PROVIDERS.filter(
  (provider) => provider.primary,
);
export const EXTRA_OAUTH_PROVIDERS = OAUTH_PROVIDERS.filter(
  (provider) => !provider.primary,
);

export const OAUTH_CONNECT_DELAY_MS = 900;
export const PASSKEY_FAIL_DELAY_MS = 4000;

export function getOAuthProvider(
  providerId: OAuthProviderId,
): OAuthProvider | undefined {
  return OAUTH_PROVIDERS.find((provider) => provider.id === providerId);
}
