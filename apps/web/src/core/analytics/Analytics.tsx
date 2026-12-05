import config from '@/core/config';

import { UmamiAnalytics } from './providers/umami/UmamiAnalytics';

/**
 * Provider-neutral web analytics entry point.
 *
 * App layouts render this component and never name the analytics vendor. The
 * current provider is Umami; switching providers means adding a sibling under
 * `providers/` and updating this delegation, not editing call sites.
 */
export function Analytics() {
  return <UmamiAnalytics environment={config.deploymentMeta.environment} />;
}
