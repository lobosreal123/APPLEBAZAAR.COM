import { GENERATABLE_IPHONE_MODELS, getModelShortLabel } from './iphoneInventoryGenerator'

/** Name suffixes used for box-set items (see addBoxSetInventory). */
export const BOX_SET_NAME_SUFFIXES = ['package box set', 'iphone box set']

const collapseSpaces = (s) => String(s || '').replace(/\s+/g, ' ').trim()

/** Short model keys oldest → newest for all generatable iPhones. */
export const IPHONE_MODEL_SORT_ORDER = GENERATABLE_IPHONE_MODELS.map(getModelShortLabel)

/** Box-set display order: XR through latest (subset of full iPhone order). */
export const BOX_SET_MODEL_ORDER = (() => {
  const xrIndex = IPHONE_MODEL_SORT_ORDER.indexOf('xr')
  const start = xrIndex >= 0 ? xrIndex : 0
  return IPHONE_MODEL_SORT_ORDER.slice(start)
})()

export const isBoxSetItem = (item) => {
  const name = collapseSpaces(item?.name).toLowerCase()
  if (!name) return false
  return BOX_SET_NAME_SUFFIXES.some((suffix) => name.includes(suffix))
}

/** Old box-set rows stored colour after the suffix in the name, e.g. "xr package box set coral". */
export const inferBoxSetColorFromName = (name) => {
  const raw = collapseSpaces(name)
  if (!raw) return null
  const lower = raw.toLowerCase()
  for (const label of BOX_SET_NAME_SUFFIXES) {
    const needle = label.toLowerCase()
    const idx = lower.indexOf(needle)
    if (idx === -1) continue
    const color = collapseSpaces(raw.slice(idx + needle.length)).replace(/^[·•./,\-–]+/, '').trim()
    if (!color) continue
    return {
      baseName: collapseSpaces(raw.slice(0, idx + needle.length)),
      color
    }
  }
  return null
}

/** Normalize transfer receipt / inventory lines so colour is in the color field. */
export const normalizeTransferReceiptItem = (item) => {
  if (!item || typeof item !== 'object') return item
  const out = { ...item }
  let name = collapseSpaces(out.name || out.model || '')
  let color = collapseSpaces(out.color).replace(/^[·•./,\-–]+/, '').trim()
  const inferred = name ? inferBoxSetColorFromName(name) : null
  if (inferred) {
    name = inferred.baseName
    if (!color) color = inferred.color
  }
  if (name) out.name = name
  out.color = color || ''
  out.storage = collapseSpaces(out.storage) || ''
  return out
}

const normalizeModelKey = (value) => {
  const raw = collapseSpaces(value).toLowerCase()
  if (!raw) return ''
  if (raw.startsWith('iphone ')) return getModelShortLabel(raw)
  // Already a short key like "17 pro max" or "XR"
  const asFull = `iPhone ${raw.replace(/^iphone\s+/i, '')}`
  const fromFull = getModelShortLabel(asFull)
  return fromFull || raw
}

/** Model keys longest-first so "17 pro max" wins over "17 pro" / "17". */
const MODEL_KEYS_LONGEST_FIRST = [...IPHONE_MODEL_SORT_ORDER].sort((a, b) => b.length - a.length)

const escapeRegExp = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Model keys are a fixed list, so build each token regex once instead of per call. */
const MODEL_KEY_PATTERNS = new Map()

const modelKeyPattern = (key) => {
  let re = MODEL_KEY_PATTERNS.get(key)
  if (!re) {
    re = new RegExp(`(?:^|\\s)${escapeRegExp(key)}(?:\\s|$)`, 'i')
    MODEL_KEY_PATTERNS.set(key, re)
  }
  return re
}

/** True when model key appears as its own token(s) in the name (not a random substring). */
const nameContainsModelKey = (name, key) => {
  if (!name || !key) return false
  if (name === key) return true
  return modelKeyPattern(key).test(name)
}

const computeIphoneModelKey = (item) => {
  if (item?.model) {
    const fromField = normalizeModelKey(item.model)
    if (fromField && IPHONE_MODEL_SORT_ORDER.includes(fromField)) return fromField
    // model field may be full "iPhone 16 Pro Max" or short "16 Pro Max"
    for (const key of MODEL_KEYS_LONGEST_FIRST) {
      if (fromField === key || nameContainsModelKey(fromField, key)) return key
    }
  }

  const name = collapseSpaces(item?.name).toLowerCase()
  if (!name) return ''

  for (const suffix of BOX_SET_NAME_SUFFIXES) {
    const idx = name.indexOf(suffix)
    if (idx > 0) {
      const fromPrefix = normalizeModelKey(name.slice(0, idx))
      if (fromPrefix && IPHONE_MODEL_SORT_ORDER.includes(fromPrefix)) return fromPrefix
      for (const key of MODEL_KEYS_LONGEST_FIRST) {
        if (fromPrefix === key || nameContainsModelKey(fromPrefix, key)) return key
      }
    }
  }

  for (const key of MODEL_KEYS_LONGEST_FIRST) {
    if (nameContainsModelKey(name, key)) return key
  }

  // "iphone 16 pro max …" style names
  if (name.startsWith('iphone ')) {
    const short = normalizeModelKey(name)
    if (short && IPHONE_MODEL_SORT_ORDER.includes(short)) return short
    for (const key of MODEL_KEYS_LONGEST_FIRST) {
      if (nameContainsModelKey(short, key)) return key
    }
  }

  return ''
}

