import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { selectionKeyboardProps } from '@/components/selection-keyboard';
import { borders, colors, layout, radii, shadows, spacing, touchTargets } from '@/theme/tokens';

type CapacityOptionProps = {
  label: string;
  selected: boolean;
  isTabStop: boolean;
  onSelect: () => void;
};

export function CapacityOption({ label, selected, isTabStop, onSelect }: CapacityOptionProps) {
  const [focused, setFocused] = useState(false);

  return (
    <Pressable
      {...selectionKeyboardProps(isTabStop)}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onSelect}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.option,
        selected && styles.selected,
        pressed && styles.pressed,
        focused && styles.focused,
      ]}>
      <View
        accessible={false}
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.radio, selected && styles.selectedRadio]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
      <View style={styles.label}>
        <AppText variant="label">{label}</AppText>
        {selected ? <AppText variant="supporting" tone="accent">Selected</AppText> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    ...shadows.none,
    minHeight: touchTargets.capacity,
    minWidth: touchTargets.minimum,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderWidth: borders.strong,
    borderColor: colors.controlBorder,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.selected, borderColor: colors.accent },
  pressed: { backgroundColor: colors.pressed },
  focused: { outlineColor: colors.accent, outlineWidth: borders.strong, outlineOffset: spacing.xs },
  label: { flex: 1, gap: spacing.xs },
  radio: {
    width: layout.radioSize,
    height: layout.radioSize,
    borderRadius: radii.round,
    borderWidth: borders.strong,
    borderColor: colors.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedRadio: { borderColor: colors.accent },
  radioDot: {
    width: layout.radioDotSize,
    height: layout.radioDotSize,
    borderRadius: radii.round,
    backgroundColor: colors.accent,
  },
});
