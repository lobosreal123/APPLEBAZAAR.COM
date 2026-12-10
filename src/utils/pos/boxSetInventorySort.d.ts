export const BOX_SET_NAME_SUFFIXES: string[]
export const IPHONE_MODEL_SORT_ORDER: string[]
export function isBoxSetItem(item: { name?: string } | null | undefined): boolean
export function getBoxSetModelSortIndex(modelKey: string): number
export function extractIphoneModelKey(item: unknown): string
export function sortInventoryWithBoxSets<T>(items: T[]): T[]
export default function sortInventoryWithBoxSetsDefault<T>(items: T[]): T[]
