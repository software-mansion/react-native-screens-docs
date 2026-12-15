import type { BannerZone } from '@swmansion/t-rex-ui';
import site from '../../site.json';

export const TOP_BAR_BANNER = {
  rotateIntervalMs: 4000,
  hiddenPaths: [`${site.baseUrl}docs`],
  zones: [
    {
      zoneId: 'react-native-screens-topbar-1',
      contentId: 'ea15c4216158c4097b65fe6504a4b3b7',
      fallbackBgColor: '#b5e1f1',
    },
    {
      zoneId: 'react-native-screens-topbar-2',
      contentId: 'ea15c4216158c4097b65fe6504a4b3b7',
      fallbackBgColor: '#b5e1f1',
    },
    {
      zoneId: 'react-native-screens-topbar-3',
      contentId: 'ea15c4216158c4097b65fe6504a4b3b7',
      fallbackBgColor: '#b5e1f1',
    },
  ] satisfies BannerZone[],
};
