// Owned by agent C. CSV export (Pro) via expo-file-system + expo-sharing.
// The caller checks hasFeature('csv_export') first (requirePro otherwise).
import { useState } from 'react';

import type { AppErrorCode } from '@/lib/errors';

export type CsvExportResult = { status: 'shared'; rows: number } | { status: 'cancelled' } | { status: 'failed'; code: AppErrorCode };

export function useCsvExport(): { exportCsv: () => Promise<CsvExportResult>; exporting: boolean } {
  const [exporting] = useState(false);
  return { exportCsv: async () => ({ status: 'failed', code: 'export_failed' }), exporting };
}
