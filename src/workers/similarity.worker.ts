type CheckMessage = { id: number; type: 'compare'; text: string; reference: string };
type ResultMessage = { id: number; score: number; matches: Array<{ userText: string; sourceSnippet: string; similarity: number }> };

function shingles(value: string, size = 3): Set<string> {
  const words = value.toLocaleLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu) ?? [];
  const result = new Set<string>();
  for (let i = 0; i <= words.length - size; i += 1) result.add(words.slice(i, i + size).join(' '));
  return result;
}

function similarity(left: Set<string>, right: Set<string>): number {
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  for (const value of left) if (right.has(value)) intersection += 1;
  return intersection / (left.size + right.size - intersection);
}

function sentences(value: string): string[] {
  return value.match(/[^.!?\n]+[.!?]?/g)?.map((part) => part.trim()).filter((part) => (part.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) >= 6) ?? [];
}

self.onmessage = (event: MessageEvent<CheckMessage>) => {
  const { id, text, reference } = event.data;
  const referenceSentences = sentences(reference);
  const matches = sentences(text).map((userText) => {
    const userShingles = shingles(userText);
    let best = { sourceSnippet: '', similarity: 0 };
    for (const sourceSnippet of referenceSentences) {
      const score = similarity(userShingles, shingles(sourceSnippet));
      if (score > best.similarity) best = { sourceSnippet, similarity: score };
    }
    return { userText, ...best };
  })
    .filter((match) => match.similarity >= 0.12).sort((a, b) => b.similarity - a.similarity);
  const totalWords = Math.max(1, (text.match(/[\p{L}\p{N}]+/gu) ?? []).length);
  const matchedWords = matches.reduce((sum, match) => sum + (match.userText.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) * match.similarity, 0);
  const result: ResultMessage = { id, score: Math.round((matchedWords / totalWords) * 100), matches };
  self.postMessage(result);
};
