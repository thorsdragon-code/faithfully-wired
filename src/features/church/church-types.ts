import type { Capacity } from '../capacity/capacity';

export const churchStages = [
  { id: 'prepare', label: 'Prepare' }, { id: 'arrive', label: 'Arrive' },
  { id: 'worship', label: 'Worship' }, { id: 'sermon', label: 'Sermon' },
  { id: 'fellowship', label: 'Fellowship' }, { id: 'decompress', label: 'Decompress' },
] as const;
export type ChurchStage = (typeof churchStages)[number]['id'];

export const sleepChoices = ['Restful', 'Mixed', 'Difficult', 'Prefer not to say'] as const;
export const postServiceChoices = ['Drained', 'About the same', 'Steadier', 'Something else', 'Prefer not to say'] as const;
export type FocusSupport = { key: string; label: string };
export const suggestedSupports: FocusSupport[] = [
  { key: 'fidget', label: 'Fidget' }, { key: 'earplugs', label: 'Earplugs or headphones' },
  { key: 'water', label: 'Water' }, { key: 'seat', label: 'A familiar seat' },
  { key: 'trusted-person', label: 'Support from someone I trust' },
];

export type ChurchWriting = {
  currentStage: ChurchStage;
  sleepQuality: (typeof sleepChoices)[number] | null;
  preparationNotes: string;
  selectedFocusSupports: FocusSupport[];
  sermonNotes: string;
  fellowshipCapacity: Capacity | null;
  fellowshipNotes: string;
  postServiceState: (typeof postServiceChoices)[number] | null;
  decompressNotes: string;
  decompressionSupports: string;
};
export type ChurchSession = ChurchWriting & {
  title: string | null;
  id: number; startedAt: string; updatedAt: string; endedAt: string | null; status: 'active' | 'ended';
};
export type ChurchSessionListItem = Pick<ChurchSession, 'id' | 'startedAt' | 'updatedAt' | 'status' | 'title' | 'currentStage'>;

export type ChurchJournalItem = ChurchSessionListItem & { recordingCount: number };

export function churchWriting(session: ChurchSession): ChurchWriting {
  const { currentStage, sleepQuality, preparationNotes, selectedFocusSupports, sermonNotes,
    fellowshipCapacity, fellowshipNotes, postServiceState, decompressNotes, decompressionSupports } = session;
  return { currentStage, sleepQuality, preparationNotes, selectedFocusSupports, sermonNotes,
    fellowshipCapacity, fellowshipNotes, postServiceState, decompressNotes, decompressionSupports };
}
