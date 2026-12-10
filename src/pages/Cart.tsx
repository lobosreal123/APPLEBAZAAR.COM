import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCart } from '../contexts/CartContext'

/** Deep link / legacy /cart opens the side cart and returns to shopping. */
export default function Cart() {
  const { openCart } = useCart()
  const navigate = useNavigate()

  useEffect(() => {
    openCart()
    if (typeof window !== 'undefined' && window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/', { replace: true })
    }
  }, [openCart, navigate])

  return null
}
