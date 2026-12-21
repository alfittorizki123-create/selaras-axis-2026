import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { WorkspaceProvider, useWorkspace } from './store/WorkspaceContext.jsx';
import { AppShell, NAV_ITEMS } from './components/layout/AppShell.jsx';
import { TaskDetailDrawer } from './components/tasks/TaskDetailDrawer.jsx';
import { Button } from './components/ui/Primitives.jsx';
import { ConfirmDialog, Modal } from './components/ui/Modal.jsx';
import { RingkasanPage } from './pages/RingkasanPage.jsx';
import { runPageTransition } from './utils/viewTransitions.js';

const PAGE_LOADERS = {
  proyek: () =>
    import('./pages/ProyekListPage.jsx').then((m) => ({ default: m.ProyekListPage })),
  tugas: () =>
    import('./pages/TugasPage.jsx').then((m) => ({ default: m.TugasPage })),
  kalender: () =>
    import('./pages/KalenderPage.jsx').then((m) => ({ default: m.KalenderPage })),
  tim: () =>
    import('./pages/AnggotaTimPage.jsx').then((m) => ({ default: m.AnggotaTimPage })),
  aktivitas: () =>
    import('./pages/AktivitasLaporanPage.jsx').then((m) => ({
      default: m.AktivitasLaporanPage,
    })),
  panduan: () =>
    import('./pages/PanduanPage.jsx').then((m) => ({ default: m.PanduanPage })),
};

const pageLoaderCache = new Map();

function preloadPage(pageId) {
  const loader = PAGE_LOADERS[pageId];
  if (!loader) return Promise.resolve();
  if (!pageLoaderCache.has(pageId)) {
    const promise = loader().catch((err) => {
      pageLoaderCache.delete(pageId);
      throw err;
    });
    pageLoaderCache.set(pageId, promise);
  }
  return pageLoaderCache.get(pageId);
}

const ProyekListPage = lazy(() => preloadPage('proyek'));
const TugasPage = lazy(() => preloadPage('tugas'));
const KalenderPage = lazy(() => preloadPage('kalender'));
const AnggotaTimPage = lazy(() => preloadPage('tim'));
const AktivitasLaporanPage = lazy(() => preloadPage('aktivitas'));
const PanduanPage = lazy(() => preloadPage('panduan'));

function PageLoadingFallback() {
  return (
    <div
      className="flex min-h-[240px] items-center justify-center rounded-2xl border border-neutral-200/80 bg-white/70 p-6 text-sm text-neutral-500 dark:border-neutral-800 dark:bg-[#191918]/70 dark:text-neutral-400"
      role="status"
      aria-live="polite"
    >
      Memuat halaman...
    </div>
  );
}

