import { useEffect, useLayoutEffect, useRef, useMemo } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useProducts } from '../hooks/useProducts'
import { useHotItems } from '../hooks/useHotItems'
import { useShopCategory } from '../contexts/ShopCategoryContext'
import { useFavorites } from '../contexts/FavoritesContext'
import ProductCard from '../components/ProductCard'
import {
  CATEGORY_TABS,
  buildCategoryQuickFilters,
  filterInventoryByCategory,
  filterByQuickFilter,
  sortShopInventory,
  inStock,
} from '../utils/categoryFilter'
import { filterProductsBySearch } from '../utils/search'

export default function Home() {
  const [searchParams] = useSearchParams()
  const searchQuery = searchParams.get('q') ?? ''
  const favoritesOnly = searchParams.get('view') === 'favorites'
  const { products, loading, error } = useProducts()
  const { hotItemIds } = useHotItems()
  const { activeTab, effectiveSub, selectTab, selectSub } = useShopCategory()
  const { favoriteIds, count: favoritesCount } = useFavorites()

  const pendingScrollY = useRef<number | null>(null)

  useEffect(() => {
    try {
      const y = sessionStorage.getItem('applebazaar_returnScrollY')
      if (y !== null) {
        sessionStorage.removeItem('applebazaar_returnScrollY')
        const py = parseInt(y, 10)
        if (!isNaN(py)) pendingScrollY.current = py
      }
    } catch {
      /* ignore */
    }
  }, [])

  useLayoutEffect(() => {
    if (!loading && pendingScrollY.current !== null) {
      const y = pendingScrollY.current
      pendingScrollY.current = null
      window.scrollTo(0, y)
    }
  }, [loading])

  const inStockOnly = useMemo(() => products.filter(inStock), [products])
  const byCategory = useMemo(
    () => sortShopInventory(filterInventoryByCategory(inStockOnly, activeTab)),
    [inStockOnly, activeTab]
  )
  const quickFilters = useMemo(
    () => (activeTab === 'all' ? [] : buildCategoryQuickFilters(byCategory)),
    [activeTab, byCategory]
  )
  const bySub = useMemo(
    () =>
      activeTab !== 'all' && effectiveSub && effectiveSub !== 'all'
        ? filterByQuickFilter(byCategory, effectiveSub)
        : byCategory,
    [activeTab, effectiveSub, byCategory]
  )
  const filtered = useMemo(
    () => filterProductsBySearch(bySub, searchQuery),
    [bySub, searchQuery]
  )

  const favoriteProducts = useMemo(() => {
    const saved = inStockOnly.filter((p) => favoriteIds.has(p.id))
    const matched = filterProductsBySearch(saved, searchQuery)
    if (searchQuery.trim()) return matched
    return sortShopInventory(matched)
  }, [inStockOnly, favoriteIds, searchQuery])

  const displayProducts = favoritesOnly ? favoriteProducts : filtered

  const hotItems = hotItemIds.length > 0
    ? hotItemIds
        .map((id) => inStockOnly.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => p != null)
        .slice(0, 10)
    : inStockOnly.slice(0, 10)

  const activeCategoryLabel =
    CATEGORY_TABS.find((t) => t.id === activeTab)?.label ?? 'All'
  const activeChip =
    effectiveSub && effectiveSub !== 'all'
      ? quickFilters.find((c) => c.key === effectiveSub)
      : null
  const activeSubLabel = activeChip?.fullLabel || activeChip?.label || null

  if (loading) {
    return (
      <div className="home-layout">
        <div className="home-main">
          <div className="home-skeleton" aria-busy="true" aria-label="Loading products">
            <div className="home-skeleton-title shimmer" />
            <div className="product-grid">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="product-card-skeleton" aria-hidden="true">
                  <div className="product-card-skeleton-image shimmer" />
                  <div className="product-card-skeleton-body">
                    <div className="product-card-skeleton-line shimmer" />
                    <div className="product-card-skeleton-line product-card-skeleton-line--short shimmer" />
                    <div className="product-card-skeleton-line product-card-skeleton-line--price shimmer" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="home-layout">
        <div className="home-main">
          <p style={{ textAlign: 'center', padding: '3rem', color: 'var(--error)' }}>{error}</p>
        </div>
      </div>
    )
  }

  if (products.length === 0) {
    return (
      <div className="home-layout">
        <div className="home-main">
          <p style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
            No products in inventory yet.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="home-layout">
      <div className="home-main">
        {!favoritesOnly && (
          <div className="shop-atmosphere" aria-hidden="true">
            <span className="shop-atmosphere-orb shop-atmosphere-orb-a" />
            <span className="shop-atmosphere-orb shop-atmosphere-orb-b" />
          </div>
        )}
        {activeTab === 'all' && !favoritesOnly && hotItems.length > 0 && (
          <section className="home-hot-section" aria-labelledby="hot-items-heading">
            <div className="home-hot-glow" aria-hidden="true" />
            <h2 id="hot-items-heading" className="section-title hot-items-title">
              <span className="hot-items-mark" aria-hidden="true">
                <span className="hot-items-mark-core" />
                <span className="hot-items-mark-ring" />
              </span>
              <span className="hot-items-text">Hot items</span>
            </h2>
            <div className="product-grid hot-items-grid">
              {hotItems.map((p, i) => (
                <div
                  key={p.id}
                  className="hot-items-card-wrap"
                  style={{ ['--hot-i' as string]: i }}
                >
                  <ProductCard
                    product={p}
                    quickAdd={false}
                    persistPosition={{ category: activeTab, sub: effectiveSub }}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        <header className="home-inventory-header">
          <h2 className="section-title home-inventory-title">
            {favoritesOnly ? 'Your favorites' : 'Shop inventory'}
          </h2>
          {favoritesOnly && (
            <p style={{ marginBottom: '0.75rem' }}>
              <Link to="/" style={{ color: 'var(--accent)', fontSize: '0.9rem' }}>
                ← Back to full shop
              </Link>
            </p>
          )}

          {!favoritesOnly && (
            <div className="pos-cat-tabs" role="tablist" aria-label="Inventory categories">
              {CATEGORY_TABS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === id}
                  className={`pos-cat-tab${activeTab === id ? ' is-active' : ''}`}
                  onClick={() => selectTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {!favoritesOnly && activeTab !== 'all' && quickFilters.length > 0 && (
            <div className="pos-chip-row" role="tablist" aria-label="Quick filters">
              <button
                type="button"
                role="tab"
                aria-selected={!effectiveSub || effectiveSub === 'all'}
                className={`pos-chip${!effectiveSub || effectiveSub === 'all' ? ' is-active' : ''}`}
                onClick={() => selectSub('all')}
              >
                All
              </button>
              {quickFilters.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  role="tab"
                  aria-selected={effectiveSub === chip.key}
                  title={`${chip.fullLabel} · ${chip.count}`}
                  className={`pos-chip${effectiveSub === chip.key ? ' is-active' : ''}`}
                  onClick={() => selectSub(chip.key)}
                >
                  {chip.label}
                  <span className="pos-chip-count">{chip.count}</span>
                </button>
              ))}
            </div>
          )}

          <p className="home-inventory-active" aria-live="polite">
            {favoritesOnly ? (
              <>
                Showing <strong>{favoriteProducts.length}</strong> saved item
                {favoriteProducts.length === 1 ? '' : 's'}
                {searchQuery ? (
                  <>
                    {' '}
                    · search &ldquo;{searchQuery}&rdquo;
                  </>
                ) : null}
              </>
            ) : (
              <>
                Showing: <strong>{activeCategoryLabel}</strong>
                {activeSubLabel ? (
                  <>
                    {' '}
                    · <strong>{activeSubLabel}</strong>
                  </>
                ) : null}
                {searchQuery ? (
                  <>
                    {' '}
                    · search &ldquo;{searchQuery}&rdquo;
                  </>
                ) : null}
              </>
            )}
          </p>
        </header>
        <div className={`product-grid${favoritesOnly ? ' favorites-grid' : ''}`}>
          {displayProducts.length === 0 ? (
            <p className="home-empty" style={{ gridColumn: '1 / -1' }}>
              {favoritesOnly
                ? favoritesCount === 0
                  ? 'You have not saved any favorites yet. Tap ♡ on a product to save it here.'
                  : searchQuery
                    ? `No favorites match "${searchQuery}".`
                    : 'Your saved favorites are out of stock or no longer available.'
                : searchQuery
                ? `No items match "${searchQuery}". Try another spelling or category.`
                : 'No items in this category right now.'}
            </p>
          ) : (
            displayProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                quickAdd
                persistPosition={{ category: activeTab, sub: effectiveSub }}
              />
            ))
          )}
        </div>
      </div>
    </div>
  )
}
