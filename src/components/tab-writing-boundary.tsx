import { useFocusEffect } from 'expo-router';
import { createContext, type PropsWithChildren, useCallback, useContext, useState } from 'react';
import { createSaveBeforeNavigation } from '@/lib/navigation/save-before-navigation';

const TabWritingContext = createContext<ReturnType<typeof createSaveBeforeNavigation> | null>(null);

export function TabWritingBoundary({ children }: PropsWithChildren) {
  const [boundary] = useState(createSaveBeforeNavigation);
  return <TabWritingContext value={boundary}>{children}</TabWritingContext>;
}

export function useTabWritingBoundary() { return useContext(TabWritingContext); }

export function useSaveBeforeTabChange(flush: () => Promise<boolean>) {
  const boundary = useTabWritingBoundary();
  useFocusEffect(useCallback(() => boundary?.register(flush), [boundary, flush]));
}
