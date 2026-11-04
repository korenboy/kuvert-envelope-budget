// Onboarding envelope templates (SPEC §4.1 step 3). Labels: i18n `onboarding:templates.<id>`.
export type EnvelopeTemplate = { id: string; emoji: string; preselected: boolean };

export const ENVELOPE_TEMPLATES: readonly EnvelopeTemplate[] = [
  { id: 'rent', emoji: '🏠', preselected: true },
  { id: 'groceries', emoji: '🛒', preselected: true },
  { id: 'utilities', emoji: '💡', preselected: true },
  { id: 'phone_internet', emoji: '📱', preselected: false },
  { id: 'transport', emoji: '⛽', preselected: true },
  { id: 'insurance', emoji: '🛡️', preselected: false },
  { id: 'dining_out', emoji: '🍽️', preselected: false },
  { id: 'fun', emoji: '🎉', preselected: true },
  { id: 'shopping', emoji: '🛍️', preselected: false },
  { id: 'subscriptions', emoji: '🔁', preselected: false },
  { id: 'health', emoji: '🩺', preselected: false },
  { id: 'gifts', emoji: '🎁', preselected: false },
  { id: 'emergency_fund', emoji: '🧯', preselected: false },
  { id: 'savings', emoji: '🐷', preselected: true },
  { id: 'vacation', emoji: '🏖️', preselected: false },
];

/** Emoji choices for custom envelopes and the edit sheet. */
export const ENVELOPE_EMOJIS: readonly string[] = [
  '✉️', '🏠', '🛒', '💡', '📱', '⛽', '🚗', '🚌', '🛡️', '🍽️', '☕', '🎉', '🛍️', '🔁', '🩺', '💊',
  '🎁', '🧯', '🐷', '🏖️', '✈️', '🎓', '👶', '🐶', '💇', '🏋️', '🎮', '📚', '🎵', '🧾', '💳', '🏦',
];

export const DEFAULT_ENVELOPE_EMOJI = '✉️';
