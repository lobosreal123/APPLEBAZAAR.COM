/**
 * Model / family helpers shared with POS quick-filter chips.
 * Trimmed from pos-system restockAssistance.js for the storefront.
 */
import {
  extractIphoneModelKey,
  getBoxSetModelSortIndex,
  IPHONE_MODEL_SORT_ORDER,
} from './boxSetInventorySort'

const collapseSpaces = (s) => String(s || '').replace(/\s+/g, ' ').trim()

/** Longest model keys first so "12 pro" is removed before leftover "12". */
const EXTRA_MODEL_KEYS = ['16e', '16 e']
const MODEL_KEYS_LONGEST_FIRST = [...IPHONE_MODEL_SORT_ORDER, ...EXTRA_MODEL_KEYS].sort(
  (a, b) => b.length - a.length
)

const MODEL_JOINER_TOKENS = new Set(['and', 'or', 'to', '&', '+', '/', ',', '-'])

/** Generic product-type phrases stripped so "glass protector weaddu plain" → "weaddu plain". */
const PRODUCT_TYPE_PHRASES = [
  'tempered glass protector',
  'glass protector',
  'screen protector',
  'tempered glass',
  'privacy glass',
].sort((a, b) => b.length - a.length)

const expandGluedModelToken = (token) => {
  const t = token.toLowerCase()
  if (!t) return []
  if (t === '16e') return ['16e']
  const glued = t.match(/^(\d+)(promax|pro|plus|mini|e)$/)
  if (!glued) return [t]
  if (glued[2] === 'promax') return [glued[1], 'pro', 'max']
  if (glued[2] === 'e') return [`${glued[1]}e`]
  return [glued[1], glued[2]]
}

const tokenizeName = (rawName) =>
  collapseSpaces(rawName)
    .toLowerCase()
    .replace(/\biphone\b/gi, ' ')
    .split(/\s+/)
    .flatMap((token) => token.split(/([+/,&-])/g))
    .map((token) => token.trim())
    .filter(Boolean)
    .flatMap(expandGluedModelToken)

const tokensMatchKey = (tokens, start, keyParts) => {
  if (start + keyParts.length > tokens.length) return false
  return keyParts.every((part, offset) => tokens[start + offset] === part)
}

const stripProductTypePhrases = (name) => {
  let text = collapseSpaces(name).toLowerCase()
  let prev = ''
  while (text && text !== prev) {
    prev = text
    for (const phrase of PRODUCT_TYPE_PHRASES) {
      if (text === phrase) return ''
      if (text.startsWith(`${phrase} `)) {
        text = text.slice(phrase.length).trim()
        break
      }
      if (text.endsWith(` ${phrase}`)) {
        text = text.slice(0, -phrase.length).trim()
        break
      }
    }
  }
  return text
}

/**
 * Strip every iPhone model from a name, including combined models
 * like "12 and 12 pro weaddu plain" → "weaddu plain".
 */
export const stripAllIphoneModelsFromName = (rawName) => {
  let tokens = tokenizeName(rawName)
  if (!tokens.length) return ''

  let changed = true
  while (changed && tokens.length) {
    changed = false
    for (const key of MODEL_KEYS_LONGEST_FIRST) {
      const keyParts = key.split(/\s+/).filter(Boolean)
      let foundAt = -1
      for (let i = 0; i <= tokens.length - keyParts.length; i++) {
        if (tokensMatchKey(tokens, i, keyParts)) {
          foundAt = i
          break
        }
      }
      if (foundAt === -1) continue

      let start = foundAt
      let end = foundAt + keyParts.length
      if (start > 0 && MODEL_JOINER_TOKENS.has(tokens[start - 1])) start -= 1
      if (end < tokens.length && MODEL_JOINER_TOKENS.has(tokens[end])) end += 1
      tokens = [...tokens.slice(0, start), ...tokens.slice(end)]
      changed = true
      break
    }
  }

  while (tokens.length && MODEL_JOINER_TOKENS.has(tokens[0])) tokens = tokens.slice(1)
  while (tokens.length && MODEL_JOINER_TOKENS.has(tokens[tokens.length - 1])) {
    tokens = tokens.slice(0, -1)
  }

  return tokens.join(' ')
}

/**
 * Product-family text after stripping all iPhone models from the name.
 */
export const deriveCommonNameFromItem = (item) => {
  const fromName = stripProductTypePhrases(stripAllIphoneModelsFromName(item?.name))
  if (fromName) return fromName
  const fromModelField = stripProductTypePhrases(stripAllIphoneModelsFromName(item?.model))
  return fromModelField || 'other'
}

/** All iPhone models in the name, oldest → newest (slash/and combos included). */
export const extractRestockModelKeys = (item) => {
  const tokens = tokenizeName(item?.name || item?.model || '')
  const found = []
  let i = 0
  while (i < tokens.length) {
    let matched = null
    for (const key of MODEL_KEYS_LONGEST_FIRST) {
      const keyParts = key.split(/\s+/).filter(Boolean)
      if (tokensMatchKey(tokens, i, keyParts)) {
        matched = { key, len: keyParts.length }
        break
      }
    }
    if (matched) {
      found.push(matched.key)
      i += matched.len
    } else {
      i += 1
    }
  }
  if (!found.length) {
    const fallback = extractIphoneModelKey(item)
    return fallback ? [fallback] : []
  }
  return found
}

export { getBoxSetModelSortIndex }
