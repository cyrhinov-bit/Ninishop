import React, { useLayoutEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext';
import { AdminGuard } from './components/admin/AdminGuard';
import { AccountGuard } from './components/account/AccountGuard';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';

// Public Pages
import { StorePage } from './pages/public/StorePage';
import { CategoryPage } from './pages/public/CategoryPage';
import { ProductDetailPage } from './pages/public/ProductDetailPage';
import { SearchPage } from './pages/public/SearchPage';
import { CartPage } from './pages/public/CartPage';
import { CheckoutPage } from './pages/public/CheckoutPage';
import { CheckoutSuccessPage } from './pages/public/CheckoutSuccessPage';

// Customer Account Pages
import { LoginPage } from './pages/account/LoginPage';
import { RegisterPage } from './pages/account/RegisterPage';
import { ForgotPasswordPage } from './pages/account/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/account/ResetPasswordPage';
import { AccountPage } from './pages/account/AccountPage';
import { AccountOrderPage } from './pages/account/AccountOrderPage';

// Public Legal Pages
import { TermsPage } from './pages/public/legal/TermsPage';
import { PrivacyPage } from './pages/public/legal/PrivacyPage';
import { ReturnsPage } from './pages/public/legal/ReturnsPage';
import { ShippingPage } from './pages/public/legal/ShippingPage';

// Admin Pages
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminOrderDetailPage } from './pages/admin/AdminOrderDetailPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminProductFormPage } from './pages/admin/AdminProductFormPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminSlidesPage } from './pages/admin/AdminSlidesPage';
import { AdminMediaPage } from './pages/admin/AdminMediaPage';
import { AdminCustomersPage } from './pages/admin/AdminCustomersPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminShippingPage } from './pages/admin/AdminShippingPage';
import { AdminShippingSettingsPage } from './pages/admin/AdminShippingSettingsPage';
import { AdminContentOverviewPage } from './pages/admin/AdminContentOverviewPage';
import { AdminPromotionsPage } from './pages/admin/AdminPromotionsPage';

// App Layout that hides public header/footer on admin routes
const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const isAdmin = location.pathname.startsWith('/admin') && location.pathname !== '/admin/login';

  useLayoutEffect(() => {
    if (navigationType !== 'POP' && !location.hash) {
      window.scrollTo(0, 0);
    }
  }, [location.key, location.hash, navigationType]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-orange-600 selection:text-white">
      {!isAdmin && <Header />}
      <div className="flex-1 flex flex-col">{children}</div>
      {!isAdmin && <Footer />}
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <AppLayout>
            <Routes>
              {/* Separate storefront sections */}
              <Route path="/" element={<Navigate to="/cuisine" replace />} />
              <Route path="/cuisine" element={<StorePage productType="dish" />} />
              <Route path="/produits-alimentaires" element={<StorePage productType="food_product" />} />
              <Route path="/category/:slug" element={<CategoryPage />} />
              <Route path="/product/:slug" element={<ProductDetailPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/checkout/success" element={<CheckoutSuccessPage />} />

              {/* Customer Accounts */}
              <Route path="/account/login" element={<LoginPage />} />
              <Route path="/account/register" element={<RegisterPage />} />
              <Route path="/account/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/account/reset-password" element={<ResetPasswordPage />} />
              <Route path="/account" element={<AccountGuard><AccountPage /></AccountGuard>} />
              <Route path="/account/orders/:id" element={<AccountGuard><AccountOrderPage /></AccountGuard>} />

              {/* Informative & Legal Pages */}
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/returns" element={<ReturnsPage />} />
              <Route path="/shipping" element={<ShippingPage />} />

              {/* Admin Login Route (Public) */}
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* Protected Admin Portal Routes */}
              <Route
                path="/admin"
                element={
                  <AdminGuard>
                    <AdminDashboardPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/orders"
                element={
                  <AdminGuard>
                    <AdminOrdersPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/orders/:id"
                element={
                  <AdminGuard>
                    <AdminOrderDetailPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/products"
                element={
                  <AdminGuard>
                    <AdminProductsPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/products/new"
                element={
                  <AdminGuard>
                    <AdminProductFormPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/products/:id/edit"
                element={
                  <AdminGuard>
                    <AdminProductFormPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/categories"
                element={
                  <AdminGuard>
                    <AdminCategoriesPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/content"
                element={
                  <AdminGuard>
                    <AdminContentOverviewPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/content/slides"
                element={
                  <AdminGuard>
                    <AdminSlidesPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/content/images"
                element={
                  <AdminGuard>
                    <AdminMediaPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/promotions"
                element={
                  <AdminGuard>
                    <AdminPromotionsPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/customers"
                element={
                  <AdminGuard>
                    <AdminCustomersPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/analytics"
                element={
                  <AdminGuard>
                    <AdminAnalyticsPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/shipping"
                element={
                  <AdminGuard>
                    <AdminShippingPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/shipping/settings"
                element={
                  <AdminGuard>
                    <AdminShippingSettingsPage />
                  </AdminGuard>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <AdminGuard>
                    <AdminSettingsPage />
                  </AdminGuard>
                }
              />
              {/* Catch-all Route: redirect to home storefront */}
              <Route path="*" element={<Navigate to="/cuisine" replace />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
