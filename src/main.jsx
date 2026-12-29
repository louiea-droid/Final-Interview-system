import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import './styles/globals.css';
import './styles/tailwind.css';
import './styles/fonts.css';
import './styles/admin-shell.css';
import './styles/login.css';

import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider } from './components/ToastProvider';

// lazy too: it brings in Firebase Auth, which the TV and phone uploaders never need
const RequireAuth = lazy(() => import('./components/RequireAuth'));
const VisualBoard = lazy(() => import('./pages/VisualBoard'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminLayout = lazy(() => import('./pages/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminHistory = lazy(() => import('./pages/AdminHistory'));
const AdminHired = lazy(() => import('./pages/AdminHired'));
const AdminStaff = lazy(() => import('./pages/AdminStaff'));
const AdminRecords = lazy(() => import('./pages/AdminRecords'));
const AdminAnnouncements = lazy(() => import('./pages/AdminAnnouncements'));
const AdminVisualBoard = lazy(() => import('./pages/AdminVisualBoard'));
const AdminSettings = lazy(() => import('./pages/AdminSettings'));
const AdminHelp = lazy(() => import('./pages/AdminHelp'));
const UploadPhotos = lazy(() => import('./pages/UploadPhotos'));

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
    <BrowserRouter>
      <ToastProvider>
        {/* each page is its own chunk: the TV board and phone uploaders skip the admin code */}
        <Suspense fallback={null}>
        <Routes>
          {/* the board is the public face of the app */}
          <Route path="/" element={<Navigate to="/visual" replace />} />
          <Route path="/visual" element={<VisualBoard />} />

          <Route path="/admin/login" element={<AdminLogin />} />

          {/*
            The admin editor's "Preview" - the exact same board rendering as
            /visual, but reading the draft instead of the published layout,
            so it actually shows what unpublished changes will look like
            instead of the stale live board. A sibling of the AdminLayout
            group rather than nested in it, so it renders full-bleed like
            /visual does, not inside the admin sidebar shell.
          */}
          <Route
            path="/admin/visual-board/preview"
            element={
              <RequireAuth>
                <VisualBoard usePublished={false} />
              </RequireAuth>
            }
          />

          <Route
            path="/admin"
            element={
              <RequireAuth>
                <AdminLayout />
              </RequireAuth>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="history" element={<AdminHistory />} />
            <Route path="hired" element={<AdminHired />} />
            <Route path="staff" element={<AdminStaff />} />
            <Route path="records" element={<AdminRecords />} />
            <Route path="announcements" element={<AdminAnnouncements />} />
            <Route path="visual-board" element={<AdminVisualBoard />} />
            <Route path="settings" element={<AdminSettings />} />
            <Route path="help" element={<AdminHelp />} />
          </Route>

          {/* public: the shared photo upload link / QR (Settings > Upload link) */}
          <Route path="/upload/:code" element={<UploadPhotos />} />

          <Route path="*" element={<Navigate to="/visual" replace />} />
        </Routes>
        </Suspense>
      </ToastProvider>
    </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
