import { withDatabase } from './database';
import { createPracticeRepository } from './practice-repository';

export const practiceRepository = createPracticeRepository(withDatabase);
