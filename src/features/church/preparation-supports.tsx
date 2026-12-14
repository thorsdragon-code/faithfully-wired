import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { ReflectionField } from '@/components/reflection-field';
import { ChurchChoice, StageOption } from '@/features/church/church-choices';
import { suggestedSupports, type FocusSupport } from '@/features/church/church-types';
import { churchRepository } from '@/lib/database/repository';
import { spacing } from '@/theme/tokens';

export function SelectedSupports({ selected }: { selected: FocusSupport[] }) {
  if (!selected.length) return null;
  return <View style={styles.reminder}>
    <AppText variant="label" accessibilityRole="header">For this visit</AppText>
    {selected.map((support) => <AppText key={support.key}>{support.label}</AppText>)}
  </View>;
}

export function PreparationSupports({ selected, onChange, disabled }: {
  selected: FocusSupport[]; onChange: (value: FocusSupport[]) => void; disabled: boolean;
}) {
  const [personal, setPersonal] = useState<FocusSupport[]>([]);
  const [custom, setCustom] = useState('');
  const [added, setAdded] = useState<FocusSupport | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const adding = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    void churchRepository.listPersonalSupports().then((options) => { if (mounted.current) setPersonal(options); })
      .catch(() => { if (mounted.current) setLoadError(true); });
    return () => { mounted.current = false; };
  }, [attempt]);
  // Historical labels win over a preference that may be renamed in a future version.
  const options = [...suggestedSupports, ...personal].map((option) => selected.find((item) => item.key === option.key) ?? option);
  for (const item of selected) if (!options.some((option) => option.key === item.key)) options.push(item);
  const addedSelected = selected.some((item) => item.key === added?.key);

  function toggle(option: FocusSupport, chosen: boolean) {
    onChange(chosen ? selected.filter((item) => item.key !== option.key) : [...selected, option]);
  }

  async function add() {
    if (!custom.trim() || adding.current) return;
    adding.current = true; setBusy(true); setSaveError(false);
    try {
      const support = await churchRepository.addPersonalSupport(custom);
      if (mounted.current) {
        setPersonal((previous) => previous.some((item) => item.key === support.key) ? previous : [...previous, support]);
        setAdded(support);
        setCustom('');
      }
    } catch { if (mounted.current) setSaveError(true); }
    finally { adding.current = false; if (mounted.current) setBusy(false); }
  }
  return <View style={styles.group}>
    <AppText variant="brand" accessibilityRole="header">What might help you today?</AppText>
    <SelectedSupports selected={selected} />
    <AppText tone="secondary">Choose any that help, or skip them all.</AppText>
    {options.map((option) => {
      const chosen = selected.some((item) => item.key === option.key);
      return <ChurchChoice key={option.key} label={option.label} multiple selected={chosen} disabled={disabled}
        onPress={() => toggle(option, chosen)} />;
    })}
    {loadError ? <><AppText accessibilityRole="alert">Couldn’t load your personal supports.</AppText>
      <ActionButton label="Try loading supports again" variant="quiet" onPress={() => { setLoadError(false); setAttempt((n) => n + 1); }} /></> : null}
    <StageOption label="personal support entry" action="Add a personal support">
      <AppText tone="secondary">Save a reusable option, then choose whether to use it this visit.</AppText>
      <ReflectionField label="Your own support (optional)" lines={1} value={custom} editable={!busy && !disabled}
        onChangeText={(text) => { setCustom(text); setAdded(null); setSaveError(false); }} />
      <ActionButton label={busy ? 'Saving option…' : 'Save as an option'} variant="secondary"
        disabled={disabled || busy || !custom.trim()} onPress={() => { void add(); }} />
      {saveError ? <AppText accessibilityRole="alert">Couldn’t save this option. Your text is still here. Please try again.</AppText> : null}
      {added ? <>
        <AppText accessibilityLiveRegion="polite">“{added.label}” saved. {addedSelected ? 'Selected for this visit.' : 'Not selected for this visit.'}</AppText>
        <ActionButton label={addedSelected ? 'Remove from this visit' : 'Use it this visit'}
          variant="secondary" disabled={disabled} onPress={() => toggle(added, addedSelected)} />
      </> : null}
    </StageOption>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  reminder: { gap: spacing.sm },
});
