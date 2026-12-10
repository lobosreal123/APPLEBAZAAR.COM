import { useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../contexts/CartContext'
import { useAuth } from '../contexts/AuthContext'
import { formatCedi } from '../utils/currency'
import { isValidImageUrl } from '../utils/productMapping'
import QuantityStepper from './QuantityStepper'

export default function CartDrawer() {
  const {
    items,
    removeItem,
    updateQuantity,
    subtotal,
    totalItems,
    cartOpen,
    closeCart,
  } = useCart()
  const { user } = useAuth()

  const close = useCallback(() => closeCart(), [closeCart])

  useEffect(() => {
    if (!cartOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [cartOpen, close])

  return (
    <>
      <div
        className={`cart-drawer-backdrop${cartOpen ? ' visible' : ''}`}
        aria-hidden={!cartOpen}
        onClick={close}
      />
      <aside
        id="cart-drawer"
        className={`cart-drawer${cartOpen ? ' open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        aria-hidden={!cartOpen}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cart-drawer-header">
          <h2 className="cart-drawer-heading">
            Cart{totalItems > 0 ? ` (${totalItems})` : ''}
          </h2>
          <button
            type="button"
            className="cart-drawer-close"
            aria-label="Close cart"
            onClick={close}
          >
            ×
          </button>
        </div>

        <div className="cart-drawer-body">
          {totalItems === 0 ? (
            <div className="cart-drawer-empty">
              <p>Your cart is empty.</p>
              <button type="button" className="btn-primary" onClick={close}>
                Continue shopping
              </button>
            </div>
          ) : (
            <>
              <ul className="cart-item-list">
                {items.map((item) => (
                  <li key={item.cartLineId} className="cart-item-row">
                    <div className="cart-item-media">
                      {item.imageUrl && isValidImageUrl(item.imageUrl) ? (
                        <img
                          src={item.imageUrl}
                          alt=""
                          className="cart-item-image"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span className="cart-item-image-fallback">No image</span>
                      )}
                    </div>
                    <div className="cart-item-info">
                      <p className="cart-item-name">{item.name}</p>
                      {(item.color || item.storage) && (
                        <p className="cart-item-specs">
                          {[item.color, item.storage].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {item.priceName && (
                        <p className="cart-price-option">
                          Price: <strong>{item.priceName}</strong>
                          {item.moq != null && item.moq > 0 ? ` · MOQ ${item.moq}` : ''}
                        </p>
                      )}
                      {item.cashierNote && (
                        <p className="cart-cashier-note">
                          <span className="cart-cashier-note-label">Note for cashier</span>
                          {item.cashierNote}
                        </p>
                      )}
                      <p className="cart-item-unit">{formatCedi(item.price)} each</p>
                    </div>
                    <div className="cart-item-controls">
                      <QuantityStepper
                        size="sm"
                        value={item.quantity}
                        min={item.moq && item.moq > 0 ? item.moq : 1}
                        aria-label={`Quantity for ${item.name}`}
                        onChange={(next) => updateQuantity(item.cartLineId, next)}
                      />
                      <p className="cart-item-line-total">
                        {formatCedi(item.price * item.quantity)}
                      </p>
                      <button
                        type="button"
                        className="btn-outline cart-item-remove"
                        onClick={() => removeItem(item.cartLineId)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {totalItems > 0 && (
          <div className="cart-drawer-footer">
            <p className="cart-subtotal">Subtotal: {formatCedi(subtotal)}</p>
            {user ? (
              <Link
                to="/checkout"
                className="btn-primary cart-drawer-checkout"
                onClick={close}
              >
                Proceed to checkout
              </Link>
            ) : (
              <p className="cart-drawer-login-hint">
                <Link to="/login" state={{ from: { pathname: '/checkout' } }} onClick={close}>
                  Log in
                </Link>{' '}
                to proceed to checkout.
              </p>
            )}
          </div>
        )}
      </aside>
    </>
  )
}
