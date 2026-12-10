import { useEffect, useCallback, useMemo, type MouseEvent } from 'react'
import { useShopCategory } from '../contexts/ShopCategoryContext'
import { useProducts } from '../hooks/useProducts'
import {
  CATEGORY_TABS,
  buildCategoryQuickFilters,
  filterInventoryByCategory,
  inStock,
  type CategoryTab,
} from '../utils/categoryFilter'

/** Opens category drawer (icon beside search in header). */
export function ShopCategoryToggle() {
  const { drawerOpen, toggleDrawer } = useShopCategory()

  return (
    <button
      type="button"
      className="shop-filters-toggle shop-filters-toggle--icon-only"
      aria-expanded={drawerOpen}
      aria-controls="shop-category-drawer"
      aria-label={drawerOpen ? 'Close categories' : 'Open categories'}
      onClick={toggleDrawer}
    >
      <span className="shop-filters-toggle-bars" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
    </button>
  )
}

export function ShopCategoryDrawer() {
  const {
    activeTab,
    effectiveSub,
    drawerOpen,
    setDrawerOpen,
    selectTab,
    selectSub,
  } = useShopCategory()
  const { products } = useProducts()

  const close = useCallback(() => setDrawerOpen(false), [setDrawerOpen])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [drawerOpen, close])

  const inStockProducts = useMemo(() => products.filter(inStock), [products])

  const chipsByTab = useMemo(() => {
    const map = {} as Record<Exclude<CategoryTab, 'all'>, ReturnType<typeof buildCategoryQuickFilters>>
    for (const tab of ['devices', 'accessories', 'screens', 'custom', 'iphone-box'] as const) {
      map[tab] = buildCategoryQuickFilters(filterInventoryByCategory(inStockProducts, tab))
    }
    return map
  }, [inStockProducts])

  const handleTab = (e: MouseEvent, id: CategoryTab) => {
    e.stopPropagation()
    selectTab(id)
    if (id === 'all') close()
  }

  const handleSub = (e: MouseEvent, id: string) => {
    e.stopPropagation()
    selectSub(id)
    close()
  }

  return (
    <>
      <div
        className={`shop-sidebar-backdrop ${drawerOpen ? 'visible' : ''}`}
        aria-hidden={!drawerOpen}
        onClick={close}
      />
      <aside
        id="shop-category-drawer"
        className={`shop-sidebar ${drawerOpen ? 'open' : ''}`}
        aria-label="Shop categories and filters"
        aria-hidden={!drawerOpen}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shop-sidebar-header">
          <h2 className="shop-sidebar-heading">Browse</h2>
          <button
            type="button"
            className="shop-sidebar-close"
            aria-label="Close categories"
            onClick={close}
          >
            ×
          </button>
        </div>
        <nav className="shop-sidebar-section" aria-label="Categories and filters">
          <ul className="shop-sidebar-list shop-sidebar-tree">
            {CATEGORY_TABS.map(({ id, label }) => {
              const isActive = activeTab === id
              const chips = id !== 'all' ? chipsByTab[id] : []
              return (
                <li
                  key={id}
                  className={`shop-sidebar-group ${isActive ? 'expanded' : ''}`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-expanded={isActive && chips.length > 0}
                    className={`shop-sidebar-btn shop-sidebar-btn-main ${isActive ? 'active' : ''}`}
                    onClick={(e) => handleTab(e, id)}
                  >
                    {label}
                  </button>
                  {isActive && id !== 'all' && (
                    <ul
                      className="shop-sidebar-sublist"
                      role="tablist"
                      aria-label={`${label} filters`}
                    >
                      <li>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={effectiveSub === 'all' || !effectiveSub}
                          className={`shop-sidebar-btn shop-sidebar-btn-sub ${
                            effectiveSub === 'all' || !effectiveSub ? 'active' : ''
                          }`}
                          onClick={(e) => handleSub(e, 'all')}
                        >
                          All
                        </button>
                      </li>
                      {chips.map((chip) => (
                        <li key={chip.key}>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={effectiveSub === chip.key}
                            title={`${chip.fullLabel} · ${chip.count}`}
                            className={`shop-sidebar-btn shop-sidebar-btn-sub ${
                              effectiveSub === chip.key ? 'active' : ''
                            }`}
                            onClick={(e) => handleSub(e, chip.key)}
                          >
                            {chip.label}
                            <span className="shop-sidebar-chip-count">{chip.count}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>
      </aside>
    </>
  )
}
