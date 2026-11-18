/**
 * Client-side search with typo tolerance and relevance ranking.
 * Exact / substring matches rank highest; close spellings still match.
 */

export interface SearchableProduct {
  name?: string
  description?: string
  color?: string
  storage?: string
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function tokenize(s: string): string[] {
  const n = normalize(s)
  return n ? n.split(' ') : []
}

/** Compact form for fuzzy compare (iphone13pro). */
function compact(s: string): string {
  return normalize(s).replace(/\s+/g, '')
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  // Prefer shorter as columns for less memory
  if (a.length > b.length) {
    const t = a
    a = b
    b = t
  }
  const prev = new Array<number>(a.length + 1)
  const curr = new Array<number>(a.length + 1)
  for (let i = 0; i <= a.length; i++) prev[i] = i
  for (let j = 1; j <= b.length; j++) {
    curr[0] = j
    const bj = b.charCodeAt(j - 1)
    for (let i = 1; i <= a.length; i++) {
      const cost = a.charCodeAt(i - 1) === bj ? 0 : 1
      curr[i] = Math.min(curr[i - 1] + 1, prev[i] + 1, prev[i - 1] + cost)
    }
    for (let i = 0; i <= a.length; i++) prev[i] = curr[i]
  }
  return prev[a.length]
}

/** Max edits allowed for a token of this length. */
function typoBudget(len: number): number {
  if (len <= 2) return 0
  if (len <= 4) return 1
  if (len <= 7) return 2
  return 3
}

/**
 * True if `token` appears in `hay` exactly, as a prefix of a word,
 * or within typo distance of a word / substring window.
 */
function tokenMatches(token: string, hayWords: string[], hayCompact: string): { ok: boolean; score: number } {
  if (!token) return { ok: true, score: 0 }

  // Exact word or substring in compact string
  if (hayWords.includes(token)) return { ok: true, score: 40 }
  if (hayWords.some((w) => w.startsWith(token) || token.startsWith(w))) return { ok: true, score: 32 }
  if (hayCompact.includes(token)) return { ok: true, score: 28 }

  const budget = typoBudget(token.length)

  // Fuzzy against each word
  let best = Infinity
  for (const w of hayWords) {
    if (Math.abs(w.length - token.length) > budget + 1) continue
    const d = levenshtein(token, w)
    if (d < best) best = d
    if (d === 0) return { ok: true, score: 40 }
  }
  if (best <= budget) {
    return { ok: true, score: Math.max(8, 24 - best * 6) }
  }

  // Fuzzy window inside compact hay (e.g. "iphne" → "iphone13pro")
  if (token.length >= 3 && hayCompact.length >= token.length - budget) {
    const minLen = Math.max(1, token.length - budget)
    const maxLen = token.length + budget
    for (let len = minLen; len <= maxLen; len++) {
      if (len > hayCompact.length) continue
      for (let i = 0; i <= hayCompact.length - len; i++) {
        const d = levenshtein(token, hayCompact.slice(i, i + len))
        if (d <= budget) {
          return { ok: true, score: Math.max(6, 18 - d * 5) }
        }
      }
    }
  }

  return { ok: false, score: 0 }
}

function productHaystack(p: SearchableProduct): { words: string[]; compact: string; raw: string } {
  const raw = [p.name, p.description, p.color, p.storage].filter(Boolean).join(' ')
  return {
    raw: normalize(raw),
    words: tokenize(raw),
    compact: compact(raw),
  }
}

/** Higher = better. Returns -1 when the product should be excluded. */
export function scoreProductMatch(product: SearchableProduct, query: string): number {
  const q = query.trim()
  if (!q) return 0

  const qNorm = normalize(q)
  const qCompact = compact(q)
  const tokens = tokenize(q)
  const hay = productHaystack(product)

  if (!hay.raw) return -1

  // Strong exact / contains boosts
  let score = 0
  if (hay.raw === qNorm) score += 120
  else if (hay.raw.startsWith(qNorm)) score += 90
  else if (hay.raw.includes(qNorm)) score += 70
  else if (hay.compact.includes(qCompact) && qCompact.length >= 2) score += 55

  let matchedTokens = 0
  let tokenScore = 0
  for (const t of tokens) {
    const m = tokenMatches(t, hay.words, hay.compact)
    if (m.ok) {
      matchedTokens += 1
      tokenScore += m.score
    }
  }

  if (tokens.length === 0) return score > 0 ? score : -1

  // Require most tokens to match; allow one miss on longer queries (typo of a whole word)
  const minNeeded = tokens.length <= 2 ? tokens.length : tokens.length - 1
  if (matchedTokens < minNeeded && score < 55) return -1

  score += tokenScore
  // Prefer products that match more of the query
  score += matchedTokens * 5
  if (matchedTokens === tokens.length) score += 15

  return score > 0 ? score : -1
}

export function filterProductsBySearch<T extends SearchableProduct>(
  products: T[],
  query: string
): T[] {
  const q = query.trim()
  if (!q) return products

  const ranked: { item: T; score: number }[] = []
  for (const p of products) {
    const score = scoreProductMatch(p, q)
    if (score >= 0) ranked.push({ item: p, score })
  }

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return (a.item.name ?? '').localeCompare(b.item.name ?? '')
  })

  return ranked.map((r) => r.item)
}
