import { useLocale } from 'next-intl';
import { getLangDir } from '@/i18n/runtime/get-lang-dir';

export function useLangDir() {
  const locale = useLocale();
  const direction = getLangDir(locale);

  return direction;
}
