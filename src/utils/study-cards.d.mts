export type StudyCard = { id: string; front: string; back: string };
export const MAX_STUDY_CARDS: number;
export function validateStudyCards(value: unknown): StudyCard[];
export function parseStudyCards(raw: string): StudyCard[];
export function parseBulkStudyCards(text: string): StudyCard[];
export function randomIndex(length: number, cryptoSource?: Crypto): number;
export function createQuizRound(cards: StudyCard[], limit?: number, chooseIndex?: (length: number) => number): Array<{ cardId: string; question: string; answer: string; options: string[] }>;
