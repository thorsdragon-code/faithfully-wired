import type { PropsWithChildren, ReactNode, Ref } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme/tokens';

type ScreenProps = PropsWithChildren<{
  scrollRef?: Ref<React.ComponentRef<typeof ScrollView>>;
  header?: ReactNode;
  includeBottomInset?: boolean;
  avoidKeyboard?: boolean;
}>;

export function Screen({
  scrollRef,
  children,
  header,
  includeBottomInset = false,
  avoidKeyboard = false,
}: ScreenProps) {
  const { fontScale } = useWindowDimensions();
  const scrollHeader = fontScale > 1.5;
  const heading = header ? <View style={styles.header}>{header}</View> : null;
  const content = (
    <SafeAreaView
      edges={includeBottomInset ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}
      style={styles.safeArea}>
      {!scrollHeader ? heading : null}
      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        // React Native Web also considers tabbing to an off-screen field a scroll.
        keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
        contentContainerStyle={styles.scrollContent}>
        {scrollHeader ? heading : null}
        <View style={styles.content}>{children}</View>
      </ScrollView>
    </SafeAreaView>
  );

  return avoidKeyboard ? (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.safeArea}>
      {content}
    </KeyboardAvoidingView>
  ) : content;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  header: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  content: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
    gap: spacing.xxl,
  },
});
