import { Tabs } from 'expo-router';

import { Icon, shadowStyle } from '@/components/ui';
import { colors } from '@/constants/theme';
import { useT } from '@/hooks/use-t';
import { light } from '@/lib/haptics';

const TAB_BAR_STYLE = { backgroundColor: colors.surface, borderTopColor: colors.divider, ...shadowStyle('bar') };

export default function TabsLayout() {
  const t = useT();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: TAB_BAR_STYLE,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarAllowFontScaling: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
      screenListeners={{ tabPress: () => light() }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('common:tabs.envelopes'),
          tabBarAccessibilityLabel: t('common:tabs.envelopes'),
          tabBarIcon: ({ focused }) => <Icon name="envelopes" size={24} color={focused ? 'primary' : 'textMuted'} />,
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: t('common:tabs.transactions'),
          tabBarAccessibilityLabel: t('common:tabs.transactions'),
          tabBarIcon: ({ focused }) => <Icon name="receipt" size={24} color={focused ? 'primary' : 'textMuted'} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('common:tabs.settings'),
          tabBarAccessibilityLabel: t('common:tabs.settings'),
          tabBarIcon: ({ focused }) => <Icon name="settings" size={24} color={focused ? 'primary' : 'textMuted'} />,
        }}
      />
    </Tabs>
  );
}
