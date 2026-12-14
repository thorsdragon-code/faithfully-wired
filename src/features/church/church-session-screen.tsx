import { router } from 'expo-router';
import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, type ScrollViewInstance, StyleSheet, type TextInputInstance, useWindowDimensions, View } from 'react-native';

import { ActionButton } from '@/components/action-button';
import { AppText } from '@/components/app-text';
import { Screen } from '@/components/screen';
import { useRecordingController, useRecordingOwner, useRecordingPhase } from '@/features/church/audio/recording-context';
import { settleChurchExit } from '@/features/church/church-exit';
import { ChurchStageContent } from '@/features/church/church-stage-content';
import { churchStages, churchWriting, type ChurchSession, type ChurchStage, type ChurchWriting } from '@/features/church/church-types';
import { SaveStatus } from '@/features/journal/save-status';
import { useLocalWriting } from '@/features/journal/use-local-writing';
import { useWritingBoundary, WritingBoundary } from '@/features/journal/writing-boundary';
import { PracticeHeading } from '@/features/practice/practice-heading';
import { churchRepository } from '@/lib/database/repository';
import { spacing } from '@/theme/tokens';

export function ChurchSessionScreen({ sessionId, editing }: { sessionId: number | null; editing: boolean }) {
  const [session, setSession] = useState<ChurchSession | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const workingRef = useRef(false);
  const canNavigate = useCallback(() => !workingRef.current, []);

  // The route is keyed by session. Keep the same editor and buffer across tab changes.
  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!sessionId) throw new Error('Missing session.');
      const saved = await churchRepository.getSession(sessionId);
      if (!saved) throw new Error('Session not found.');
      if (!editing && saved.status === 'active') await churchRepository.resumeSession(sessionId);
      if (mounted) setSession(saved);
    }
    void load().catch(() => { if (mounted) setError(true); });
    return () => { mounted = false; };
  }, [sessionId, editing, attempt]);
  if (!session) return <Screen>
    <PracticeHeading>Church Mode</PracticeHeading>
    <AppText accessibilityLiveRegion="polite">{error ? 'Couldn’t open this Church session yet. Please try again.' : 'Opening Church Mode…'}</AppText>
    {error ? <ActionButton label="Try again" onPress={() => { setError(false); setAttempt((n) => n + 1); }} /> : null}
    <ActionButton label="Return to Church" variant="quiet" onPress={() => router.dismissTo('/church')} />
  </Screen>;
  return <WritingBoundary canNavigate={canNavigate}>
    <ChurchEditor session={session} editing={editing || session.status === 'ended'} workingRef={workingRef} />
  </WritingBoundary>;
}

type EditorProps = { session: ChurchSession; editing: boolean; workingRef: RefObject<boolean> };

