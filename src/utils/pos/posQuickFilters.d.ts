export const MODEL_FILTER_PREFIX: string
export const NAME_FILTER_PREFIX: string
export function shortenModelKey(modelKey: string): string
export function getItemQuickFilterKeys(item: unknown): {
  key: string
  label: string
  fullLabel: string
  modelKey: string
}[]
export function getItemQuickFilterKeySet(item: unknown): Set<string>
export function buildPosQuickFilters(items: unknown[]): {
  key: string
  label: string
  fullLabel: string
  count: number
}[]
export default function buildPosQuickFiltersDefault(items: unknown[]): {
  key: string
  label: string
  fullLabel: string
  count: number
}[]
