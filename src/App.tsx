import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import KonsolenPage from '@/pages/KonsolenPage';
import SpielePage from '@/pages/SpielePage';
import MeineSammlungPage from '@/pages/MeineSammlungPage';

export default function App() {
  return (
    <HashRouter>
      <ActionsProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<DashboardOverview />} />
            <Route path="konsolen" element={<KonsolenPage />} />
            <Route path="spiele" element={<SpielePage />} />
            <Route path="meine-sammlung" element={<MeineSammlungPage />} />
            <Route path="admin" element={<AdminPage />} />
          </Route>
        </Routes>
      </ActionsProvider>
    </HashRouter>
  );
}
