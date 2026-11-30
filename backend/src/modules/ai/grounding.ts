import type { LlmExtractedTask, LlmPlanExtraction } from './ai.schema.js';

export type GroundingStatus = 'grounded' | 'low_confidence' | 'hallucinated';

export interface GroundingCheckResult {
  ratio: number;
  status: GroundingStatus;
}

export function normalizeForGrounding(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;

  let i = 0;
  let j = 0;
  let edits = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    edits++;
    if (edits > 1) return false;

    if (a.length > b.length) {
      i++;
    } else if (b.length > a.length) {
      j++;
    } else {
      i++;
      j++;
    }
  }

  if (i < a.length || j < b.length) {
    edits++;
  }
  return edits <= 1;
}

export function checkTaskGrounding(rawDump: string, sourceQuote: string): GroundingCheckResult {
  const normalizedDump = normalizeForGrounding(rawDump);
  const normalizedQuote = normalizeForGrounding(sourceQuote);

  if (!normalizedQuote) {
    return { ratio: 0, status: 'hallucinated' };
  }

  if (normalizedDump.includes(normalizedQuote)) {
    return { ratio: 1, status: 'grounded' };
  }

  const quoteTokens = normalizedQuote.split(' ').filter((t) => t.length >= 2);
  if (quoteTokens.length === 0) {
    return normalizedDump.includes(normalizedQuote)
      ? { ratio: 1, status: 'grounded' }
      : { ratio: 0, status: 'hallucinated' };
  }

  const dumpTokens = normalizedDump.split(' ').filter((t) => t.length >= 2);
  const dumpTokenSet = new Set(dumpTokens);

  let matched = 0;
  for (const qTok of quoteTokens) {
    if (dumpTokenSet.has(qTok)) {
      matched++;
      continue;
    }
    if (qTok.length >= 4 && dumpTokens.some((dTok) => levenshteinAtMostOne(qTok, dTok))) {
      matched++;
    }
  }

  const ratio = matched / quoteTokens.length;
  if (ratio >= 0.7) {
    return { ratio, status: 'grounded' };
  }
  if (ratio >= 0.45) {
    return { ratio, status: 'low_confidence' };
  }
  return { ratio, status: 'hallucinated' };
}

export function applyGroundingCheck(
  rawDump: string,
  extraction: LlmPlanExtraction,
): {
  tasks: LlmExtractedTask[];
  droppedCount: number;
  downgradedCount: number;
} {
  const tasks: LlmExtractedTask[] = [];
  let droppedCount = 0;
  let downgradedCount = 0;

  for (const task of extraction.tasks) {
    const check = checkTaskGrounding(rawDump, task.source_quote);
    if (check.status === 'hallucinated') {
      droppedCount++;
      continue;
    }

    if (check.status === 'low_confidence' && task.confidence !== 'low') {
      downgradedCount++;
      tasks.push({ ...task, confidence: 'low' });
      continue;
    }

    tasks.push(task);
  }

  return { tasks, droppedCount, downgradedCount };
}