function ChurchEditor({ session, editing, workingRef }: EditorProps) {
  const recording = useRecordingController();
  const owner = useRecordingOwner();
  const phase = useRecordingPhase();
  const own = owner === session.id;
  const { fontScale } = useWindowDimensions();
  const notesRef = useRef<TextInputInstance>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const pending = phase === 'requesting' || phase === 'preparing';
  const writing = useLocalWriting(churchWriting(session), (value) => churchRepository.saveSession(session.id, value));
  const { flushAll } = useWritingBoundary();
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closeError, setCloseError] = useState(false);
  const [stageId, setStageId] = useState(session.currentStage);
  const index = churchStages.findIndex((stage) => stage.id === stageId);
  const stage = churchStages[index];
  const record = { pathname: '/church-record' as const, params: { sessionId: session.id } };
  const leaveLabel = editing ? 'Back to record' : 'Leave for later';

  function update<K extends keyof ChurchWriting>(key: K, next: ChurchWriting[K]) {
    writing.update({ ...writing.current(), [key]: next });
  }

  async function perform({ action, stop = false, navigate }: {
    action?: () => Promise<void> | void; stop?: boolean; navigate?: () => void;
  }) {
    if (workingRef.current) return;
    workingRef.current = true;
    setBusy(true);
    setCloseError(false);
    try {
      const saves = settleChurchExit(session.id, stop ? recording : null, flushAll);
      Keyboard.dismiss();
      const { audioSaved, writingSaved } = await saves;
      if (!audioSaved || !writingSaved) {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
        return;
      }
      await action?.();
    } catch {
      setCloseError(true);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      return;
    } finally {
      workingRef.current = false;
      setBusy(false);
    }
    // Release the guard before our own dismiss, which also goes through WritingBoundary.
    navigate?.();
  }

  function goTo(next: ChurchStage, stop = false) {
    void perform({ stop, action: async () => {
      if (next !== stageId) {
        update('currentStage', next);
        try { await writing.flush(); }
        catch {
          // Keep the old screen and the exact responses if the position failed to save.
          update('currentStage', stageId);
          throw new Error('Stage not saved.');
        }
        setStageId(next);
      }
      setChoosing(false);
    } });
  }

  function close() {
    void perform({
      stop: true,
      action: editing ? undefined : () => churchRepository.endSession(session.id),
      navigate: () => router.dismissTo(editing ? record
        : { pathname: '/church-journal', params: { savedSessionId: session.id } }),
    });
  }

  function leave(stop = false) {
    void perform({ stop, navigate: () => router.dismissTo(editing ? record : '/church') });
  }

  function continuing(label: string) {
    if (!owner) return label;
    if (pending) return `${label} · recording may start`;
    if (phase !== 'recording') return `${label} · check recorder above`;
    return `${label} · keep recording`;
  }
  const stopLabel = pending ? 'Cancel start' : 'Stop';

  const next = churchStages[index + 1];
  const previous = churchStages[index - 1];
  const earlyContinue = stage.id === 'arrive' || stage.id === 'worship';
  const forward = next && <ActionButton label={continuing(`Continue to ${next.label}`)}
    variant={owner || editing || stage.id === 'worship' ? 'secondary' : 'primary'}
    disabled={busy} onPress={() => goTo(next.id)} />;
  const saveLabel = editing ? 'Save Changes' : 'Save and close';
  const save = <ActionButton label={own ? `${stopLabel}${editing ? ' and save changes' : ', save and close'}`
    : continuing(saveLabel)} variant={editing || stage.id === 'decompress' ? 'primary' : 'secondary'}
    disabled={busy} onPress={close} />;

  return <Screen key={choosing ? 'stage-choice' : stage.id} scrollRef={scrollRef} avoidKeyboard>
    <View style={styles.group}>
      <PracticeHeading>{choosing ? 'Choose a stage' : stage.label}</PracticeHeading>
      <View style={styles.links}>
        {!choosing && stage.id === 'sermon' && fontScale > 1.5 ?
          <ActionButton label="Write notes" variant="secondary" disabled={busy} onPress={() => notesRef.current?.focus()} /> : null}
        <ActionButton label={choosing ? `Return to ${stage.label}` : 'Choose a stage'} variant="quiet"
          disabled={busy} onPress={() => void perform({ action: () => setChoosing(!choosing) })} />
        <ActionButton label={continuing(leaveLabel)} variant="quiet" disabled={busy} onPress={() => leave()} />
      </View>
      {writing.status === 'error' ? <>
        <SaveStatus status="error" />
        <ActionButton label="Retry saving writing" variant="secondary" disabled={busy} onPress={writing.autosave} />
      </> : closeError ? <AppText accessibilityRole="alert">Couldn’t save this change. Your session is still open. Please try again.</AppText> : null}
      {owner && !own ? <AppText tone="secondary">The recording belongs to another visit. Closing this one leaves that recording alone.</AppText> : null}
      {!choosing && own && (stage.id === 'sermon' || stage.id === 'fellowship') ?
        <ActionButton label={`${stopLabel} and go to ${next.label}`} disabled={busy} onPress={() => goTo(next.id, true)} /> : null}
    </View>
    {choosing ? <View style={styles.group}>
      {churchStages.map((item) => item.id !== stage.id ? <View key={item.id} style={styles.group}>
        {own && (item.id === 'fellowship' || item.id === 'decompress') ?
          <ActionButton label={`${stopLabel} and go to ${item.label}`} disabled={busy} onPress={() => goTo(item.id, true)} /> : null}
        <ActionButton label={continuing(item.label)} variant="secondary" disabled={busy} onPress={() => goTo(item.id)} />
      </View> : null)}
    </View> : <>
      <ChurchStageContent sessionId={session.id} notesRef={notesRef} value={{ ...writing.value, currentStage: stageId }}
        update={update} autosave={writing.autosave} busy={busy}
        leadAction={earlyContinue ? forward : stage.id === 'decompress' ? save : null} />
      <View style={styles.group}>
        {stage.id !== 'worship' && writing.status !== 'error' ? <SaveStatus status={writing.status} /> : null}
        {!earlyContinue ? forward : null}
        {own && previous?.id === 'fellowship' ?
          <ActionButton label={`${stopLabel} and go to Fellowship`} disabled={busy} onPress={() => goTo('fellowship', true)} /> : null}
        {previous ? <ActionButton label={continuing(`Back to ${previous.label}`)} variant="quiet"
          disabled={busy} onPress={() => goTo(previous.id)} /> : null}
        {own ? <ActionButton label={`${stopLabel} and ${editing ? 'return to record' : 'leave for later'}`}
          variant="secondary" disabled={busy} onPress={() => leave(true)} /> : null}
        {stage.id !== 'decompress' ? save : null}
        {!editing ? <AppText variant="supporting" tone="secondary">Leave to resume later. Save and close ends this visit and opens Church Journal.</AppText> : null}
      </View>
    </>}
  </Screen>;
}

const styles = StyleSheet.create({
  group: { gap: spacing.md },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
