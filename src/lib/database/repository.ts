import { withDatabase } from './database';
import { createPracticeRepository } from './practice-repository';
import { createJournalRepository } from './journal-repository';
import { createChurchRepository } from './church-repository';
import { createRecordingRepository } from './recording-repository';

export const practiceRepository = createPracticeRepository(withDatabase);
export const journalRepository = createJournalRepository(withDatabase);
export const churchRepository = createChurchRepository(withDatabase);
export const recordingRepository = createRecordingRepository(withDatabase);