const VALID_PAGES = new Set(NAV_ITEMS.map((item) => item.id));
const NAV_INDEX_MAP = new Map(NAV_ITEMS.map((item, idx) => [item.id, idx]));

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
  const {
    projects,
    invitations,
    getMemberName,
    acceptInvitation,
    closeTaskDetail,
    pendingSubtaskCompletion,
    confirmPendingSubtaskCompletion,
    cancelPendingSubtaskCompletion,
    notify,
  } = useWorkspace();

  const [currentPage, setCurrentPage] = useState(readPageFromHash);
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [aktivitasTabRequest, setAktivitasTabRequest] = useState({ tab: 'laporan', key: 0 });
  const [urlInviteToken, setUrlInviteToken] = useState(readInviteTokenFromSearch);
  const invalidInviteNotifiedRef = useRef('');
  const currentPageRef = useRef(currentPage);
  const pendingProgrammaticHashRef = useRef('');

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    const warmPages = () => {
      Object.keys(PAGE_LOADERS).forEach((pageId) => {
        preloadPage(pageId).catch(() => {});
      });
    };

    if (typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(warmPages, { timeout: 1500 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timerId = window.setTimeout(warmPages, 1200);
    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const currentHash = window.location.hash;
      if (
        pendingProgrammaticHashRef.current &&
        currentHash === pendingProgrammaticHashRef.current
      ) {
        pendingProgrammaticHashRef.current = '';
        return;
      }
      pendingProgrammaticHashRef.current = '';

      const nextPage = readPageFromHash();
      if (nextPage === currentPageRef.current) {
        closeTaskDetail();
        return;
      }

      const oldIdx = NAV_INDEX_MAP.get(currentPageRef.current) ?? 0;
      const newIdx = NAV_INDEX_MAP.get(nextPage) ?? 0;
      const type = newIdx >= oldIdx ? 'nav-down' : 'nav-up';

      runPageTransition({
        preload: () => preloadPage(nextPage),
        type,
        update: () => {
          closeTaskDetail();
          currentPageRef.current = nextPage;
          setCurrentPage(nextPage);
        },
      });
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [closeTaskDetail]);

  useEffect(() => {
    if (selectedProjectId === 'all') return;
    const stillExists = projects.some((p) => p.id === selectedProjectId);
    if (!stillExists) {
      setSelectedProjectId('all');
    }
  }, [projects, selectedProjectId]);

  const matchedInvite = urlInviteToken
    ? (invitations || []).find((inv) => inv.token === urlInviteToken) || null
    : null;

  useEffect(() => {
    if (!urlInviteToken || matchedInvite) return;
    clearInviteTokenFromUrl();
    setUrlInviteToken('');
    if (invalidInviteNotifiedRef.current !== urlInviteToken) {
      invalidInviteNotifiedRef.current = urlInviteToken;
      notify('Tautan undangan sudah dipakai atau tidak berlaku lagi.', 'info');
    }
  }, [urlInviteToken, matchedInvite, notify]);

  const navigate = useCallback(
    (pageId, options) => {
      if (!VALID_PAGES.has(pageId)) return;

      const targetHash = `#/${pageId}`;
      const syncHash = () => {
        if (window.location.hash !== targetHash) {
          pendingProgrammaticHashRef.current = targetHash;
          window.location.hash = targetHash;
        }
      };

      const commitState = () => {
        if (pageId === 'aktivitas') {
          setAktivitasTabRequest((prev) => ({
            tab: options?.tab || 'laporan',
            key: prev.key + 1,
          }));
        }
        if (options?.projectId !== undefined) {
          setSelectedProjectId(options.projectId);
        }
        closeTaskDetail();
        currentPageRef.current = pageId;
        setCurrentPage(pageId);
      };

      if (pageId === currentPageRef.current && options?.transitionType !== 'drill-in') {
        commitState();
        syncHash();
        window.scrollTo(0, 0);
        return;
      }

      const oldIdx = NAV_INDEX_MAP.get(currentPageRef.current) ?? 0;
      const newIdx = NAV_INDEX_MAP.get(pageId) ?? 0;
      const type =
        options?.transitionType === 'drill-in'
          ? 'drill-in'
          : newIdx >= oldIdx
            ? 'nav-down'
            : 'nav-up';

      runPageTransition({
        preload: () => preloadPage(pageId),
        type,
        update: () => {
          commitState();
          syncHash();
        },
      });
      window.scrollTo(0, 0);
    },
    [closeTaskDetail]
  );

  const openProjectTasks = useCallback(
    (projectId) => {
      navigate('tugas', { transitionType: 'drill-in', projectId });
    },
    [navigate]
  );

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
      <AppShell
        currentPage={currentPage}
        selectedProjectId={selectedProjectId}
        onNavigate={navigate}
        onPreloadPage={preloadPage}
        onSelectProject={openProjectTasks}
      >
        {currentPage === 'ringkasan' && <RingkasanPage onNavigate={navigate} />}
        {currentPage !== 'ringkasan' && (
          <Suspense fallback={<PageLoadingFallback />}>
            {currentPage === 'proyek' && (
              <ProyekListPage onOpenProjectTasks={openProjectTasks} />
            )}
            {currentPage === 'tugas' && (
              <TugasPage
                selectedProjectId={selectedProjectId}
                onSelectProjectId={setSelectedProjectId}
                onNavigate={navigate}
              />
            )}
            {currentPage === 'kalender' && <KalenderPage />}
            {currentPage === 'tim' && <AnggotaTimPage />}
            {currentPage === 'aktivitas' && (
              <AktivitasLaporanPage
                initialTab={aktivitasTabRequest.tab}
                tabRequestKey={aktivitasTabRequest.key}
              />
            )}
            {currentPage === 'panduan' && <PanduanPage onNavigate={navigate} />}
          </Suspense>
        )}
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

      <ConfirmDialog
        open={Boolean(pendingSubtaskCompletion)}
        onClose={cancelPendingSubtaskCompletion}
        onConfirm={confirmPendingSubtaskCompletion}
        title="Sub-tugas belum selesai"
        message={
          pendingSubtaskCompletion?.mode === 'batch'
            ? `Terdapat ${pendingSubtaskCompletion.taskCount} tugas terpilih yang masih memiliki ${pendingSubtaskCompletion.remainingCount} dari ${pendingSubtaskCompletion.totalCount} sub-tugas belum selesai. Apakah Anda tetap ingin menyelesaikan tugas-tugas ini?`
            : pendingSubtaskCompletion
              ? `Masih ada ${pendingSubtaskCompletion.remainingCount} dari ${pendingSubtaskCompletion.totalCount} sub-tugas yang belum selesai. Apakah Anda tetap ingin menyelesaikan tugas ini?`
              : ''
        }
        cancelLabel="Kembali Mengerjakan"
        confirmLabel="Tetap Selesaikan"
        confirmVariant="primary"
        holdToConfirm={false}
      />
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
