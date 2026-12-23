import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { WorkspaceProvider, useWorkspace } from './store/WorkspaceContext.jsx';
import { AppShell, NAV_ITEMS } from './components/layout/AppShell.jsx';
import { Button } from './components/ui/Primitives.jsx';
import { ConfirmDialog, Modal } from './components/ui/Modal.jsx';
import { RingkasanPage } from './pages/RingkasanPage.jsx';
import { runPageTransition } from './utils/viewTransitions.js';

const TaskDetailDrawer = lazy(() =>
  import('./components/tasks/TaskDetailDrawer.jsx').then((m) => ({
    default: m.TaskDetailDrawer,
  }))
);

const PAGE_LOADERS = {
  proyek: () =>
    import('./pages/ProyekListPage.jsx').then((m) => ({ default: m.ProyekListPage })),
  proyekDetail: () =>
    import('./pages/ProjectDetailPage.jsx').then((m) => ({ default: m.ProjectDetailPage })),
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
const ProjectDetailPage = lazy(() => preloadPage('proyekDetail'));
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
const VALID_PROJECT_TABS = new Set(['ringkasan', 'tugas', 'proses', 'aktivitas']);
const NAV_INDEX_MAP = new Map(NAV_ITEMS.map((item, idx) => [item.id, idx]));

export function parseRouteFromHash(rawHash = '') {
  const cleaned = String(rawHash || '').replace(/^#\/?/, '').trim();
  const [pathPart, queryPart = ''] = cleaned.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const page = segments[0] || '';

  if (page === 'proyek' && segments[1]) {
    let projectId = segments[1];
    try {
      projectId = decodeURIComponent(segments[1]);
    } catch {
      projectId = segments[1];
    }
    const params = new URLSearchParams(queryPart);
    const rawTab = (params.get('tab') || '').trim();
    const projectTab = VALID_PROJECT_TABS.has(rawTab) ? rawTab : 'ringkasan';
    return { page: 'proyek', projectDetailId: projectId, projectTab };
  }

  if (page === 'tugas') {
    const params = new URLSearchParams(queryPart);
    const rawView = (params.get('view') || '').trim().toLowerCase();
    if (rawView === 'process' || rawView === 'proses') {
      const legacyProjectId = (params.get('projectId') || params.get('project') || '').trim();
      if (legacyProjectId) {
        return {
          page: 'proyek',
          projectDetailId: legacyProjectId,
          projectTab: 'proses',
          legacyProcessRedirect: true,
        };
      }
      return {
        page: 'proyek',
        projectDetailId: null,
        projectTab: 'ringkasan',
        legacyProcessRedirect: true,
      };
    }
  }

  return {
    page: VALID_PAGES.has(page) ? page : 'ringkasan',
    projectDetailId: null,
    projectTab: 'ringkasan',
  };
}

function buildProjectDetailHash(projectId, tab = 'ringkasan') {
  const encodedId = encodeURIComponent(projectId);
  const safeTab = VALID_PROJECT_TABS.has(tab) ? tab : 'ringkasan';
  return safeTab === 'ringkasan'
    ? `#/proyek/${encodedId}`
    : `#/proyek/${encodedId}?tab=${safeTab}`;
}

function readRouteFromHash() {
  return parseRouteFromHash(window.location.hash);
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
    activeUser,
    getMemberName,
    acceptInvitation,
    selectedTaskId,
    closeTaskDetail,
    pendingSubtaskCompletion,
    confirmPendingSubtaskCompletion,
    cancelPendingSubtaskCompletion,
    pendingUserSwitch,
    confirmPendingUserSwitch,
    cancelPendingUserSwitch,
    notify,
  } = useWorkspace();

  const initialRoute = useRef(null);
  if (initialRoute.current === null) {
    initialRoute.current = readRouteFromHash();
  }

  const [currentPage, setCurrentPage] = useState(() => initialRoute.current.page);
  const [projectDetailId, setProjectDetailId] = useState(
    () => initialRoute.current.projectDetailId
  );
  const [projectDetailTab, setProjectDetailTab] = useState(
    () => initialRoute.current.projectTab
  );
  const [projectListFilter, setProjectListFilter] = useState({
    search: '',
    sortBy: 'deadline-asc',
  });
  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [aktivitasTabRequest, setAktivitasTabRequest] = useState({ tab: 'laporan', key: 0 });
  const [tugasScopeRequest, setTugasScopeRequest] = useState({
    scope: null,
    filterDue: null,
    filterStatus: null,
    key: 0,
  });
  const [proyekCreateRequestKey, setProyekCreateRequestKey] = useState(0);
  const [urlInviteToken, setUrlInviteToken] = useState(readInviteTokenFromSearch);
  const invalidInviteNotifiedRef = useRef('');
  const invalidProjectNotifiedRef = useRef('');
  const intentionalDeleteProjectIdRef = useRef('');
  const currentPageRef = useRef(currentPage);
  const projectDetailIdRef = useRef(projectDetailId);
  const pendingProgrammaticHashRef = useRef('');

  useEffect(() => {
    setTugasScopeRequest({ scope: null, filterDue: null, filterStatus: null, key: 0 });
  }, [activeUser?.id]);

  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    projectDetailIdRef.current = projectDetailId;
  }, [projectDetailId]);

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

      const nextRoute = readRouteFromHash();
      if (nextRoute.legacyProcessRedirect) {
        if (!nextRoute.projectDetailId) {
          notify('Peta Proses tersedia di dalam halaman Detail Proyek. Pilih proyek terlebih dahulu.', 'info');
        }
        const targetHash = nextRoute.projectDetailId
          ? buildProjectDetailHash(nextRoute.projectDetailId, 'proses')
          : '#/proyek';
        try {
          const url = new URL(window.location.href);
          window.history.replaceState({}, '', `${url.pathname}${url.search}${targetHash}`);
        } catch {
          pendingProgrammaticHashRef.current = targetHash;
          window.location.hash = targetHash;
        }
      }

      const samePageAndDetail =
        nextRoute.page === currentPageRef.current &&
        nextRoute.projectDetailId === projectDetailIdRef.current;

      if (samePageAndDetail) {
        if (nextRoute.projectDetailId) {
          setProjectDetailTab(nextRoute.projectTab);
        }
        closeTaskDetail();
        return;
      }

      const oldIdx = NAV_INDEX_MAP.get(currentPageRef.current) ?? 0;
      const newIdx = NAV_INDEX_MAP.get(nextRoute.page) ?? 0;
      const type =
        nextRoute.projectDetailId && !projectDetailIdRef.current
          ? 'drill-in'
          : newIdx >= oldIdx
            ? 'nav-down'
            : 'nav-up';

      runPageTransition({
        preload: () =>
          preloadPage(nextRoute.projectDetailId ? 'proyekDetail' : nextRoute.page),
        type,
        update: () => {
          closeTaskDetail();
          currentPageRef.current = nextRoute.page;
          projectDetailIdRef.current = nextRoute.projectDetailId;
          setCurrentPage(nextRoute.page);
          setProjectDetailId(nextRoute.projectDetailId);
          setProjectDetailTab(nextRoute.projectTab);
        },
      });
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [closeTaskDetail, notify]);

  useEffect(() => {
    if (!initialRoute.current?.legacyProcessRedirect) return;
    if (!initialRoute.current.projectDetailId) {
      notify('Peta Proses tersedia di dalam halaman Detail Proyek. Pilih proyek terlebih dahulu.', 'info');
    }
    const targetHash = initialRoute.current.projectDetailId
      ? buildProjectDetailHash(initialRoute.current.projectDetailId, 'proses')
      : '#/proyek';
    try {
      const url = new URL(window.location.href);
      window.history.replaceState({}, '', `${url.pathname}${url.search}${targetHash}`);
    } catch {
      pendingProgrammaticHashRef.current = targetHash;
      window.location.hash = targetHash;
    }
  }, [notify]);

  useEffect(() => {
    if (selectedProjectId === 'all') return;
    const stillExists = projects.some((p) => p.id === selectedProjectId);
    if (!stillExists) {
      setSelectedProjectId('all');
    }
  }, [projects, selectedProjectId]);

  // Fallback ramah jika URL detail proyek tidak valid atau proyek baru dihapus
  useEffect(() => {
    if (!projectDetailId) return;
    const exists = projects.some((p) => p.id === projectDetailId);
    if (exists) {
      invalidProjectNotifiedRef.current = '';
      return;
    }

    const wasDeletedIntentionally = intentionalDeleteProjectIdRef.current === projectDetailId;
    intentionalDeleteProjectIdRef.current = '';
    if (!wasDeletedIntentionally && invalidProjectNotifiedRef.current !== projectDetailId) {
      invalidProjectNotifiedRef.current = projectDetailId;
      notify('Proyek tidak ditemukan atau sudah dihapus. Dialihkan ke Daftar Proyek.', 'info');
    }
    projectDetailIdRef.current = null;
    setProjectDetailId(null);
    setProjectDetailTab('ringkasan');
    try {
      const url = new URL(window.location.href);
      window.history.replaceState({}, '', `${url.pathname}${url.search}#/proyek`);
    } catch {
      pendingProgrammaticHashRef.current = '#/proyek';
      window.location.hash = '#/proyek';
    }
  }, [projects, projectDetailId, notify]);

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

      const nextDetailId =
        pageId === 'proyek' && options?.projectDetailId ? options.projectDetailId : null;
      const nextDetailTab =
        nextDetailId && VALID_PROJECT_TABS.has(options?.projectTab)
          ? options.projectTab
          : 'ringkasan';

      const targetHash = nextDetailId
        ? buildProjectDetailHash(nextDetailId, nextDetailTab)
        : `#/${pageId}`;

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
        if (pageId === 'tugas') {
          if (options?.scope || options?.filterDue || options?.filterStatus) {
            setTugasScopeRequest((prev) => ({
              scope: options.scope || null,
              filterDue: options.filterDue || null,
              filterStatus: options.filterStatus || null,
              key: prev.key + 1,
            }));
          } else {
            setTugasScopeRequest({ scope: null, filterDue: null, filterStatus: null, key: 0 });
          }
        }
        if (pageId === 'proyek' && options?.openCreateProject) {
          setProyekCreateRequestKey((prev) => prev + 1);
        }
        if (options?.projectId !== undefined) {
          setSelectedProjectId(options.projectId);
        }
        closeTaskDetail();
        currentPageRef.current = pageId;
        projectDetailIdRef.current = nextDetailId;
        setCurrentPage(pageId);
        setProjectDetailId(nextDetailId);
        setProjectDetailTab(nextDetailTab);
      };

      const isSameDestination =
        pageId === currentPageRef.current &&
        nextDetailId === projectDetailIdRef.current &&
        options?.transitionType !== 'drill-in';

      if (isSameDestination) {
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
        preload: () => preloadPage(nextDetailId ? 'proyekDetail' : pageId),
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

  const openProjectDetail = useCallback(
    (projectId, tab = 'ringkasan') => {
      if (!projectId) return;
      navigate('proyek', {
        transitionType: 'drill-in',
        projectDetailId: projectId,
        projectTab: tab,
      });
    },
    [navigate]
  );

  const handleProjectTabChange = useCallback(
    (nextTab) => {
      if (!projectDetailId || !VALID_PROJECT_TABS.has(nextTab)) return;
      setProjectDetailTab(nextTab);
      const nextHash = buildProjectDetailHash(projectDetailId, nextTab);
      try {
        const url = new URL(window.location.href);
        window.history.replaceState({}, '', `${url.pathname}${url.search}${nextHash}`);
      } catch {
        pendingProgrammaticHashRef.current = nextHash;
        window.location.hash = nextHash;
      }
    },
    [projectDetailId]
  );

  const handleProjectDeletedFromDetail = useCallback(() => {
    if (projectDetailId) {
      intentionalDeleteProjectIdRef.current = projectDetailId;
    }
    navigate('proyek');
  }, [projectDetailId, navigate]);

  const activeDetailProject =
    currentPage === 'proyek' && projectDetailId
      ? projects.find((p) => p.id === projectDetailId) || null
      : null;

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
        selectedProjectId={activeDetailProject ? activeDetailProject.id : selectedProjectId}
        breadcrumbExtra={activeDetailProject?.name || null}
        onBreadcrumbParentClick={activeDetailProject ? () => navigate('proyek') : null}
        onNavigate={navigate}
        onPreloadPage={preloadPage}
        onSelectProject={openProjectDetail}
      >
        {currentPage === 'ringkasan' && <RingkasanPage onNavigate={navigate} />}
        {currentPage !== 'ringkasan' && (
          <Suspense fallback={<PageLoadingFallback />}>
            {currentPage === 'proyek' && !activeDetailProject && (
              <ProyekListPage
                onOpenProjectTasks={openProjectDetail}
                filterState={projectListFilter}
                onFilterStateChange={setProjectListFilter}
                openCreateRequestKey={proyekCreateRequestKey}
              />
            )}
            {currentPage === 'proyek' && activeDetailProject && (
              <ProjectDetailPage
                projectId={activeDetailProject.id}
                activeTab={projectDetailTab}
                onTabChange={handleProjectTabChange}
                onBackToProjects={() => navigate('proyek')}
                onProjectDeleted={handleProjectDeletedFromDetail}
                onNavigate={navigate}
              />
            )}
            {currentPage === 'tugas' && (
              <TugasPage
                selectedProjectId={selectedProjectId}
                onSelectProjectId={setSelectedProjectId}
                onNavigate={navigate}
                scopeRequest={tugasScopeRequest}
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
        subtitle="Simulasi penerimaan undangan lokal di browser ini (tidak tersinkronisasi antarperangkat)."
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

      {selectedTaskId ? (
        <Suspense fallback={null}>
          <TaskDetailDrawer />
        </Suspense>
      ) : null}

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

      <ConfirmDialog
        open={Boolean(pendingUserSwitch)}
        onClose={cancelPendingUserSwitch}
        onConfirm={confirmPendingUserSwitch}
        title="Buang perubahan yang belum disimpan?"
        message={
          pendingUserSwitch
            ? `Anda masih memiliki isian formulir yang belum disimpan. Jika berganti ke ${pendingUserSwitch.memberName} (${pendingUserSwitch.memberRole === 'lead' ? 'Lead' : 'Anggota'}), perubahan sementara tersebut akan dibuang.`
            : ''
        }
        cancelLabel="Tetap Mengedit"
        confirmLabel="Buang Perubahan"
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
