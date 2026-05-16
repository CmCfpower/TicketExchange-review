import { Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/context/AuthContext'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { AdminRoute } from '@/pages/admin/AdminRoute'

// Buyer
import CatalogPage from '@/pages/CatalogPage'
import ListingPage from '@/pages/ListingPage'
import CheckoutSuccessPage from '@/pages/CheckoutSuccessPage'
import CheckoutFailPage from '@/pages/CheckoutFailPage'
import PurchasesPage from '@/pages/PurchasesPage'
import TicketPage from '@/pages/TicketPage'
import DisputePage from '@/pages/DisputePage'

// Seller
import BecomeSellerPage from '@/pages/BecomeSellerPage'
import NewListingPage from '@/pages/NewListingPage'
import SellerListingsPage from '@/pages/SellerListingsPage'
import PayoutsPage from '@/pages/PayoutsPage'

// Admin
import DashboardPage from '@/pages/admin/DashboardPage'
import DisputesPage from '@/pages/admin/DisputesPage'
import DisputeDetailPage from '@/pages/admin/DisputeDetailPage'
import UsersPage from '@/pages/admin/UsersPage'
import ListingsAdminPage from '@/pages/admin/ListingsAdminPage'
import TransactionsAdminPage from '@/pages/admin/TransactionsAdminPage'
import BlacklistPage from '@/pages/admin/BlacklistPage'

// Auth
import LoginPage from '@/pages/LoginPage'

// Legal
import PrivacyPage from '@/pages/PrivacyPage'
import TermsPage from '@/pages/TermsPage'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public */}
        <Route path="/" element={<CatalogPage />} />
        <Route path="/listings/:id" element={<ListingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />

        {/* Checkout callbacks */}
        <Route path="/checkout/success" element={<CheckoutSuccessPage />} />
        <Route path="/checkout/fail" element={<CheckoutFailPage />} />

        {/* Buyer account — requires auth */}
        <Route path="/account/purchases" element={<ProtectedRoute><PurchasesPage /></ProtectedRoute>} />
        <Route path="/account/ticket/:id" element={<ProtectedRoute><TicketPage /></ProtectedRoute>} />
        <Route path="/account/dispute/:id" element={<ProtectedRoute><DisputePage /></ProtectedRoute>} />

        {/* Seller — requires auth */}
        <Route path="/become-seller" element={<ProtectedRoute><BecomeSellerPage /></ProtectedRoute>} />
        <Route path="/listings/new" element={<ProtectedRoute><NewListingPage /></ProtectedRoute>} />
        <Route path="/account/listings" element={<ProtectedRoute><SellerListingsPage /></ProtectedRoute>} />
        <Route path="/account/payouts" element={<ProtectedRoute><PayoutsPage /></ProtectedRoute>} />

        {/* Admin — requires admin role */}
        <Route path="/admin" element={<AdminRoute><DashboardPage /></AdminRoute>} />
        <Route path="/admin/disputes" element={<AdminRoute><DisputesPage /></AdminRoute>} />
        <Route path="/admin/disputes/:id" element={<AdminRoute><DisputeDetailPage /></AdminRoute>} />
        <Route path="/admin/users" element={<AdminRoute><UsersPage /></AdminRoute>} />
        <Route path="/admin/listings" element={<AdminRoute><ListingsAdminPage /></AdminRoute>} />
        <Route path="/admin/transactions" element={<AdminRoute><TransactionsAdminPage /></AdminRoute>} />
        <Route path="/admin/blacklist" element={<AdminRoute><BlacklistPage /></AdminRoute>} />
      </Routes>
    </AuthProvider>
  )
}
