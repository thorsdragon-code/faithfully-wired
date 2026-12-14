import type { Capacity } from '../capacity/capacity';

export type SessionStatus = 'active' | 'unfinished' | 'completed';
export type CompletionReason = 'final' | 'chosen';

export type PracticeSession = {
  id: number;
  startedAt: string;
  updatedAt: string;
  completedAt: string | null;
  capacity: Capacity;
  scriptureReference: string;
  translation: string;
  contentId: string;
  status: SessionStatus;
  currentStepId: string;
  completionReason: CompletionReason | null;
};

export type SavedResponse = {
  id: number;
  stepId: string;
  stepType: 'reflection' | 'prayer';
  stepLabel: string;
  prompt: string;
  originalText: string;
  text: string;
  revisionId: number | null;
  pendingText: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SessionDetail = {
  session: PracticeSession;
  responses: SavedResponse[];
  journalEntryId: number | null;
};

export function parseSessionId(value: unknown): number | null {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : null;
}
