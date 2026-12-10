import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useCart } from '../contexts/CartContext'
import { useCartFly, HEADER_CART_ID } from '../contexts/CartFlyContext'
import { ShopCategoryProvider } from '../contexts/ShopCategoryContext'
import { ShopCategoryToggle, ShopCategoryDrawer } from './ShopCategoryPanel'
import CartDrawer from './CartDrawer'
import FreeImeiCheck from './FreeImeiCheck'
import { useAdmin } from '../hooks/useAdmin'
import { useFavorites } from '../contexts/FavoritesContext'
import type { ReactNode } from 'react'

const SEARCH_DEBOUNCE_MS = 280
const WHATSAPP_NUMBER = '233540346875'
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`
const WHATSAPP_QR_URL = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(WHATSAPP_URL)}`

export default function Layout({ children }: { children: ReactNode }) {
  const { user, profile, loading, signOut } = useAuth()
  const profileLabel = profile?.username?.trim() || user?.email?.split('@')[0] || 'Profile'
  const { isAdmin } = useAdmin()
  const { totalItems, cartOpen, toggleCart } = useCart()
  const { count: favoritesCount } = useFavorites()
  const { cartBump } = useCartFly()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const qFromUrl = location.pathname === '/' ? searchParams.get('q') ?? '' : ''
  const [searchInput, setSearchInput] = useState(qFromUrl)
  const [supportPopupOpen, setSupportPopupOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const isHome = location.pathname === '/'
  const isFavoritesView = isHome && searchParams.get('view') === 'favorites'
  const isAccount =
    location.pathname === '/profile' ||
    location.pathname === '/my-orders' ||
    location.pathname.startsWith('/my-orders/') ||
    location.pathname === '/login' ||
    location.pathname === '/signup'

  useEffect(() => {
    setSearchInput(qFromUrl)
  }, [qFromUrl])

  useEffect(() => {
    if (qFromUrl) {
      try {
        sessionStorage.setItem('applebazaar_search', qFromUrl)
      } catch {
        /* ignore */
      }
    }
  }, [qFromUrl])

  useEffect(() => {
    setAccountMenuOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!accountMenuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [accountMenuOpen])

  // Live filter on Home: sync input to URL. Clear immediately when empty so it doesn't reappear; debounce when typing.
  useEffect(() => {
    if (location.pathname !== '/') return
    const value = searchInput.trim()
    if (value === '') {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
        debounceRef.current = null
      }
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('q')
          return next
        },
        { replace: true }
      )
      return
    }
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.set('q', value)
          return next
        },
        { replace: true }
      )
    }, SEARCH_DEBOUNCE_MS)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [searchInput, location.pathname, setSearchParams])

  const savedSearch =
    location.pathname !== '/'
      ? typeof sessionStorage !== 'undefined'
        ? sessionStorage.getItem('applebazaar_search') ?? ''
        : ''
      : ''
  const q = searchParams.get('q')
  const shopTo =
    location.pathname === '/'
      ? q
        ? `/?q=${encodeURIComponent(q)}`
        : '/'
      : savedSearch
        ? `/?q=${encodeURIComponent(savedSearch)}`
        : '/'

  const favoritesTo =
    isFavoritesView
      ? shopTo
      : { pathname: '/', search: q ? `?q=${encodeURIComponent(q)}&view=favorites` : '?view=favorites' }

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const value = (form.elements.namedItem('q') as HTMLInputElement | null)?.value?.trim() ?? ''
    if (value) {
      navigate(`/?q=${encodeURIComponent(value)}`)
    } else {
      navigate('/')
    }
  }

  const handleSignOut = async () => {
    setAccountMenuOpen(false)
    await signOut()
    navigate('/')
  }

  return (
    <ShopCategoryProvider>
      <ShopCategoryDrawer />
      <CartDrawer />
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-header-brand">
            <div className="app-header-category-slot app-header-category-slot--desktop">
              <ShopCategoryToggle />
            </div>
            <Link to={shopTo} className="app-logo" aria-label="Apple Bazaar home">
              <img src="/favicon.png" alt="" className="app-logo-img" width={36} height={36} />
              <span className="app-logo-text">APPLE BAZAAR</span>
            </Link>
          </div>

          <div className="app-header-search-row">
            <div className="app-header-category-slot app-header-category-slot--mobile">
              <ShopCategoryToggle />
            </div>
            <form className="app-search-form" role="search" onSubmit={handleSearchSubmit}>
              <span className="app-search-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
              </span>
              <input
                type="search"
                name="q"
                className="app-search"
                placeholder="Search devices, accessories…"
                aria-label="Search products"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                autoComplete="off"
                enterKeyHint="search"
              />
              {searchInput && (
                <button
                  type="button"
                  className="app-search-clear"
                  aria-label="Clear search"
                  onClick={() => setSearchInput('')}
                >
                  ×
                </button>
              )}
            </form>
          </div>

          <div className="app-header-free-check">
            <FreeImeiCheck />
          </div>

          <nav className="app-nav" aria-label="Account and cart">
            <div className="app-nav-desktop-links">
              {favoritesCount > 0 && (
                <Link
                  to={favoritesTo}
                  className={`app-nav-link${isFavoritesView ? ' is-active' : ''}`}
                >
                  Favorites
                  <span className="app-nav-badge">{favoritesCount}</span>
                </Link>
              )}
              {user && (
                <>
                  <Link
                    to="/profile"
                    className={`app-nav-link${location.pathname === '/profile' ? ' is-active' : ''}`}
                    title="My profile"
                  >
                    {profileLabel}
                  </Link>
                  <Link
                    to="/my-orders"
                    className={`app-nav-link${location.pathname.startsWith('/my-orders') ? ' is-active' : ''}`}
                  >
                    My orders
                  </Link>
                </>
              )}
              {user && isAdmin && (
                <Link
                  to="/admin"
                  className={`app-nav-link${location.pathname === '/admin' ? ' is-active' : ''}`}
                >
                  Admin
                </Link>
              )}
            </div>

            <div className="app-nav-actions">
              <button
                type="button"
                className="btn-outline app-nav-support-btn app-nav-support-btn--desktop"
                title="Contact support on WhatsApp: +233 54 034 6875"
                aria-label="Contact support on WhatsApp"
                onClick={() => setSupportPopupOpen(true)}
              >
                Support
              </button>

              <button
                type="button"
                id={HEADER_CART_ID}
                className={`btn-cart${cartBump ? ' cart-land-bounce' : ''}${cartOpen ? ' is-active' : ''}`}
                aria-label={totalItems > 0 ? `Cart, ${totalItems} items` : 'Cart'}
                aria-expanded={cartOpen}
                aria-controls="cart-drawer"
                onClick={toggleCart}
              >
                <svg className="btn-cart-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 6h15l-1.5 9h-12z" />
                  <path d="M6 6L5 3H2" />
                  <circle cx="9" cy="20" r="1.2" fill="currentColor" stroke="none" />
                  <circle cx="18" cy="20" r="1.2" fill="currentColor" stroke="none" />
                </svg>
                <span className="btn-cart-label">Cart</span>
                {totalItems > 0 && <span className="app-nav-badge app-nav-badge--on-accent">{totalItems}</span>}
              </button>

              <div className="app-account-menu" ref={accountMenuRef}>
                <button
                  type="button"
                  className={`app-account-trigger${accountMenuOpen ? ' is-open' : ''}${isAccount ? ' is-active' : ''}`}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                  onClick={() => setAccountMenuOpen((o) => !o)}
                >
                  <span className="app-account-avatar" aria-hidden="true">
                    {(user ? profileLabel : 'Guest').charAt(0).toUpperCase()}
                  </span>
                  <span className="app-account-trigger-label">
                    {!loading && user ? profileLabel : 'Account'}
                  </span>
                  <svg className="app-account-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>

                {accountMenuOpen && (
                  <>
                    <button
                      type="button"
                      className="app-account-backdrop"
                      aria-label="Close account menu"
                      onClick={() => setAccountMenuOpen(false)}
                    />
                    <div className="app-account-dropdown" role="menu">
                      {user ? (
                        <>
                          <div className="app-account-dropdown-head">
                            <p className="app-account-dropdown-name">{profileLabel}</p>
                            {user.email && <p className="app-account-dropdown-email">{user.email}</p>}
                          </div>
                          <Link to="/profile" role="menuitem" className="app-account-item" onClick={() => setAccountMenuOpen(false)}>
                            Profile
                          </Link>
                          <Link to="/my-orders" role="menuitem" className="app-account-item" onClick={() => setAccountMenuOpen(false)}>
                            My orders
                          </Link>
                          <Link to={favoritesTo} role="menuitem" className="app-account-item" onClick={() => setAccountMenuOpen(false)}>
                            Favorites{favoritesCount > 0 ? ` (${favoritesCount})` : ''}
                          </Link>
                          {isAdmin && (
                            <Link to="/admin" role="menuitem" className="app-account-item" onClick={() => setAccountMenuOpen(false)}>
                              Admin
                            </Link>
                          )}
                          <button
                            type="button"
                            role="menuitem"
                            className="app-account-item"
                            onClick={() => {
                              setAccountMenuOpen(false)
                              setSupportPopupOpen(true)
                            }}
                          >
                            Contact support
                          </button>
                          <button type="button" role="menuitem" className="app-account-item app-account-item--danger" onClick={handleSignOut}>
                            Sign out
                          </button>
                        </>
                      ) : (
                        <>
                          <Link to="/login" role="menuitem" className="app-account-item" onClick={() => setAccountMenuOpen(false)}>
                            Log in
                          </Link>
                          <Link to="/signup" role="menuitem" className="app-account-item app-account-item--primary" onClick={() => setAccountMenuOpen(false)}>
                            Sign up
                          </Link>
                          <button
                            type="button"
                            role="menuitem"
                            className="app-account-item"
                            onClick={() => {
                              setAccountMenuOpen(false)
                              setSupportPopupOpen(true)
                            }}
                          >
                            Contact support
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </nav>
        </div>
      </header>

      {supportPopupOpen && (
        <div
          className="support-popup-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="support-popup-title"
          onClick={(e) => e.target === e.currentTarget && setSupportPopupOpen(false)}
        >
          <div className="support-popup">
            <button
              type="button"
              className="support-popup-close"
              aria-label="Close"
              onClick={() => setSupportPopupOpen(false)}
            >
              ×
            </button>
            <h2 id="support-popup-title" className="support-popup-title">
              Contact support
            </h2>
            <p className="support-popup-hint">Scan the code with your phone or use the link below.</p>
            <img
              src={WHATSAPP_QR_URL}
              alt="WhatsApp QR code: scan to chat"
              width={140}
              height={140}
              className="support-popup-qr"
              loading="lazy"
              decoding="async"
            />
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary support-popup-link"
              onClick={() => setSupportPopupOpen(false)}
            >
              Open WhatsApp to chat
            </a>
            <p className="support-popup-number">+233 54 034 6875</p>
          </div>
        </div>
      )}

      <main className="app-main">{children}</main>

      <nav className="app-bottom-nav" aria-label="Primary">
        <Link to={shopTo} className={`app-bottom-nav-item${isHome && !isFavoritesView ? ' is-active' : ''}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 10.5L12 3l9 7.5" />
            <path d="M5 9.5V21h14V9.5" />
          </svg>
          <span>Shop</span>
        </Link>
        <Link to={favoritesTo} className={`app-bottom-nav-item${isFavoritesView ? ' is-active' : ''}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 21s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 11c0 5.5-7 10-7 10z" />
          </svg>
          <span>Saved{favoritesCount > 0 ? ` (${favoritesCount})` : ''}</span>
        </Link>
        <button
          type="button"
          className={`app-bottom-nav-item${cartOpen ? ' is-active' : ''}`}
          aria-expanded={cartOpen}
          aria-controls="cart-drawer"
          onClick={toggleCart}
        >
          <span className="app-bottom-nav-icon-wrap">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 6h15l-1.5 9h-12z" />
              <path d="M6 6L5 3H2" />
              <circle cx="9" cy="20" r="1.2" fill="currentColor" stroke="none" />
              <circle cx="18" cy="20" r="1.2" fill="currentColor" stroke="none" />
            </svg>
            {totalItems > 0 && <span className="app-bottom-nav-dot">{totalItems > 99 ? '99+' : totalItems}</span>}
          </span>
          <span>Cart</span>
        </button>
        <button
          type="button"
          className={`app-bottom-nav-item${isAccount || accountMenuOpen ? ' is-active' : ''}`}
          onClick={() => setAccountMenuOpen((o) => !o)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="3.5" />
            <path d="M5 20a7 7 0 0114 0" />
          </svg>
          <span>Account</span>
        </button>
      </nav>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <p className="app-footer-brand">APPLE BAZAAR</p>
          <p className="app-footer-tagline">Quality devices you can trust</p>
          <nav className="app-footer-links" aria-label="Footer">
            <Link to={shopTo}>Shop</Link>
            <button type="button" className="app-footer-support" onClick={() => toggleCart()}>
              Cart
            </button>
            {user ? (
              <>
                <Link to="/profile">Profile</Link>
                <Link to="/my-orders">Orders</Link>
              </>
            ) : (
              <>
                <Link to="/login">Log in</Link>
                <Link to="/signup">Sign up</Link>
              </>
            )}
            <button type="button" className="app-footer-support" onClick={() => setSupportPopupOpen(true)}>
              Support
            </button>
          </nav>
          <p className="app-footer-copy">© {new Date().getFullYear()} Applebazaar</p>
        </div>
      </footer>
    </ShopCategoryProvider>
  )
}
