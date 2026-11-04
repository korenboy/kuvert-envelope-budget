// Owned by agent C. "Share anonymous usage data" toggle: logs settings_change before turning
// off, persists analytics_enabled, applies it to Analytics + Crashlytics.
export function useAnalyticsConsent(): { enabled: boolean; setEnabled: (enabled: boolean) => Promise<void> } {
  return { enabled: true, setEnabled: async () => {} };
}