const MODEL_KEY_CACHE = new Map()
const MODEL_KEY_CACHE_LIMIT = 5000

/**
 * Pull iPhone model key from item model/name (any category).
 * Prefers longest match (e.g. "17 pro max" over "17").
 * Results are cached by model+name: the same catalog is re-sorted on every tab
 * switch and inventory update, and the scan below is regex heavy.
 */
export const extractIphoneModelKey = (item) => {
  if (!item) return ''
  const cacheKey = `${item.model ?? ''}\u0000${item.name ?? ''}`
  const cached = MODEL_KEY_CACHE.get(cacheKey)
  if (cached !== undefined) return cached

  const key = computeIphoneModelKey(item)
  if (MODEL_KEY_CACHE.size >= MODEL_KEY_CACHE_LIMIT) MODEL_KEY_CACHE.clear()
  MODEL_KEY_CACHE.set(cacheKey, key)
  return key
}

/** @deprecated use extractIphoneModelKey — kept for callers that still import this name */
export const extractBoxSetModelKey = (item) => extractIphoneModelKey(item)

const variantRank = (modelKey) => {
  if (modelKey.includes('pro max')) return 3
  if (modelKey.includes('pro')) return 2
  if (modelKey.includes('plus')) return 1
  if (modelKey.includes('mini')) return 0.5
  return 0
}

/** Sort index for a model key; unknown/future models sort after all known keys. */
export const getBoxSetModelSortIndex = (modelKey) => {
  const key = collapseSpaces(modelKey).toLowerCase()
  const knownIdx = IPHONE_MODEL_SORT_ORDER.indexOf(key)
  if (knownIdx !== -1) return knownIdx

  const numMatch = key.match(/(\d+)/)
  const generation = numMatch ? parseInt(numMatch[1], 10) : 0
  const lastNumbered = [...IPHONE_MODEL_SORT_ORDER].reverse().find((k) => /\d/.test(k)) || ''
  const lastNumMatch = lastNumbered.match(/(\d+)/)
  const lastGen = lastNumMatch ? parseInt(lastNumMatch[1], 10) : 18

  // Future generations (e.g. 19, 20) sort after the newest known model but before unrelated names
  const genOffset = generation > lastGen ? generation - lastGen : generation > 0 ? 0.001 : 0.5
  return IPHONE_MODEL_SORT_ORDER.length + genOffset * 100 + variantRank(key)
}

/** One collator beats localeCompare-with-options, which rebuilds it per call. */
const COLLATOR = new Intl.Collator(undefined, { sensitivity: 'base' })

/**
 * Sort inventory by iPhone model when present (XR → newest), then color, then name.
 * Applies to all categories (devices, accessories, screens, custom).
 * Items without a detectable iPhone model follow alphabetically.
 */
export const sortInventoryWithBoxSets = (items) => {
  if (!Array.isArray(items) || items.length < 2) return items || []

  // Derive each item's sort keys once. Doing it inside the comparator meant
  // O(n log n) model lookups and made the POS catalog sort visibly slow.
  const decorated = items.map((item, position) => {
    const modelKey = extractIphoneModelKey(item)
    return {
      item,
      position,
      hasModel: Boolean(modelKey),
      modelIndex: modelKey ? getBoxSetModelSortIndex(modelKey) : 0,
      color: collapseSpaces(item?.color),
      name: collapseSpaces(item?.name)
    }
  })

  decorated.sort((a, b) => {
    // Prefer grouping iPhone-named items first (same idea as box-set grouping)
    if (a.hasModel !== b.hasModel) return a.hasModel ? -1 : 1

    if (a.hasModel && b.hasModel) {
      const modelDiff = a.modelIndex - b.modelIndex
      if (modelDiff !== 0) return modelDiff

      const colorDiff = COLLATOR.compare(a.color, b.color)
      if (colorDiff !== 0) return colorDiff
    }

    const nameDiff = COLLATOR.compare(a.name, b.name)
    if (nameDiff !== 0) return nameDiff
    return a.position - b.position
  })

  return decorated.map((entry) => entry.item)
}

export default sortInventoryWithBoxSets
