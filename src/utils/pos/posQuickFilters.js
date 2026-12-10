import { getBoxSetModelSortIndex } from './boxSetInventorySort'
import { deriveCommonNameFromItem, extractRestockModelKeys } from './restockModels'

/**
 * Shortcut chips for the POS catalog: the common names shared by the items in
 * the selected category, so a cashier can tap "XR" instead of typing it.
 *
 * An item contributes two kinds of key:
 *  - every iPhone model in its name ("13/14 Glass" lists under 13 and 14)
 *  - its product family with the models stripped ("XR Package Box Set" → box set)
 *
 * Models come first and run oldest → newest so the bar reads like the catalog.
 */

const collapseSpaces = (s) => String(s || '').replace(/\s+/g, ' ').trim()

export const MODEL_FILTER_PREFIX = 'model:'
export const NAME_FILTER_PREFIX = 'name:'

/** Families that carry no meaning as a shortcut. */
const SKIPPED_FAMILIES = new Set(['other', 'iphone'])

const titleCase = (value) =>
  collapseSpaces(value)
    .split(' ')
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ')

/** Trailing variant words, longest first so "pro max" wins over "pro" and "max". */
const VARIANT_ABBREVIATIONS = [
  ['pro max', 'PM'],
  ['pro', 'P'],
  ['plus', '+'],
  ['mini', 'MI'],
  ['max', 'M']
]

/**
 * Squeeze a model key down to a chip-sized label:
 * "13 pro max" → 13PM, "13 pro" → 13P, "14 plus" → 14+, "xs max" → XSM.
 */
export const shortenModelKey = (modelKey) => {
  const key = collapseSpaces(modelKey).toLowerCase()
  if (!key) return ''

  const se = key.match(/^se\s*\((\d+)[a-z]*\s*gen\)$/)
  if (se) return `SE${se[1]}`

  for (const [word, abbreviation] of VARIANT_ABBREVIATIONS) {
    if (key === word) break
    if (key.endsWith(` ${word}`)) {
      return `${key.slice(0, -word.length).trim().toUpperCase()}${abbreviation}`
    }
  }

  return key.toUpperCase()
}

const KEY_CACHE = new Map()
const KEY_CACHE_LIMIT = 5000

/**
 * Shortcut keys for one item, as `{ key, label }`.
 * Cached by name+model: the catalog is re-scanned on every tab switch and the
 * model tokenizer is expensive.
 */
export const getItemQuickFilterKeys = (item) => {
  if (!item) return []
  const cacheKey = `${item.name ?? ''}\u0000${item.model ?? ''}`
  const cached = KEY_CACHE.get(cacheKey)
  if (cached) return cached

  const keys = []
  const seen = new Set()

  for (const modelKey of extractRestockModelKeys(item)) {
    const key = `${MODEL_FILTER_PREFIX}${modelKey}`
    if (seen.has(key)) continue
    seen.add(key)
    // Chips show the abbreviation; the full name stays for tooltips and messages.
    keys.push({ key, label: shortenModelKey(modelKey), fullLabel: modelKey.toUpperCase(), modelKey })
  }

  const family = collapseSpaces(deriveCommonNameFromItem(item)).toLowerCase()
  if (family && !SKIPPED_FAMILIES.has(family)) {
    const key = `${NAME_FILTER_PREFIX}${family}`
    if (!seen.has(key)) {
      seen.add(key)
      const label = titleCase(family)
      keys.push({ key, label, fullLabel: label, modelKey: '' })
    }
  }

  if (KEY_CACHE.size >= KEY_CACHE_LIMIT) KEY_CACHE.clear()
  KEY_CACHE.set(cacheKey, keys)
  return keys
}

/** The set of shortcut keys an item answers to, for fast match tests. */
export const getItemQuickFilterKeySet = (item) =>
  new Set(getItemQuickFilterKeys(item).map((entry) => entry.key))

/**
 * Build the chip list for a category's items.
 * Returns `{ key, label, count }`, models oldest → newest, then families A→Z.
 */
export const buildPosQuickFilters = (items) => {
  const byKey = new Map()

  for (const item of items || []) {
    if (!item) continue
    for (const { key, label, fullLabel, modelKey } of getItemQuickFilterKeys(item)) {
      const existing = byKey.get(key)
      if (existing) {
        existing.count += 1
        continue
      }
      byKey.set(key, {
        key,
        label,
        fullLabel,
        count: 1,
        isModel: Boolean(modelKey),
        sortIndex: modelKey ? getBoxSetModelSortIndex(modelKey) : 0
      })
    }
  }

  return [...byKey.values()]
    .sort((a, b) => {
      if (a.isModel !== b.isModel) return a.isModel ? -1 : 1
      if (a.isModel && a.sortIndex !== b.sortIndex) return a.sortIndex - b.sortIndex
      return a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })
    })
    .map(({ key, label, fullLabel, count }) => ({ key, label, fullLabel, count }))
}

export default buildPosQuickFilters
