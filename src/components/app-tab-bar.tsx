import type { BottomTabBarProps } from 'expo-router/tabs';
import { useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { selectionKeyboardProps } from '@/components/selection-keyboard';
import { useTabWritingBoundary } from '@/components/tab-writing-boundary';
import { borders, colors, layout, radii, shadows, spacing, touchTargets } from '@/theme/tokens';

export function AppTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { fontScale } = useWindowDimensions();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const writing = useTabWritingBoundary();

  // Five wrapped rows at maximum type can cover the entire editor above the keyboard.
  return (
    <View style={[styles.surface, { paddingBottom: Math.max(insets.bottom, spacing.sm),
      paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView horizontal style={styles.scroller} keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.tabContent}>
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
                Keyboard.dismiss();
                const navigate = () => {
                  const event = emitter.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!selected && !event.defaultPrevented) {
                    navigateToTab(route.key);
                  }
                };
                if (writing) void writing.run(navigate);
                else navigate();
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [
                styles.tab,
                { minWidth: Math.max(touchTargets.minimum, layout.navigationItemMinWidth * fontScale) },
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
      </ScrollView>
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
    flexShrink: 0,
  },
  tabContent: { flexGrow: 1 },
  scroller: { flexGrow: 0, alignSelf: 'center', width: '100%', maxWidth: layout.navigationMaxWidth },
  tabs: {
    flexGrow: 1,
    flexDirection: 'row',
    paddingHorizontal: spacing.xs,
  },
  tab: {
    flexGrow: 1,
    flexShrink: 0,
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
