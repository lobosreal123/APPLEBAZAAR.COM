import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { formatCedi } from '../utils/currency'
import { isValidImageUrl } from '../utils/productMapping'
import type { NamedPrice } from '../utils/namedPrices'
import { getDisplayPrice } from '../utils/namedPrices'
import { useCart } from '../contexts/CartContext'
import { useCartFly } from '../contexts/CartFlyContext'
import FavoriteToggle from './FavoriteToggle'
import PriceOptionsModal from './PriceOptionsModal'
import AddToCartPreferenceModal from './AddToCartPreferenceModal'
import QuantityStepper from './QuantityStepper'

const STORAGE_KEY = 'applebazaar_category'
const SUB_STORAGE_PREFIX = 'applebazaar_sub_'

export type Product = {
  id: string
  name: string
  description: string
  price: number
  /** POS named price tiers (Retail / Wholesale / etc.). */
  namedPrices?: NamedPrice[]
  /** First image URL (for cart, list). Same as imageUrls[0] when multiple images exist. */
  imageUrl?: string
  /** All image URLs for this item. Use imageUrls[0] or imageUrl for card/cart. */
  imageUrls: string[]
  stock: number
  createdAt?: { seconds: number }
  /** POS category fields for filtering (All, Devices, Accessories, Screens, Custom). */
  category?: string
  isAccessory?: boolean
  isCustomItem?: boolean
  /** Optional model field from POS inventory. */
  model?: string
  /** Color (e.g. Black, Silver). From inventory color/storage. */
  color?: string
  /** Storage capacity (e.g. 64GB, 128GB). From inventory storage/storageCapacity. */
  storage?: string
  /** Store locations where this item exists (for deduped multi-store products). */
  storeLocations?: { ownerId: string; storeId: string }[]
}

/** First displayable image URL (from imageUrls or legacy imageUrl). Returns undefined for invalid URLs. */
export function getProductImageUrl(product: Product): string | undefined {
  const url = product.imageUrls?.length ? product.imageUrls[0] : product.imageUrl
  return url && isValidImageUrl(url) ? url : undefined
}

type ProductCardProps = {
  product: Product
  /** When provided, persists category/sub so they are restored when user returns from product detail. */
  persistPosition?: { category: string; sub: string | null }
  /** Show qty +/- and Add on the card (inventory / favorites). */
  quickAdd?: boolean
}

