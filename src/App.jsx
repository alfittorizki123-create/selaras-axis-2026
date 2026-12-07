import { useEffect, useState } from 'react';
import { WorkspaceProvider } from './store/WorkspaceContext.jsx';
import { AppShell, NAV_ITEMS } from './components/layout/AppShell.jsx';
import { TaskDetailDrawer } from './components/tasks/TaskDetailDrawer.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ProjectsPage } from './pages/ProjectsPage.jsx';
import { WorkloadPage } from './pages/WorkloadPage.jsx';
import { ActivityPage } from './pages/ActivityPage.jsx';

const VALID_PAGES = new Set(NAV_ITEMS.map((item) => item.id));

function readPageFromHash() {
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_PAGES.has(cleaned) ? cleaned : 'dashboard';
}

function WorkspaceApp() {
  const [currentPage, setCurrentPage] = useState(readPageFromHash);

  useEffect(() => {
    const onHashChange = () => setCurrentPage(readPageFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (pageId) => {
    if (!VALID_PAGES.has(pageId)) return;
    window.location.hash = `#/${pageId}`;
    setCurrentPage(pageId);
  };

  return (
    <>
      <AppShell currentPage={currentPage} onNavigate={navigate}>
        {currentPage === 'dashboard' && <DashboardPage onNavigate={navigate} />}
        {currentPage === 'proyek' && <ProjectsPage />}
        {currentPage === 'beban-kerja' && <WorkloadPage />}
        {currentPage === 'aktivitas' && <ActivityPage />}
      </AppShell>

      <TaskDetailDrawer />
    </>
  );
}

export default function App() {
  return (
    <WorkspaceProvider>
      <WorkspaceApp />
    </WorkspaceProvider>
  );
}