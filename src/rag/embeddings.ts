// src/rag/embeddings.ts
export const EMBEDDING_DIM = 256;

function fnv1a(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function embedText(text: string): number[] {
  const vec = new Float64Array(EMBEDDING_DIM);
  const normalized = text.toLowerCase().normalize("NFKC");
  const tokens = normalized.match(/[\p{L}\p{N}_-]+/gu) ?? [];

  for (const token of tokens) {
    const idx = fnv1a(token) % EMBEDDING_DIM;
    vec[idx] += 2.0;

    if (token.length >= 3) {
      for (let i = 0; i <= token.length - 3; i++) {
        const gram = token.slice(i, i + 3);
        const gIdx = fnv1a(gram) % EMBEDDING_DIM;
        vec[gIdx] += 0.5;
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < EMBEDDING_DIM; i++) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < EMBEDDING_DIM; i++) {
      vec[i] /= norm;
    }
  }
  return Array.from(vec);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return dot;
}
