/** Multilingual Embedder (Xenova/multilingual-e5-small) with pure-TS BM25 lexical fallback. */

export function tokenizeMultilingual(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/** Deterministic 384-dim hashed n-gram vector fallback (zero-dependency, offline-safe). */
export function embedLexicalVector(text: string, dim = 384): number[] {
  const vec = new Float32Array(dim);
  const tokens = tokenizeMultilingual(text);
  const features: string[] = [...tokens];
  for (const tok of tokens) {
    if (tok.length >= 3) {
      for (let i = 0; i <= tok.length - 3; i++) features.push(tok.slice(i, i + 3));
    }
  }
  for (const feat of features) {
    let h = 2166136261;
    for (let i = 0; i < feat.length; i++) {
      h ^= feat.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = (h >>> 0) % dim;
    vec[idx] += (h & 1) === 0 ? 1 : -1;
  }
  let norm = 0;
  for (let i = 0; i < dim; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < dim; i++) vec[i] /= norm;
  }
  return Array.from(vec);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) dot += a[i] * b[i];
  return dot;
}

export function computeBm25Score(queryTokens: string[], docTokens: string[], avgDocLen = 120): number {
  if (queryTokens.length === 0 || docTokens.length === 0) return 0;
  const k1 = 1.5;
  const b = 0.75;
  const freq = new Map<string, number>();
  for (const t of docTokens) freq.set(t, (freq.get(t) ?? 0) + 1);
  let score = 0;
  for (const qt of queryTokens) {
    const tf = freq.get(qt) ?? 0;
    if (tf === 0) continue;
    score += (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docTokens.length / avgDocLen)));
  }
  return Math.min(1, score / Math.max(1, queryTokens.length * 1.6));
}
