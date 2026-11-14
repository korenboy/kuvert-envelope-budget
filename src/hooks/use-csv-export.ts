// Owned by agent C. CSV export via expo-file-system + expo-sharing.
// The caller shows failures with useReportError().report(result.code, result.error) (that
// records the error once).
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useRef, useState } from 'react';

import { breadcrumb, rowsBucket, track } from '@/lib/analytics';
import { useData } from '@/lib/data/DataProvider';
import type { AppErrorCode } from '@/lib/errors';
import { buildTransactionsCsv, CSV_MIME_TYPE, CSV_UTI, csvFileName } from '@/lib/export/csv';

export type CsvExportResult =
  | { status: 'shared'; rows: number }
  | { status: 'cancelled' }
  | { status: 'failed'; code: AppErrorCode; error?: unknown };

export function useCsvExport(): { exportCsv: () => Promise<CsvExportResult>; exporting: boolean } {
  const { budget, settings, clock } = useData();
  const [exporting, setExporting] = useState(false);
  const busy = useRef(false);

  const exportCsv = useCallback(async (): Promise<CsvExportResult> => {
    if (busy.current) return { status: 'cancelled' };
    busy.current = true;
    setExporting(true);
    let rows = 0;
    try {
      breadcrumb('csv export start');
      const [data, current] = await Promise.all([budget.load(), settings.get()]);
      rows = data.transactions.length;
      if (rows === 0) {
        track({ name: 'csv_export', params: { rows_bucket: '0', success: false } });
        return { status: 'failed', code: 'export_no_rows' };
      }
      const csv = buildTransactionsCsv(data.transactions, data.envelopes, current.currency ?? 'USD');
      const file = new File(Paths.cache, csvFileName(clock.today()));
      if (file.exists) file.delete();
      file.create();
      await file.write(csv);
      if (!(await Sharing.isAvailableAsync())) throw new Error('sharing_unavailable');
      // iOS resolves when the share sheet closes; it does not report whether the user cancelled.
      await Sharing.shareAsync(file.uri, { mimeType: CSV_MIME_TYPE, UTI: CSV_UTI });
      track({ name: 'csv_export', params: { rows_bucket: rowsBucket(rows), success: true } });
      track({ name: 'feature_used', params: { feature: 'csv_export' } });
      return { status: 'shared', rows };
    } catch (error) {
      track({ name: 'csv_export', params: { rows_bucket: rowsBucket(rows), success: false } });
      return { status: 'failed', code: 'export_failed', error };
    } finally {
      busy.current = false;
      setExporting(false);
    }
  }, [budget, settings, clock]);

  return { exportCsv, exporting };
}
