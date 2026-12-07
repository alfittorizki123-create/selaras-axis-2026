import { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { WorkspaceProvider, useWorkspace } from './store/WorkspaceContext.jsx';
import { AppShell, NAV_ITEMS } from './components/layout/AppShell.jsx';
import { TaskDetailDrawer } from './components/tasks/TaskDetailDrawer.jsx';
import { Button } from './components/ui/Primitives.jsx';
import { Modal } from './components/ui/Modal.jsx';
import { RingkasanPage } from './pages/RingkasanPage.jsx';
import { ProyekListPage } from './pages/ProyekListPage.jsx';
import { TugasPage } from './pages/TugasPage.jsx';
import { KalenderPage } from './pages/KalenderPage.jsx';
import { AnggotaTimPage } from './pages/AnggotaTimPage.jsx';
import { AktivitasLaporanPage } from './pages/AktivitasLaporanPage.jsx';
import { PanduanPage } from './pages/PanduanPage.jsx';

const VALID_PAGES = new Set(NAV_ITEMS.map((item) => item.id));

function readPageFromHash() {
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim();
  return VALID_PAGES.has(cleaned) ? cleaned : 'ringkasan';
}

function readInviteTokenFromSearch() {
  try {
    return new URLSearchParams(window.location.search).get('invite')?.trim() || '';
  } catch {
    return '';
  }
}

function clearInviteTokenFromUrl() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('invite')) return;
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // Abaikan jika browser membatasi replaceState
  }
}

function WorkspaceApp() {
  const { invitations, getMemberName, acceptInvitation, notify } = useWorkspace();

  const [currentPage, setCurrentPage] = useState(readPageFromHash);
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [urlInviteToken, setUrlInviteToken] = useState(readInviteTokenFromSearch);

  useEffect(() => {
    const onHashChange = () => setCurrentPage(readPageFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const matchedInvite = urlInviteToken
    ? (invitations || []).find((inv) => inv.token === urlInviteToken) || null
    : null;

  useEffect(() => {
    if (!urlInviteToken || matchedInvite) return;
    clearInviteTokenFromUrl();
    setUrlInviteToken('');
    notify('Tautan undangan sudah dipakai atau tidak berlaku lagi.', 'info');
  }, [urlInviteToken, matchedInvite, notify]);

  const navigate = (pageId) => {
    if (!VALID_PAGES.has(pageId)) return;
    window.location.hash = `#/${pageId}`;
    setCurrentPage(pageId);
  };

  const openProjectTasks = (projectId) => {
    setSelectedProjectId(projectId);
    navigate('tugas');
  };

  const handleDismissInvite = () => {
    clearInviteTokenFromUrl();
    setUrlInviteToken('');
  };

  const handleAcceptInviteLink = () => {
    if (!matchedInvite) return;
    const res = acceptInvitation(matchedInvite.id, { switchToMember: true });
    clearInviteTokenFromUrl();
    setUrlInviteToken('');
    if (res.ok) navigate('tim');
  };

  return (
    <>
      <AppShell currentPage={currentPage} onNavigate={navigate}>
        {currentPage === 'ringkasan' && <RingkasanPage onNavigate={navigate} />}
        {currentPage === 'proyek' && <ProyekListPage onOpenProjectTasks={openProjectTasks} />}
        {currentPage === 'tugas' && (
          <TugasPage
            selectedProjectId={selectedProjectId}
            onSelectProjectId={setSelectedProjectId}
            onNavigate={navigate}
          />
        )}
        {currentPage === 'kalender' && <KalenderPage />}
        {currentPage === 'tim' && <AnggotaTimPage />}
        {currentPage === 'aktivitas' && <AktivitasLaporanPage />}
        {currentPage === 'panduan' && <PanduanPage onNavigate={navigate} />}
      </AppShell>

      <Modal
        open={Boolean(matchedInvite)}
        onClose={handleDismissInvite}
        title="Undangan Bergabung ke Tim SELARAS"
        subtitle="Konfirmasi keikutsertaan Anda melalui tautan undangan."
        maxWidth="max-w-md"
      >
        {matchedInvite && (
          <div className="space-y-4">
            <div className="rounded-xl border border-neutral-200/80 bg-[#F6F7ED] p-4 text-xs dark:border-neutral-800 dark:bg-[#22221E]">
              <p className="text-neutral-600 dark:text-neutral-300">
                <strong className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                  {getMemberName(matchedInvite.invitedById)}
                </strong>{' '}
                mengundang Anda bergabung ke ruang kerja:
              </p>
              <dl className="mt-3 space-y-1.5">
                <div className="flex justify-between gap-3">
                  <dt className="text-neutral-500 dark:text-neutral-400">Nama</dt>
                  <dd className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {matchedInvite.name}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-neutral-500 dark:text-neutral-400">Jabatan / Divisi</dt>
                  <dd className="font-medium text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {matchedInvite.title}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-neutral-500 dark:text-neutral-400">Email</dt>
                  <dd className="font-medium text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {matchedInvite.email}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={handleDismissInvite}>
                Nanti Saja
              </Button>
              <Button onClick={handleAcceptInviteLink}>
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>Gabung Sekarang</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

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
