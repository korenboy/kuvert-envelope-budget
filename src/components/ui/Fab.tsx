import { View } from 'react-native';

import { light } from '@/lib/haptics';

import { Icon } from './Icon';
import type { IconName } from './icon-names';
import { PressableScale, shadowStyle } from './motion';

export type FabProps = {
  accessibilityLabel: string;
  analyticsId: string;
  onPress: () => void;
  icon?: IconName;
};

const FLOATING = shadowStyle('floating');

/** The floating "+" button at the bottom end of a tab (Add transaction). 60pt. */
export function Fab({ accessibilityLabel, analyticsId, onPress, icon = 'plus' }: FabProps) {
  return (
    <View pointerEvents="box-none" className="absolute bottom-5 end-5">
      <PressableScale
        testID={analyticsId}
        onPress={() => {
          light();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={FLOATING}
        className="h-[60px] w-[60px] items-center justify-center rounded-full bg-primary">
        <Icon name={icon} size={28} color="primaryForeground" strokeWidth={2.5} />
      </PressableScale>
    </View>
  );
}