export default function ProductCard({
  product,
  persistPosition,
  quickAdd = true,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false)
  const [priceModalOpen, setPriceModalOpen] = useState(false)
  const [preferenceModalOpen, setPreferenceModalOpen] = useState(false)
  const [selectedPriceName, setSelectedPriceName] = useState<string | null>(null)
  const [orderQty, setOrderQty] = useState(1)
  const addBtnRef = useRef<HTMLButtonElement>(null)
  const { addItem } = useCart()
  const { playFlyToCart } = useCartFly()

  const inStock = product.stock >= 1
  const src = getProductImageUrl(product)
  const showImage = src && !imgError
  const tiers = product.namedPrices ?? []
  const fromPrice = getDisplayPrice(product.price, tiers)
  const selectedTier =
    tiers.find((t) => t.name === selectedPriceName) ?? tiers[0] ?? null
  const orderMin = selectedTier?.moq && selectedTier.moq > 0 ? selectedTier.moq : 1

  useEffect(() => {
    const nextTiers = product.namedPrices ?? []
    if (nextTiers.length === 0) {
      setSelectedPriceName(null)
      return
    }
    setSelectedPriceName((prev) => {
      if (prev && nextTiers.some((t) => t.name === prev)) return prev
      return nextTiers[0].name
    })
  }, [product.id, product.namedPrices])

  useEffect(() => {
    setOrderQty(orderMin)
  }, [product.id, selectedPriceName, orderMin])

  const saveScrollPosition = () => {
    try {
      sessionStorage.setItem('applebazaar_returnScrollY', String(window.scrollY))
      if (persistPosition) {
        sessionStorage.setItem(STORAGE_KEY, persistPosition.category)
        if (persistPosition.sub)
          sessionStorage.setItem(SUB_STORAGE_PREFIX + persistPosition.category, persistPosition.sub)
      }
    } catch {
      /* ignore */
    }
  }

  const stopCardNav = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const selectTier = (e: MouseEvent, tier: NamedPrice) => {
    stopCardNav(e)
    setSelectedPriceName(tier.name)
    try {
      sessionStorage.setItem(`applebazaar_price_${product.id}`, tier.name)
    } catch {
      /* ignore */
    }
  }

  const beginAddToCart = (e: MouseEvent) => {
    stopCardNav(e)
    if (tiers.length > 1 && !selectedPriceName) {
      setPriceModalOpen(true)
      return
    }
    if (tiers.length > 1 && !selectedTier) {
      setPriceModalOpen(true)
      return
    }
    setPreferenceModalOpen(true)
  }

  const handlePriceConfirm = (option: NamedPrice) => {
    setSelectedPriceName(option.name)
    try {
      sessionStorage.setItem(`applebazaar_price_${product.id}`, option.name)
    } catch {
      /* ignore */
    }
    setPriceModalOpen(false)
    const moq = option.moq && option.moq > 0 ? option.moq : 1
    setOrderQty((q) => Math.max(q, moq))
    setPreferenceModalOpen(true)
  }

  const handlePreferenceConfirm = (cashierNote: string | null) => {
    const tier = selectedTier
    const price = tier?.price ?? product.price
    const moq = tier?.moq && tier.moq > 0 ? tier.moq : 1
    const qty = Math.max(orderQty, moq)
    playFlyToCart(addBtnRef.current, getProductImageUrl(product))
    addItem({
      productId: product.id,
      name: product.name,
      price,
      priceName: tier?.name,
      moq: tier?.moq,
      imageUrl: getProductImageUrl(product),
      quantity: qty,
      color: product.color,
      storage: product.storage,
      cashierNote: cashierNote ?? undefined,
    })
    setPreferenceModalOpen(false)
    setOrderQty(moq)
  }

  return (
    <>
      <article className={`product-card${quickAdd ? ' product-card--quick-add' : ''}`}>
        <Link
          to={`/product/${product.id}`}
          className="product-card-main"
          onClick={saveScrollPosition}
          state={product.storeLocations?.length ? { storeLocations: product.storeLocations } : undefined}
        >
          <div className="product-card-image">
            <FavoriteToggle productId={product.id} className="product-card-favorite" />
            {showImage ? (
              <img
                src={src}
                alt={product.name || 'Product'}
                width={400}
                height={400}
                sizes="(max-width: 640px) 50vw, (max-width: 1200px) 25vw, 240px"
                loading="lazy"
                decoding="async"
                onError={() => {
                  if (import.meta.env.DEV)
                    console.warn('[ProductCard] Image failed to load:', product.id, src)
                  setImgError(true)
                }}
              />
            ) : (
              <span className="product-card-no-image">No image</span>
            )}
          </div>
          <div className="product-card-body">
            <h3 className="product-card-title">{product.name || 'Product'}</h3>
            {(product.color || product.storage) && (
              <p className="product-card-specs">
                {[product.color, product.storage].filter(Boolean).join(' · ')}
              </p>
            )}
            {tiers.length > 0 ? (
              <div className="product-card-price-panels" aria-label="Price options">
                {tiers.map((tier) => {
                  const selected = selectedTier?.name === tier.name
                  return (
                    <button
                      key={tier.name}
                      type="button"
                      className={`product-card-price-panel${selected ? ' is-selected' : ''}`}
                      onClick={(e) => selectTier(e, tier)}
                      aria-pressed={selected}
                      aria-label={`${tier.name} ${formatCedi(tier.price)}`}
                    >
                      <span className="product-card-price-panel-name">{tier.name}</span>
                      <span className="product-card-price-panel-value">{formatCedi(tier.price)}</span>
                      {tier.moq != null && tier.moq > 0 && (
                        <span className="product-card-price-panel-moq">MOQ {tier.moq}</span>
                      )}
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="product-card-price">{formatCedi(fromPrice)}</p>
            )}
            <p className={`product-card-meta ${inStock ? '' : 'out'}`}>
              {inStock ? 'In stock' : 'Out of stock'}
            </p>
          </div>
        </Link>

        {quickAdd && (
          <div className="product-card-quick-add" onClick={stopCardNav}>
            <QuantityStepper
              size="sm"
              value={orderQty}
              min={orderMin}
              aria-label={`Quantity for ${product.name || 'product'}`}
              onChange={setOrderQty}
            />
            <button
              ref={addBtnRef}
              type="button"
              className="product-card-add-btn"
              onClick={beginAddToCart}
            >
              {orderQty > 1 ? `Add ${orderQty}` : 'Add'}
            </button>
          </div>
        )}
      </article>

      <PriceOptionsModal
        open={priceModalOpen}
        productName={product.name || 'Product'}
        options={tiers}
        selectedName={selectedPriceName}
        confirmLabel="Continue to cart"
        onConfirm={handlePriceConfirm}
        onClose={() => setPriceModalOpen(false)}
      />

      <AddToCartPreferenceModal
        open={preferenceModalOpen}
        productName={product.name || 'Product'}
        listedSpecs={[product.color, product.storage].filter(Boolean).join(' · ') || undefined}
        onConfirm={handlePreferenceConfirm}
        onClose={() => setPreferenceModalOpen(false)}
      />
    </>
  )
}
