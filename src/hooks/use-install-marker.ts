// Founder marker (SPEC §2, owner decision 2026-11-12). Once per launch, passes the running app
// version to settings.markInstall: the first launch stores founder + install_version so v1.1 can
// grandfather everyone who installed the free release; later launches change nothing.
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useEffect } from 'react';

import { breadcrumb } from '@/lib/analytics';
import { useData } from '@/lib/data/DataProvider';

export function useInstallMarker(): void {
  const { settings } = useData();
  useEffect(() => {
    const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '';
    settings.markInstall(version).then(
      (written) => {
        if (written) breadcrumb('install marker written');
      },
      // A write failure is already logged as db_error by the DataProvider; the next launch retries.
      () => breadcrumb('install marker failed'),
    );
  }, [settings]);
}
