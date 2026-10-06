import type { BottomTabBarProps } from 'expo-router/tabs';
import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { selectionKeyboardProps } from '@/components/selection-keyboard';
import { borders, colors, layout, radii, shadows, spacing, touchTargets } from '@/theme/tokens';

export function AppTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const { fontScale } = useWindowDimensions();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  return (
    <View
      style={[
        styles.surface,
        {
          paddingBottom: Math.max(insets.bottom, spacing.sm),
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}>
      <View accessibilityRole="tablist" accessibilityLabel="Main navigation" style={styles.tabs}>
        {state.routes.map((route, index) => {
          const selected = state.index === index;
          const label = descriptors[route.key].options.title ?? route.name;

          return (
            <Pressable
              {...selectionKeyboardProps(selected)}
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              aria-selected={selected}
              onFocus={() => setFocusedKey(route.key)}
              onBlur={() => setFocusedKey(null)}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!selected && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              }}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [
                styles.tab,
                // Reflow rather than shrink or truncate labels at larger system text sizes.
                { minWidth: layout.navigationItemMinWidth * fontScale },
                selected && styles.selected,
                pressed && styles.pressed,
                focusedKey === route.key && styles.focused,
              ]}>
              <AppText
                variant={selected ? 'navigationSelected' : 'navigation'}
                tone={selected ? 'accent' : 'secondary'}
                style={[styles.label, selected && styles.selectedLabel]}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    ...shadows.none,
    backgroundColor: colors.surface,
    borderTopWidth: borders.thin,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'center',
    width: '100%',
    maxWidth: layout.navigationMaxWidth,
    paddingHorizontal: spacing.xs,
    rowGap: spacing.xs,
  },
  tab: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.small,
    borderWidth: borders.strong,
    borderColor: colors.transparent,
  },
  selected: { backgroundColor: colors.selected },
  pressed: { backgroundColor: colors.pressed },
  focused: { borderColor: colors.accent },
  label: { textAlign: 'center' },
  selectedLabel: { textDecorationLine: 'underline' },
});
