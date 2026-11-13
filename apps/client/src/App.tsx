import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';

const Dashboard = lazy(() => import('./routes/dashboard/Dashboard'));
const AdminApp = lazy(() => import('./routes/admin/AdminApp'));
const PlayerApp = lazy(() => import('./routes/play/PlayerApp'));

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="/play" element={<PlayerApp />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
