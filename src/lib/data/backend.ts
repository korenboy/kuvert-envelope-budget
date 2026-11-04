// The bundle of repositories a backend (memory or SQLite) provides. CONTRACT (lead).
import type {
  AssignmentRepository,
  BudgetRepository,
  ChangeFeed,
  Clock,
  DevControls,
  EnvelopeRepository,
  PayeeRuleRepository,
  SettingsRepository,
  TransactionRepository,
} from './repositories.ts';

export type DataBackend = {
  kind: 'memory' | 'sqlite';
  envelopes: EnvelopeRepository;
  transactions: TransactionRepository;
  assignments: AssignmentRepository;
  payeeRules: PayeeRuleRepository;
  settings: SettingsRepository;
  budget: BudgetRepository;
  changes: ChangeFeed;
  clock: Clock;
  /** Non-null only in __DEV__ builds. */
  dev: DevControls | null;
};
