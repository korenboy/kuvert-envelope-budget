// Dev-only component gallery (redirects home outside __DEV__). Developer tooling: labels here
// are not user-facing, so they are plain strings, not i18n keys.
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BrandMark } from '@/components/brand';
import { AmountField, ErrorState, LoadingState, MoneyText, ProGate, SkeletonRows } from '@/components/common';
import {
  AppText,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  ICON_NAMES,
  IconButton,
  IconTile,
  ListRow,
  ProBadge,
  ProgressBar,
  Screen,
  SegmentedControl,
  SettingsSection,
  Sheet,
  Spinner,
  SwitchRow,
  TextField,
  Toggle,
  type ButtonVariant,
  type TextVariant,
} from '@/components/ui';

const VARIANTS: TextVariant[] = ['display', 'title', 'headline', 'body', 'callout', 'caption', 'micro'];
const BUTTONS: ButtonVariant[] = ['primary', 'secondary', 'outline', 'ghost', 'danger', 'danger-text'];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="gap-3">
      <AppText variant="headline" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

export default function DevGallery() {
  const [segment, setSegment] = useState<'a' | 'b' | 'c'>('a');
  const [toggle, setToggle] = useState(true);
  const [chip, setChip] = useState(true);
  const [amount, setAmount] = useState('');
  const [sheet, setSheet] = useState(false);
  if (!__DEV__) return <Redirect href="/" />;

  return (
    <Screen screenName="dev_gallery" scroll>
      <View className="flex-row items-center gap-3">
        <IconButton icon="chevron-back" variant="soft" color="primary" analyticsId="dev_back" accessibilityLabel="Back" onPress={() => router.back()} />
        <AppText variant="display" accessibilityRole="header">
          Gallery
        </AppText>
      </View>

      <Section title="Brand">
        <View className="flex-row gap-3">
          <BrandMark size={64} accessibilityLabel="Kuvert" />
          <BrandMark size={29} />
        </View>
      </Section>

      <Section title="Type">
        {VARIANTS.map((v) => (
          <AppText key={v} variant={v}>
            {v}
          </AppText>
        ))}
        <AppText tone="muted">muted</AppText>
        <AppText tone="primary">primary</AppText>
        <AppText tone="danger">danger</AppText>
        <MoneyText minor={123456} variant="amount" />
        <MoneyText minor={-4250} dangerWhenNegative weight="semibold" />
        <MoneyText minor={9900} signed tone="success" />
      </Section>

      <Section title="Buttons">
        {BUTTONS.map((v) => (
          <Button key={v} title={v} variant={v} analyticsId="dev_button" onPress={() => {}} />
        ))}
        <Card tone="primary">
          <Button title="inverse" variant="inverse" analyticsId="dev_button" onPress={() => {}} />
        </Card>
        <Button title="Elevated, full width" elevated fullWidth icon="plus" analyticsId="dev_button" onPress={() => {}} />
        <Button title="Loading" loading analyticsId="dev_button" onPress={() => {}} />
        <Button title="Small" size="sm" icon="target" analyticsId="dev_button" onPress={() => {}} />
        <View className="flex-row gap-2">
          <IconButton icon="plus" analyticsId="dev_icon_button" accessibilityLabel="Raised" />
          <IconButton icon="pencil" variant="soft" color="primary" analyticsId="dev_icon_button" accessibilityLabel="Soft" />
          <IconButton icon="x" variant="plain" analyticsId="dev_icon_button" accessibilityLabel="Plain" />
          <IconButton icon="trash" disabled analyticsId="dev_icon_button" accessibilityLabel="Disabled" />
        </View>
      </Section>

      <Section title="Chips, segments, toggles">
        <View className="flex-row flex-wrap gap-2">
          <Chip label="Groceries" leading={<AppText>🛒</AppText>} role="checkbox" selected={chip} analyticsId="dev_chip" onPress={() => setChip(!chip)} />
          <Chip label="Rent" caption="$1,200.00 left" role="radio" analyticsId="dev_chip" onPress={() => {}} />
          <Chip label="Filter" icon="search" analyticsId="dev_chip" onPress={() => {}} />
        </View>
        <SegmentedControl
          accessibilityLabel="Segments"
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'a', label: 'Expense', analyticsId: 'dev_segment_a' },
            { value: 'b', label: 'Income', analyticsId: 'dev_segment_b' },
            { value: 'c', label: 'Other', analyticsId: 'dev_segment_c' },
          ]}
        />
        <Toggle label="Toggle" hint="With a hint" value={toggle} onValueChange={setToggle} analyticsId="dev_toggle" />
      </Section>

      <Section title="Fields">
        <TextField label="Name" placeholder="Groceries" />
        <TextField label="With error" value="x" errorText="Give the envelope a name." />
        <AmountField label="Amount" value={amount} onChangeText={setAmount} />
        <AmountField label="Inline amount" size="inline" value={amount} onChangeText={setAmount} />
      </Section>

      <Section title="Cards and rows">
        <Card className="py-1">
          <ListRow leading={<IconTile emoji="🛒" tone="accent" />} title="Groceries" subtitle="Spent $120.00 of $400.00" trailing={<MoneyText minor={28000} />} />
          <ListRow
            divider
            leading={<IconTile emoji="🎉" tone="danger" />}
            title="Fun"
            subtitle={<Badge label="Overspent" tone="danger" icon="alert" />}
            trailing={<MoneyText minor={-1250} dangerWhenNegative />}
            analyticsId="dev_row"
            onPress={() => {}}
          />
          <ListRow divider leading={<IconTile icon="settings" />} title="Settings row" trailing={<Icon name="chevron-forward" size={18} color="textMuted" />} />
        </Card>
        <SettingsSection title="Settings section" footer="Footer caption">
          <SwitchRow icon="scan-face" title="Face ID lock" badge={<ProBadge label="Pro" locked />} value={false} onValueChange={() => {}} analyticsId="dev_switch" />
        </SettingsSection>
        <Card analyticsId="dev_card" onPress={() => {}} accessibilityLabel="Pressable card">
          <AppText>Pressable card</AppText>
        </Card>
        <View className="flex-row flex-wrap gap-2">
          <Badge label="neutral" />
          <Badge label="primary" tone="primary" />
          <Badge label="danger" tone="danger" />
          <Badge label="warning" tone="warning" />
          <Badge label="success" tone="success" icon="check" />
          <ProBadge label="Pro" />
        </View>
        <ProgressBar value={0.66} accessibilityLabel="66%" />
        <ProgressBar value={1} tone="danger" />
        <ProGate feature="csv_export" lockedLabel="Export CSV">
          <AppText>Unlocked content</AppText>
        </ProGate>
      </Section>

      <Section title="States">
        <Spinner label="Loading…" />
        <LoadingState />
        <SkeletonRows count={2} />
        <EmptyState icon="inbox" title="Nothing here" body="Empty state body." action={{ label: 'Action', analyticsId: 'dev_empty_action', onPress: () => {} }} />
        <ErrorState error={null} code="storage_failed" onRetry={() => {}} retryAnalyticsId="dev_retry" />
        <Button title="Open sheet" variant="outline" analyticsId="dev_open_sheet" onPress={() => setSheet(true)} />
        <Sheet
          visible={sheet}
          onClose={() => setSheet(false)}
          screenName="dev_gallery"
          title="Sheet"
          footer={<Button title="Primary" fullWidth analyticsId="dev_sheet_primary" onPress={() => setSheet(false)} />}>
          <AppText>Sheet content</AppText>
        </Sheet>
      </Section>

      <Section title="Icons">
        <View className="flex-row flex-wrap gap-3">
          {ICON_NAMES.map((name) => (
            <View key={name} className="w-[72px] items-center gap-1">
              <Icon name={name} size={24} />
              <AppText variant="micro" muted className="text-center">
                {name}
              </AppText>
            </View>
          ))}
        </View>
      </Section>
    </Screen>
  );
}
