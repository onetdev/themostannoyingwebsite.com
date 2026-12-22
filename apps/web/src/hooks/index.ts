export * from './useAppService';
export * from './useAudio';
export * from './useCanHover';
export * from './useDocumentVisibilityListener';
export * from './useFaviconBadge';
export * from './useHighPriorityResourceFade';
export * from './useInteractOutside';
export * from './useIntersectionObserver';
export * from './useIsScrolled';
export * from './useLangDir';
export * from './useLanguageSwitcher';
export * from './useLocaleResource';
export * from './useLocaleSuggestion';
export * from './useMediaTeardown';
export * from './useNavigationStats';
export * from './useReducedMotionListener';
export * from './useRotatingMessage';
export * from './useScrollDistanceTrigger';
export * from './useSendNotification';
export * from './useServiceWorker';
export * from './useThemeSwitcher';
export * from './useTouchScreenListener';
export * from './useUserActivationListener';
export * from './useZodAutoConfigurator';
// NOTE: `./useZodFormValidator` is intentionally NOT exported from this barrel.
// It imports `@hookform/resolvers` and `react-hook-form` (~50 KB), which would
// otherwise ride along with every `@/hooks` consumer, including the app layout.
// Import it from `@/hooks/useZodFormValidator` instead.
