import { diffLines } from 'diff';
self.onmessage = (event: MessageEvent<{ left: string; right: string; ignoreWhitespace?: boolean; ignoreCase?: boolean }>) => {
  const normalize=(value:string)=>value.split('\n').map(line=>event.data.ignoreWhitespace?line.replace(/\s+/g,' ').trim():line).map(line=>event.data.ignoreCase?line.toLowerCase():line).join('\n');
  const parts = diffLines(normalize(event.data.left), normalize(event.data.right));
  self.postMessage(parts.map((part) => ({ value: part.value, added: Boolean(part.added), removed: Boolean(part.removed) })));
};
export {};
