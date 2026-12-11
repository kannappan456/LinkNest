import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import AuthLayout from './layouts/AuthLayout';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardPage from './pages/DashboardPage';
import MyLinksPage from './pages/MyLinksPage';
import CollectionsPage from './pages/CollectionsPage';
import SharedWithMePage from './pages/SharedWithMePage';
import SharedCollectionDetailPage from './pages/SharedCollectionDetailPage';
import ShortenUrlPage from './pages/ShortenUrlPage';
import MyShortLinksPage from './pages/MyShortLinksPage';
import QrCodesPage from './pages/QrCodesPage';
import QrStudioPage from './pages/QrStudioPage';
import AnalyticsPage from './pages/AnalyticsPage';
import FavouritesPage from './pages/FavouritesPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route
            path="/links"
            element={
              <ProtectedRoute>
                <MyLinksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/collections"
            element={
              <ProtectedRoute>
                <CollectionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shared"
            element={
              <ProtectedRoute>
                <SharedWithMePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shared/:id"
            element={
              <ProtectedRoute>
                <SharedCollectionDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shorten"
            element={
              <ProtectedRoute>
                <ShortenUrlPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/short-links"
            element={
              <ProtectedRoute>
                <MyShortLinksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/qr-codes"
            element={
              <ProtectedRoute>
                <QrCodesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/qr-studio/:id"
            element={
              <ProtectedRoute>
                <QrStudioPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <AnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/favourites"
            element={
              <ProtectedRoute>
                <FavouritesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
