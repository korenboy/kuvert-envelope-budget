import { View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';
import type { IconName } from './icon-names';

export type EmptyStateAction = {
  label: string;
  onPress: () => void;
  analyticsId: string;
  icon?: IconName;
};

export type EmptyStateProps = {
  icon: IconName;
  title: string;
  body?: string;
  action?: EmptyStateAction;
};

/** A kraft circle with an icon, a headline, a short muted text and an optional action. */
export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  return (
    <View className="items-center gap-2 px-4 py-8">
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="mb-2 h-20 w-20 items-center justify-center rounded-full bg-accent-soft">
        <Icon name={icon} size={34} color="primary" />
      </View>
      <AppText variant="headline" className="text-center" accessibilityRole="header">
        {title}
      </AppText>
      {body !== undefined ? (
        <AppText muted className="max-w-[300px] text-center">
          {body}
        </AppText>
      ) : null}
      {action !== undefined ? (
        <View className="mt-3">
          <Button title={action.label} icon={action.icon} analyticsId={action.analyticsId} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}
