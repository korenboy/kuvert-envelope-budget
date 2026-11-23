import type { ReactNode } from 'react';
import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import type { ScreenName } from '@/lib/analytics';

import { ScreenNameProvider } from './screen-context';

export type ScreenProps = {
  /** Analytics screen name of this route (screen_viewed is logged by the root layout). */
  screenName: ScreenName;
  children: ReactNode;
  /** Wraps the content in a ScrollView. */
  scroll?: boolean;
  /** Safe-area edges to pad. The tab bar already covers the bottom, so the default is top only. */
  edges?: readonly Edge[];
  className?: string;
  /** Rendered above the content outside the scroll view (e.g. a floating action button). */
  overlay?: ReactNode;
};

/** Safe-area aware screen container: paper background, 20pt padding and 20pt section gaps. */
export function Screen({ screenName, children, scroll = false, edges = ['top'], className = '', overlay }: ScreenProps) {
  return (
    <ScreenNameProvider name={screenName}>
      <SafeAreaView className="flex-1 bg-background" edges={edges}>
        {scroll ? (
          <ScrollView
            className="flex-1"
            contentContainerClassName={`gap-section p-screen pb-28 ${className}`}
            keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View className={`flex-1 gap-section px-screen pt-screen ${className}`}>{children}</View>
        )}
        {overlay}
      </SafeAreaView>
    </ScreenNameProvider>
  );
}

export type ScreenScrollProps = Omit<ScrollViewProps, 'contentContainerStyle'> & { children: ReactNode };

/**
 * The scrolling part of a non-scroll Screen (under a fixed header). It reaches the screen
 * edges and pads its content instead, so card shadows are not clipped at the sides.
 */
export function ScreenScroll({ children, ...props }: ScreenScrollProps) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      {...props}
      className="-mx-screen flex-1"
      contentContainerClassName="gap-section px-screen pb-28 pt-1">
      {children}
    </ScrollView>
  );
}
