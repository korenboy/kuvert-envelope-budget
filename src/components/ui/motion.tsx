import { Platform, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { shadow, shadowElevation, type ShadowToken } from '@/constants/theme';

/**
 * A shadow token as a style. boxShadow needs Android 9 (API 28) or later; older Android
 * versions get the matching elevation instead. iOS and web always use boxShadow.
 */
export function shadowStyle(token: ShadowToken): ViewStyle {
  if (Platform.OS === 'android' && typeof Platform.Version === 'number' && Platform.Version < 28) {
    return { elevation: shadowElevation[token] };
  }
  return { boxShadow: shadow[token] };
}

const PRESS_IN = { duration: 120 };
const RELEASE_SPRING = { damping: 14, stiffness: 320, mass: 0.6 };

/**
 * Press feedback: scale to 0.97 with a slight fade over 120ms, then spring back. With the
 * OS "Reduce Motion" setting on, only the fade remains.
 */
export function usePressFeedback() {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: scale.get() }] }));

  return {
    style,
    onPressIn: () => {
      if (!reduceMotion) scale.set(withTiming(0.97, PRESS_IN));
      opacity.set(withTiming(0.88, PRESS_IN));
    },
    onPressOut: () => {
      scale.set(reduceMotion ? 1 : withSpring(1, RELEASE_SPRING));
      opacity.set(withTiming(1, PRESS_IN));
    },
  };
}

/** A short "pop" (1 → 1.12 → 1), e.g. when a chip gets selected. Off with Reduce Motion. */
export function useBounce() {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return {
    style,
    bounce: () => {
      if (reduceMotion) return;
      scale.set(withSequence(withTiming(1.12, { duration: 90 }), withSpring(1, RELEASE_SPRING)));
    },
  };
}

const LIST_LAYOUT = LinearTransition.duration(220);
const LIST_ENTERING = FadeIn.duration(180);
const LIST_EXITING = FadeOut.duration(140);

/**
 * Layout animation props for an Animated.View in a changing list (reordering, rows
 * appearing): siblings slide, the view fades in and out. Empty with Reduce Motion on.
 */
export function useListMotion() {
  const reduceMotion = useReducedMotion();
  return reduceMotion ? {} : { layout: LIST_LAYOUT, entering: LIST_ENTERING, exiting: LIST_EXITING };
}

const ENTER_DURATION = 240;
const ENTER_STAGGER = 60;
/** Only the first items are staggered; later ones enter with the third one. */
const ENTER_MAX_STAGGERED = 3;

/**
 * A short fade-and-rise for cards when a screen mounts: `enter(index)` gives the entering
 * animation of the index-th card. No animation with Reduce Motion on.
 */
export function useEnterMotion() {
  const reduceMotion = useReducedMotion();
  return (index: number) =>
    reduceMotion
      ? {}
      : {
          entering: FadeInDown.duration(ENTER_DURATION).delay(Math.min(index, ENTER_MAX_STAGGERED - 1) * ENTER_STAGGER),
        };
}

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  className?: string;
  /** Style of the pressable itself (e.g. a shadow). */
  style?: StyleProp<ViewStyle>;
  /**
   * Layout of the animated wrapper (alignSelf, width, flex). The wrapper takes no className:
   * NativeWind does not style Reanimated components, so it gets plain styles only.
   */
  containerStyle?: StyleProp<ViewStyle>;
};

/** A Pressable with the standard press feedback. Low level: screens use Button/ListRow/Card. */
export function PressableScale({ containerStyle, onPressIn, onPressOut, ...props }: PressableScaleProps) {
  const feedback = usePressFeedback();
  return (
    <Animated.View style={[containerStyle, feedback.style]}>
      <Pressable
        {...props}
        onPressIn={(event) => {
          feedback.onPressIn();
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          feedback.onPressOut();
          onPressOut?.(event);
        }}
      />
    </Animated.View>
  );
}
