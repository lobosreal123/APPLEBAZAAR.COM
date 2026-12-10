/**
 * Category filtering aligned with POS:
 * Tabs = All, Devices, Accessories, Screens, Parts (custom), iPhone Box.
 * Sub-filters = dynamic POS quick-filter chips (models + product families).
 */
import {
  buildPosQuickFilters,
  getItemQuickFilterKeySet,
} from './pos/posQuickFilters'
import { isBoxSetItem, sortInventoryWithBoxSets } from './pos/boxSetInventorySort'

export type CategoryTab =
  | 'all'
  | 'devices'
  | 'accessories'
  | 'screens'
  | 'custom'
  | 'iphone-box'

export const CATEGORY_TABS: { id: CategoryTab; label: string }[] = [
  { id: 'all', label: 'ALL' },
  { id: 'devices', label: 'DEVICES' },
  { id: 'accessories', label: 'ACCESSORIES' },
  { id: 'screens', label: 'SCREENS' },
  { id: 'custom', label: 'PARTS' },
  { id: 'iphone-box', label: 'IPHONE BOX' },
]

/** Items whose name includes "package box set" (POS box-set catalog). */
export function isPackageBoxSetItem(item: CategoryItem | null | undefined): boolean {
  if (!item) return false
  const name = (item.name || '').toLowerCase()
  if (name.includes('package box set') || name.includes('packagebox set')) return true
  // POS also labels some rows as "iphone box set"
  return isBoxSetItem(item)
}

export type QuickFilterChip = {
  key: string
  label: string
  fullLabel: string
  count: number
}

export interface CategoryItem {
  category?: string
  isAccessory?: boolean
  isCustomItem?: boolean
  name?: string
  model?: string
  color?: string
  storage?: string
}

/** Same bucket logic as POS, plus website IPHONE BOX for package box sets. */
export function getItemDisplayCategory(item: CategoryItem | null): CategoryTab | null {
  if (!item) return null
  if (isPackageBoxSetItem(item)) return 'iphone-box'
  const cat = (item.category || '').toLowerCase().trim()
  if (item.isCustomItem === true || cat === 'custom item') return 'custom'
  const isAccessory = item.isAccessory === true || cat === 'accessory' || cat === 'accessories'
  const name = (item.name || '').toLowerCase()
  const isScreen =
    cat === 'screen' ||
    cat === 'screens' ||
    name.includes('screen') ||
    name.includes('display')
  if (isScreen) return 'screens'
  if (isAccessory) return 'accessories'
  return 'devices'
}

/** Filter inventory by active tab (same logic as POS + iPhone Box). */
export function filterInventoryByCategory<T extends CategoryItem>(
  inventory: T[],
  activeTab: CategoryTab
): T[] {
  if (!Array.isArray(inventory)) return []
  if (activeTab === 'all') return inventory

  return inventory.filter((item) => {
    if (!item) return false
    if (activeTab === 'iphone-box') return isPackageBoxSetItem(item)

    // Keep package box sets out of the other shop tabs
    if (isPackageBoxSetItem(item)) return false

    if (activeTab === 'custom') {
      return item.isCustomItem === true || (item.category || '').toLowerCase() === 'custom item'
    }
    if (item.isCustomItem === true) return false

    const cat = (item.category || '').toLowerCase()
    const isAccessory =
      item.isAccessory === true || cat === 'accessory' || cat === 'accessories'
    const name = (item.name || '').toLowerCase()
    const isScreen =
      cat === 'screen' ||
      cat === 'screens' ||
      name.includes('screen') ||
      name.includes('display')

    if (activeTab === 'devices') return !isAccessory && !isScreen
    if (activeTab === 'accessories') return isAccessory && !isScreen
    if (activeTab === 'screens') return isScreen
    return true
  })
}

/** POS-style shortcut chips for the current category list. */
export function buildCategoryQuickFilters<T extends CategoryItem>(
  categoryFiltered: T[]
): QuickFilterChip[] {
  return buildPosQuickFilters(categoryFiltered) as QuickFilterChip[]
}

/** Filter by a POS quick-filter key (`model:xr`, `name:package box set`, or `all`). */
export function filterByQuickFilter<T extends CategoryItem>(
  categoryFiltered: T[],
  quickFilterKey: string | null | undefined
): T[] {
  if (!quickFilterKey || quickFilterKey === 'all') return categoryFiltered
  return categoryFiltered.filter((item) => getItemQuickFilterKeySet(item).has(quickFilterKey))
}

/**
 * @deprecated Use filterByQuickFilter — kept so older call sites keep compiling during migration.
 */
export function filterBySubCategory<T extends CategoryItem>(
  categoryFiltered: T[],
  _mainTab: Exclude<CategoryTab, 'all'>,
  subId: string
): T[] {
  return filterByQuickFilter(categoryFiltered, subId)
}

/** Sort like POS: iPhone models oldest→newest, then color/name. */
export function sortShopInventory<T extends CategoryItem>(items: T[]): T[] {
  return sortInventoryWithBoxSets(items) as T[]
}

/** True if item has stock > 0. */
export function inStock(item: { stock?: number }): boolean {
  const stock = typeof item.stock === 'number' ? item.stock : parseInt(String(item.stock), 10) || 0
  return stock > 0
}

/** @deprecated Hardcoded subs replaced by POS quick filters. */
export const SUB_CATEGORIES: Record<
  Exclude<CategoryTab, 'all'>,
  { id: string; label: string; match: (name: string) => boolean }[]
> = {
  devices: [{ id: 'all', label: 'All', match: () => true }],
  accessories: [{ id: 'all', label: 'All', match: () => true }],
  screens: [{ id: 'all', label: 'All', match: () => true }],
  custom: [{ id: 'all', label: 'All', match: () => true }],
  'iphone-box': [{ id: 'all', label: 'All', match: () => true }],
}
