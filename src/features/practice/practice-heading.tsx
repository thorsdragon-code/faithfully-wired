import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';

import { AppText } from '@/components/app-text';

export function PracticeHeading({ children }: { children: string }) {
  const heading = useRef<React.ComponentRef<typeof View>>(null);

  useEffect(() => {
    // A new step starts at its heading, without opening the keyboard.
    const frame = requestAnimationFrame(() => {
      if (!heading.current) return;
      if (Platform.OS === 'web') {
        heading.current.focus();
      } else {
        AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <View
      ref={heading}
      accessible
      accessibilityRole="header"
      tabIndex={Platform.OS === 'web' ? -1 : undefined}>
      <AppText variant="title">{children}</AppText>
    </View>
  );
}
