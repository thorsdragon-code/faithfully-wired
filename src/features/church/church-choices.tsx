import { useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { selectionKeyboardProps } from '@/components/selection-keyboard';
import { borders, colors, radii, spacing, touchTargets } from '@/theme/tokens';

// Only visibility belongs here. The editor retains writing and choices even while hidden.
export function StageOption({ label, action, children }: PropsWithChildren<{ label: string; action?: string }>) {
  const [expanded, setExpanded] = useState(false);
  return <View style={styles.group}>
    <ActionButton label={expanded ? `Hide ${label}` : action ?? `Show ${label}`} variant="secondary"
      expanded={expanded} onPress={() => setExpanded((open) => !open)} />
    {expanded ? children : null}
  </View>;
}

export function ChurchChoice({ label, selected, onPress, multiple = false, isTabStop = true, disabled = false }: {
  label: string; selected: boolean; onPress: () => void; multiple?: boolean; isTabStop?: boolean; disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return <Pressable {...selectionKeyboardProps(isTabStop && !disabled)} accessibilityRole={multiple ? 'checkbox' : 'radio'} accessibilityLabel={label}
    accessibilityState={{ checked: selected, disabled }} aria-checked={selected} onPress={onPress} disabled={disabled}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.choice, selected && styles.selected, pressed && styles.pressed, focused && styles.focused]}>
    <AppText variant="label">{label}</AppText>
    {selected ? <AppText variant="supporting" tone="accent">Selected</AppText> : null}
  </Pressable>;
}

export function ChurchChoices<T extends string>({ label, options, selected, onSelect, disabled }: {
  label: string; options: readonly { id: T; label: string }[]; selected: T | null; onSelect: (value: T | null) => void; disabled?: boolean;
}) {
  return <View style={styles.group}>
    <AppText variant="brand" accessibilityRole="header">{label}</AppText>
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {options.map((option, index) => <ChurchChoice key={option.id} label={option.label} selected={selected === option.id} disabled={disabled}
        isTabStop={selected === option.id || (selected === null && index === 0)} onPress={() => onSelect(option.id)} />)}
    </View>
    {selected !== null ? <ActionButton label="Clear selection" accessibilityLabel={`Clear selection for ${label}`}
      variant="quiet" disabled={disabled} onPress={() => onSelect(null)} /> : null}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  choice: { minHeight: touchTargets.minimum, padding: spacing.lg, gap: spacing.xs, borderRadius: radii.control,
    borderWidth: borders.strong, borderColor: colors.controlBorder, backgroundColor: colors.surface },
  selected: { borderColor: colors.accent, backgroundColor: colors.selected },
  pressed: { backgroundColor: colors.pressed },
  focused: { outlineColor: colors.accent, outlineWidth: borders.strong, outlineOffset: spacing.xs },
});
