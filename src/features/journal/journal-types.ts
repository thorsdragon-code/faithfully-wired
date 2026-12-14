export const soapSections = [
  { id: 'scripture', label: 'Scripture' },
  { id: 'observation', label: 'Observation' },
  { id: 'application', label: 'Application' },
  { id: 'prayer', label: 'Prayer' },
] as const;

export type SoapSection = (typeof soapSections)[number]['id'];

export type JournalEntry = {
  id: number;
  createdAt: string;
  updatedAt: string;
  title: string | null;
  source: 'manual' | 'practice';
  // Freeform is retained only to read/edit existing prototype records losslessly.
  format: 'soap' | 'practice' | 'freeform';
  linkedPracticeSessionId: number | null;
  freeform: string;
  scripture: string;
  observation: string;
  application: string;
  prayer: string;
  currentSection: SoapSection;
};

export type JournalWriting = Pick<JournalEntry,
  'freeform' | 'scripture' | 'observation' | 'application' | 'prayer' | 'currentSection'>;

export type JournalListEntry = Pick<JournalEntry, 'id' | 'createdAt' | 'title'>;

export type FollowUp = {
  id: number;
  entryId: number;
  text: string;
  createdAt: string;
  updatedAt: string;
};

export function journalDate(date: string, includeTime = false) {
  const value = new Date(date);
  return includeTime
    ? value.toLocaleString(undefined, { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : value.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}
