import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AppProvider } from './context/AppContext';
import ProtectedRoute from './components/ProtectedRoute';
import BillingModal from './components/BillingModal';
import Layout from './pages/Layout';
import AuthPage from './pages/AuthPage';
import HomePage from './pages/HomePage';
import WorkspacePage from './pages/WorkspacePage';
import TemplatesPage from './pages/TemplatesPage';
import PlansPage from './pages/PlansPage';
import BuilderPage from './pages/BuilderPage';
import PreviewPage from './pages/PreviewPage';
import PublishPage from './pages/PublishPage';
import ReviewPortalPage from './pages/ReviewPortalPage';

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{
            duration: 3000,
            style: {
              fontSize: '13px',
              borderRadius: '10px',
            },
          }}
        />
        <BillingModal />
        <Routes>
          <Route element={<Layout />}>
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/publish/:id" element={<PublishPage />} />
            <Route path="/review/:id" element={<ReviewPortalPage />} />

            <Route path="/" element={<HomePage />} />
            <Route path="/templates" element={<TemplatesPage />} />
            <Route path="/plans" element={<PlansPage />} />
            <Route
              path="/workspace"
              element={
                <ProtectedRoute>
                  <WorkspacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/builder/:id"
              element={
                <ProtectedRoute>
                  <BuilderPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/preview/:id"
              element={
                <ProtectedRoute>
                  <PreviewPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
