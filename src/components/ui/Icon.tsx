import type { LucideIcon } from 'lucide-react-native';
import MailGlyph from 'lucide-react-native/icons/mail';
import ReceiptGlyph from 'lucide-react-native/icons/receipt';
import SettingsGlyph from 'lucide-react-native/icons/settings';
import PlusGlyph from 'lucide-react-native/icons/plus';
import MinusGlyph from 'lucide-react-native/icons/minus';
import CheckGlyph from 'lucide-react-native/icons/check';
import CircleCheckGlyph from 'lucide-react-native/icons/circle-check';
import XGlyph from 'lucide-react-native/icons/x';
import TrashGlyph from 'lucide-react-native/icons/trash';
import PencilGlyph from 'lucide-react-native/icons/pencil';
import ArchiveGlyph from 'lucide-react-native/icons/archive';
import ArchiveArrowUpGlyph from 'lucide-react-native/icons/archive-arrow-up';
import ArrowLeftRightGlyph from 'lucide-react-native/icons/arrow-left-right';
import ArrowUpGlyph from 'lucide-react-native/icons/arrow-up';
import ArrowDownGlyph from 'lucide-react-native/icons/arrow-down';
import LockGlyph from 'lucide-react-native/icons/lock';
import SparklesGlyph from 'lucide-react-native/icons/sparkles';
import CrownGlyph from 'lucide-react-native/icons/crown';
import FileDownGlyph from 'lucide-react-native/icons/file-down';
import ShieldCheckGlyph from 'lucide-react-native/icons/shield-check';
import FileTextGlyph from 'lucide-react-native/icons/file-text';
import StarGlyph from 'lucide-react-native/icons/star';
import RefreshCwGlyph from 'lucide-react-native/icons/refresh-cw';
import CoinsGlyph from 'lucide-react-native/icons/coins';
import InfoGlyph from 'lucide-react-native/icons/info';
import SearchGlyph from 'lucide-react-native/icons/search';
import CalendarGlyph from 'lucide-react-native/icons/calendar';
import CircleExclamationPointGlyph from 'lucide-react-native/icons/circle-exclamation-point';
import WandSparklesGlyph from 'lucide-react-native/icons/wand-sparkles';
import TargetGlyph from 'lucide-react-native/icons/target';
import InboxGlyph from 'lucide-react-native/icons/inbox';
import ScanFaceGlyph from 'lucide-react-native/icons/scan-face';
import CodeGlyph from 'lucide-react-native/icons/code';
import SendGlyph from 'lucide-react-native/icons/send';
import WalletGlyph from 'lucide-react-native/icons/wallet';
import PiggyBankGlyph from 'lucide-react-native/icons/piggy-bank';
import HandCoinsGlyph from 'lucide-react-native/icons/hand-coins';
import ExternalLinkGlyph from 'lucide-react-native/icons/external-link';
import ChartBarGlyph from 'lucide-react-native/icons/chart-bar';
import ChevronUpGlyph from 'lucide-react-native/icons/chevron-up';
import ChevronDownGlyph from 'lucide-react-native/icons/chevron-down';
import ChevronLeftGlyph from 'lucide-react-native/icons/chevron-left';
import ChevronRightGlyph from 'lucide-react-native/icons/chevron-right';
import ArrowLeftGlyph from 'lucide-react-native/icons/arrow-left';
import { I18nManager } from 'react-native';

import { colors, type ColorToken } from '@/constants/theme';

import { shouldMirrorIcon, type IconName } from './icon-names';

// The one place that maps names to glyphs. Deep imports keep the other lucide icons out of
// the bundle. Directional icons are drawn for LTR (see icon-names.ts).
const GLYPHS: Record<IconName, LucideIcon> = {
  envelopes: MailGlyph,
  receipt: ReceiptGlyph,
  settings: SettingsGlyph,
  plus: PlusGlyph,
  minus: MinusGlyph,
  check: CheckGlyph,
  'circle-check': CircleCheckGlyph,
  x: XGlyph,
  trash: TrashGlyph,
  pencil: PencilGlyph,
  archive: ArchiveGlyph,
  'archive-restore': ArchiveArrowUpGlyph,
  'arrow-left-right': ArrowLeftRightGlyph,
  'move-up': ArrowUpGlyph,
  'move-down': ArrowDownGlyph,
  lock: LockGlyph,
  sparkles: SparklesGlyph,
  crown: CrownGlyph,
  'file-down': FileDownGlyph,
  'shield-check': ShieldCheckGlyph,
  'file-text': FileTextGlyph,
  star: StarGlyph,
  'refresh-cw': RefreshCwGlyph,
  coins: CoinsGlyph,
  info: InfoGlyph,
  search: SearchGlyph,
  calendar: CalendarGlyph,
  alert: CircleExclamationPointGlyph,
  'wand-sparkles': WandSparklesGlyph,
  target: TargetGlyph,
  inbox: InboxGlyph,
  'scan-face': ScanFaceGlyph,
  code: CodeGlyph,
  mail: SendGlyph,
  wallet: WalletGlyph,
  'piggy-bank': PiggyBankGlyph,
  'hand-coins': HandCoinsGlyph,
  'external-link': ExternalLinkGlyph,
  'chart-bar': ChartBarGlyph,
  'chevron-up': ChevronUpGlyph,
  'chevron-down': ChevronDownGlyph,
  'chevron-back': ChevronLeftGlyph,
  'chevron-forward': ChevronRightGlyph,
  'arrow-back': ArrowLeftGlyph,
};

const MIRRORED = { transform: [{ scaleX: -1 }] } as const;

export type IconProps = {
  name: IconName;
  size?: number;
  /** A color token from theme.ts. */
  color?: ColorToken;
  strokeWidth?: number;
};

/**
 * The only way to show an icon (never a text glyph or emoji). Icons are decorative: the
 * pressable around them carries the accessibility label. Directional icons mirror in RTL.
 */
export function Icon({ name, size = 20, color = 'text', strokeWidth = 2 }: IconProps) {
  const Glyph = GLYPHS[name];
  return (
    <Glyph
      size={size}
      color={colors[color]}
      strokeWidth={strokeWidth}
      style={shouldMirrorIcon(name, I18nManager.isRTL ? 'rtl' : 'ltr') ? MIRRORED : undefined}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
