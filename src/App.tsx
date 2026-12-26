import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { MotionConfig } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  Contrast,
  Lock,
  LogOut,
  Menu,
  Moon,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  UserRound,
  X,
} from 'lucide-react';
import {
  type AccessDecisionNotice,
  WelcomeProfileScreen,
} from './components/WelcomeProfileScreen';
import { readLibraryFavorites, writeLibraryFavorites } from './utils/libraryFavorites';

const BibliotecaView = lazy(() =>
  import('./components/BibliotecaView').then((m) => ({ default: m.BibliotecaView }))
);
const EscolaView = lazy(() =>
  import('./components/EscolaView').then((m) => ({ default: m.EscolaView }))
);
const EstudanteView = lazy(() =>
  import('./components/EstudanteView').then((m) => ({ default: m.EstudanteView }))
);
const ProfessorView = lazy(() =>
  import('./components/ProfessorView').then((m) => ({ default: m.ProfessorView }))
);
const ProjectionModal = lazy(() =>
  import('./components/ProjectionModal').then((m) => ({ default: m.ProjectionModal }))
);
const SourcesCatalogSection = lazy(() =>
  import('./components/SourcesCatalogSection').then((m) => ({
    default: m.SourcesCatalogSection,
  }))
);
const VisitorPreviewView = lazy(() =>
  import('./components/VisitorPreviewView').then((m) => ({ default: m.VisitorPreviewView }))
);
import {
  BIBLIOTECA_INICIAL,
  QUIZZES,
  SIGN_PRACTICE_ITEMS,
  createInitialState,
} from './data/initialData';
import { auth, googleProvider } from './lib/firebase';
import {
  DEFAULT_ACTIVITY_CONFIG,
  addCustomVideoToFirestore,
  addSchoolClassToFirestore,
  createEmptyStudentProgress,
  createRoleAssignment,
  deleteCustomVideoFromFirestore,
  deleteLessonPlanFromFirestore,
  deleteRoleAssignment,
  deleteSchoolClassFromFirestore,
  deleteUserAccountByGestor,
  fetchActivityAccessConfig,
  fetchCustomVideosMap,
  fetchLessonPlansForRole,
  fetchOwnStudentProgress,
  fetchSchoolClasses,
  fetchSchoolInfo,
  listRoleAssignments,
  listStudentProgressForTeacher,
  listUserAccounts,
  saveActivityAccessConfig,
  saveLessonPlanToFirestore,
  saveOwnStudentProgress,
  saveSchoolInfo,
  seedExamplePlansAndConfig,
  subscribeToOwnUserAccount,
  syncSignedInUserProfile,
  toggleLessonPlanAuthorization,
  toggleRoleAssignmentActive,
  updateSchoolClassInFirestore,
  updateUserRoleByGestor,
} from './lib/firestoreService';
import type {
  AccountRole,
  AccountStatus,
  ActivityAccessConfig,
  LessonPlan,
  LibraryItem,
  ProjectionPayload,
  RoleAssignment,
  SchoolClass,
  SchoolInfo,
  SchoolState,
  StudentProgressRecord,
  TeacherProfile,
  UserAccount,
  UserRole,
  UserStage,
  ViewId,
  YouTubeVideoRef,
} from './types/entresinais';

const PREFS_KEY = 'entresinais_prefs_v1';

interface DisplayPrefs {
  fontScale: number;
  highContrast: boolean;
  reduceMotionOverride: boolean | null;
  darkMode: boolean;
}

function getSystemPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function loadDisplayPrefs(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DisplayPrefs> & { reduceMotion?: boolean };
      let reduceMotionOverride: boolean | null = null;
      if (typeof parsed.reduceMotionOverride === 'boolean') {
        reduceMotionOverride = parsed.reduceMotionOverride;
      } else if (parsed.reduceMotionOverride === null) {
        reduceMotionOverride = null;
      } else if (parsed.reduceMotion === true) {
        reduceMotionOverride = true;
      }
      return {
        fontScale: typeof parsed.fontScale === 'number' ? parsed.fontScale : 1,
        highContrast: Boolean(parsed.highContrast),
        reduceMotionOverride,
        darkMode: Boolean(parsed.darkMode),
      };
    }
  } catch {
    // Ignora falha de leitura local
  }
  return { fontScale: 1, highContrast: false, reduceMotionOverride: null, darkMode: false };
}

const VIEW_IDS: readonly ViewId[] = [
  'inicio',
  'previa',
  'biblioteca',
  'professor',
  'estudante',
  'escola',
  'sobre',
];

const VISITOR_PUBLIC_VIEWS: readonly ViewId[] = ['inicio', 'previa', 'sobre'];

function parseViewFromHash(hash: string): ViewId | null {
  const cleaned = hash.replace(/^#/, '').trim().toLowerCase();
  if (!cleaned) return null;
  return VIEW_IDS.find((id) => id === cleaned) ?? null;
}

function syncLocationHash(view: ViewId | null, mode: 'push' | 'replace' = 'push'): void {
  if (typeof window === 'undefined') return;
  const targetHash = view ? `#${view}` : '';
  if (window.location.hash === targetHash) return;
  const nextUrl = `${window.location.pathname}${window.location.search}${targetHash}`;
  if (mode === 'replace') {
    window.history.replaceState(null, '', nextUrl);
  } else {
    window.history.pushState(null, '', nextUrl);
  }
}

const LAST_STATUS_KEY_PREFIX = 'entresinais_last_status_';

function readLastSeenStatus(uid: string): AccountStatus | null {
  try {
    const val = localStorage.getItem(`${LAST_STATUS_KEY_PREFIX}${uid}`);
    if (val === 'autorizado' || val === 'pendente' || val === 'recusado' || val === 'suspenso') {
      return val;
    }
  } catch {
    // Ignora falha de leitura local
  }
  return null;
}

function writeLastSeenStatus(uid: string, status: AccountStatus): void {
  try {
    localStorage.setItem(`${LAST_STATUS_KEY_PREFIX}${uid}`, status);
  } catch {
    // Ignora falha de escrita local
  }
}

function formatActionError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed && typeof parsed.error === 'string') {
      extracted = parsed.error;
    }
  } catch {
    // Mantém texto original quando não for JSON estruturado
  }

  if (/Missing or insufficient permissions/i.test(extracted)) {
    return 'Permissão insuficiente no Firebase para concluir esta ação.';
  }
  if (/offline|network/i.test(extracted)) {
    return 'Sem conexão estável com o servidor. Verifique sua internet e tente novamente.';
  }
  return 'Não foi possível salvar a alteração no servidor. Tente novamente.';
}

const ROLE_LABELS: Record<UserRole, string> = {
  visitante: 'Visitante (Apresentação)',
  professor: 'Professor',
  estudante: 'Estudante',
  gestor: 'Gestor Escolar',
};

const ROLE_DEFAULT_VIEW: Record<UserRole, ViewId> = {
  visitante: 'inicio',
  professor: 'professor',
  estudante: 'estudante',
  gestor: 'escola',
};

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [visitorMode, setVisitorMode] = useState(false);
  const [showWelcomeScreen, setShowWelcomeScreen] = useState(true);
  const [activeView, setActiveView] = useState<ViewId>('inicio');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [planos, setPlanos] = useState<LessonPlan[]>([]);
  const [activityConfig, setActivityConfig] = useState<ActivityAccessConfig>(
    DEFAULT_ACTIVITY_CONFIG
  );
  const [customLibraryVideos, setCustomLibraryVideos] = useState<
    Record<string, YouTubeVideoRef[]>
  >({});
  const [libraryFavoriteIds, setLibraryFavoriteIds] = useState<string[]>(() =>
    readLibraryFavorites(undefined)
  );
  const [escola, setEscola] = useState<SchoolState>(() => createInitialState().escola);
  const [userAccounts, setUserAccounts] = useState<UserAccount[]>([]);
  const [roleAssignments, setRoleAssignments] = useState<RoleAssignment[]>([]);
  const [studentProgress, setStudentProgress] = useState<StudentProgressRecord | null>(null);
  const [studentProgressList, setStudentProgressList] = useState<StudentProgressRecord[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [profConta, setProfConta] = useState<TeacherProfile>(() => createInitialState().profConta);

  const [initialPrefs] = useState<DisplayPrefs>(() => loadDisplayPrefs());
  const [fontScale, setFontScale] = useState(initialPrefs.fontScale);
  const [highContrast, setHighContrast] = useState(initialPrefs.highContrast);
  const [reduceMotionOverride, setReduceMotionOverride] = useState<boolean | null>(
    initialPrefs.reduceMotionOverride
  );
  const [systemReduceMotion, setSystemReduceMotion] = useState<boolean>(() =>
    getSystemPrefersReducedMotion()
  );
  const reduceMotion = reduceMotionOverride ?? systemReduceMotion;
  const motionReducedSetting: 'user' | 'always' | 'never' =
    reduceMotionOverride === null ? 'user' : reduceMotionOverride ? 'always' : 'never';
  const [darkMode, setDarkMode] = useState(initialPrefs.darkMode);
  const [a11yMenuOpen, setA11yMenuOpen] = useState(false);

  const [draftFromLibrary, setDraftFromLibrary] = useState<LibraryItem | null>(null);
  const [projectionPayload, setProjectionPayload] = useState<ProjectionPayload | null>(null);
  const [toastMessage, setToastMessage] = useState('');
  const [syncError, setSyncError] = useState('');
  const [accessDecisionNotice, setAccessDecisionNotice] = useState<AccessDecisionNotice | null>(
    null
  );

  const a11yMenuRef = useRef<HTMLDivElement | null>(null);
  const previousStatusRef = useRef<AccountStatus | null>(null);

  useEffect(() => {
    if (!a11yMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (a11yMenuRef.current && !a11yMenuRef.current.contains(e.target as Node)) {
        setA11yMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setA11yMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [a11yMenuOpen]);

  const activeA11yCount =
    (Math.abs(fontScale - 1) >= 0.02 ? 1 : 0) +
    (highContrast ? 1 : 0) +
    (reduceMotionOverride !== null ? 1 : 0);
  const visitorModeRef = useRef(visitorMode);
  visitorModeRef.current = visitorMode;
  const initialHashAppliedRef = useRef(false);
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const manualLoginActiveRef = useRef(false);
  const accountUnsubRef = useRef<(() => void) | null>(null);
  const workspaceRequestIdRef = useRef(0);
  const loadedWorkspaceKeyRef = useRef<string | null>(null);
  const studentProgressRef = useRef<StudentProgressRecord | null>(null);
  studentProgressRef.current = studentProgress;
  const studentProgressExistsRef = useRef(false);
  const progressWriteChainRef = useRef<Promise<void>>(Promise.resolve());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const notifyStatusTransition = useCallback(
    (prevStatus: AccountStatus | null, nextAcc: UserAccount) => {
      if (!prevStatus || prevStatus === nextAcc.status) return;

      if (nextAcc.status === 'autorizado' && nextAcc.role !== 'pendente') {
        const turmaSuffix = nextAcc.turmaNome ? ` Turma: ${nextAcc.turmaNome}.` : '';
        setAccessDecisionNotice({
          type: 'accepted',
          title: 'Pedido de acesso aceito!',
          detail: `O Gestor Escolar aprovou sua solicitação e designou seu perfil como ${ROLE_LABELS[nextAcc.role]}.${turmaSuffix}`,
        });
        showToast(`Pedido aceito! Acesso liberado como ${ROLE_LABELS[nextAcc.role]}.`);
      } else if (nextAcc.status === 'recusado') {
        setAccessDecisionNotice({
          type: 'rejected',
          title: 'Pedido de acesso recusado',
          detail:
            'O Gestor Escolar recusou sua solicitação de acesso. Procure a coordenação da escola caso haja equívoco.',
        });
        showToast('Seu pedido de acesso foi recusado pelo Gestor Escolar.');
      } else if (nextAcc.status === 'suspenso') {
        setAccessDecisionNotice({
          type: 'suspended',
          title: 'Acesso suspenso pela coordenação',
          detail: 'Sua conta foi bloqueada temporariamente pelo Gestor Escolar.',
        });
        showToast('Seu acesso foi suspenso pelo Gestor Escolar.');
      }
    },
    [showToast]
  );

  const loadAuthorizedWorkspace = useCallback(async (acc: UserAccount, forceReload = false) => {
    if (acc.status !== 'autorizado' || acc.role === 'pendente') {
      loadedWorkspaceKeyRef.current = null;
      studentProgressExistsRef.current = false;
      setPlanos([]);
      setUserAccounts([]);
      setRoleAssignments([]);
      setStudentProgress(null);
      setStudentProgressList([]);
      return;
    }

    const nextKey = `${acc.uid}:${acc.role}:${acc.status}`;
    if (!forceReload && loadedWorkspaceKeyRef.current === nextKey) {
      return;
    }

    const reqId = ++workspaceRequestIdRef.current;
    setSyncError('');
    try {
      const [loadedPlans, loadedConfig, loadedVideos] = await Promise.all([
        fetchLessonPlansForRole(acc.role),
        fetchActivityAccessConfig(),
        fetchCustomVideosMap(),
      ]);
      if (reqId !== workspaceRequestIdRef.current) return;

      setPlanos(loadedPlans);
      setActivityConfig(loadedConfig);
      setCustomLibraryVideos(loadedVideos);

      if (acc.role === 'estudante') {
        const [ownProg, schoolInfo] = await Promise.all([
          fetchOwnStudentProgress(acc),
          fetchSchoolInfo().catch(() => null),
        ]);
        if (reqId !== workspaceRequestIdRef.current) return;
        studentProgressExistsRef.current = ownProg.exists;
        studentProgressRef.current = ownProg.record;
        setStudentProgress(ownProg.record);
        setQuizIndex(ownProg.record.lastQuizIndex);
        if (schoolInfo) {
          setEscola((prev) => ({ ...prev, info: schoolInfo }));
        }
      } else {
        studentProgressExistsRef.current = false;
        studentProgressRef.current = null;
        setStudentProgress(null);
      }

      if (acc.role === 'professor' || acc.role === 'gestor') {
        const [schoolInfo, schoolClasses, allProgress] = await Promise.all([
          fetchSchoolInfo(),
          fetchSchoolClasses(),
          listStudentProgressForTeacher(),
        ]);
        if (reqId !== workspaceRequestIdRef.current) return;
        setEscola({ info: schoolInfo, turmas: schoolClasses });
        setStudentProgressList(allProgress);
        setProfConta((prev) => ({
          ...prev,
          nome: acc.displayName || prev.nome,
          escola: schoolInfo.nome || prev.escola,
        }));
      } else {
        setStudentProgressList([]);
        setProfConta((prev) => ({
          ...prev,
          nome: acc.displayName || prev.nome,
        }));
      }

      if (acc.role === 'gestor') {
        const [usersList, assignmentsList] = await Promise.all([
          listUserAccounts(),
          listRoleAssignments(),
        ]);
        if (reqId !== workspaceRequestIdRef.current) return;
        setUserAccounts(usersList);
        setRoleAssignments(assignmentsList);
      }

      loadedWorkspaceKeyRef.current = nextKey;
    } catch (err) {
      if (reqId !== workspaceRequestIdRef.current) return;
      const msg = formatActionError(err);
      setSyncError(msg);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        previousStatusRef.current = null;
        loadedWorkspaceKeyRef.current = null;
        studentProgressExistsRef.current = false;
        studentProgressRef.current = null;
        setAccount(null);
        setPlanos([]);
        setUserAccounts([]);
        setRoleAssignments([]);
        setStudentProgress(null);
        setStudentProgressList([]);
        setAuthReady(true);
        return;
      }

      // Se handleGoogleLogin já estiver processando este popup, evita chamada duplicada ao Firestore
      if (manualLoginActiveRef.current) {
        setAuthReady(true);
        return;
      }

      try {
        const synced = await syncSignedInUserProfile(fbUser);
        const lastSeen = readLastSeenStatus(synced.uid);
        previousStatusRef.current = synced.status;
        writeLastSeenStatus(synced.uid, synced.status);
        setAccount(synced);

        if (lastSeen && lastSeen !== synced.status) {
          notifyStatusTransition(lastSeen, synced);
        }

        if (synced.status === 'autorizado' && synced.role !== 'pendente') {
          await loadAuthorizedWorkspace(synced);
        }
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? formatActionError(err)
            : 'Não foi possível verificar sua conta no momento.'
        );
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [loadAuthorizedWorkspace, notifyStatusTransition]);

  const liveAccountUid = account?.uid;

  useEffect(() => {
    if (!authReady || !liveAccountUid) return;

    const unsubscribe = subscribeToOwnUserAccount(liveAccountUid, (nextAcc) => {
      if (!nextAcc) {
        if (previousStatusRef.current !== null) {
          previousStatusRef.current = null;
          loadedWorkspaceKeyRef.current = null;
          studentProgressExistsRef.current = false;
          studentProgressRef.current = null;
          setAccount(null);
          setPlanos([]);
          setUserAccounts([]);
          setRoleAssignments([]);
          setStudentProgress(null);
          setStudentProgressList([]);
          setAccessDecisionNotice({
            type: 'deleted',
            title: 'Solicitação removida do histórico',
            detail:
              'Seu registro de pedido de acesso foi removido pelo Gestor Escolar. Faça login novamente caso precise enviar uma nova solicitação.',
          });
          showToast('Seu registro de pedido foi removido pelo Gestor Escolar.');
        }
        return;
      }

      const prevStatus = previousStatusRef.current;
      previousStatusRef.current = nextAcc.status;
      writeLastSeenStatus(nextAcc.uid, nextAcc.status);
      setAccount(nextAcc);

      if (prevStatus !== null && prevStatus !== nextAcc.status) {
        notifyStatusTransition(prevStatus, nextAcc);

        if (nextAcc.status === 'autorizado' && nextAcc.role !== 'pendente') {
          void loadAuthorizedWorkspace(nextAcc, true);
          if (!visitorModeRef.current) {
            const nextView = ROLE_DEFAULT_VIEW[nextAcc.role];
            setShowWelcomeScreen(false);
            setActiveView(nextView);
            syncLocationHash(nextView, 'replace');
          }
        } else if (nextAcc.status === 'recusado' || nextAcc.status === 'suspenso') {
          loadedWorkspaceKeyRef.current = null;
          studentProgressExistsRef.current = false;
          studentProgressRef.current = null;
          setPlanos([]);
          setUserAccounts([]);
          setRoleAssignments([]);
          setStudentProgress(null);
          setStudentProgressList([]);
        }
      }
    });

    accountUnsubRef.current = unsubscribe;
    return () => {
      if (accountUnsubRef.current === unsubscribe) {
        accountUnsubRef.current = null;
      }
      unsubscribe();
    };
  }, [authReady, liveAccountUid, loadAuthorizedWorkspace, notifyStatusTransition, showToast]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (e: MediaQueryListEvent) => setSystemReduceMotion(e.matches);
    setSystemReduceMotion(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ fontScale, highContrast, reduceMotion, reduceMotionOverride, darkMode })
      );
    } catch {
      // Ignora erro de modo privado restrito
    }
  }, [fontScale, highContrast, reduceMotion, reduceMotionOverride, darkMode]);

  useEffect(() => {
    document.documentElement.style.setProperty('--font-scale', fontScale.toFixed(2));
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.body.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    document.body.classList.toggle('reduce-motion', reduceMotion);
    document.body.classList.toggle('allow-motion', reduceMotionOverride === false);
  }, [reduceMotion, reduceMotionOverride]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(''), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    setLibraryFavoriteIds(readLibraryFavorites(account?.uid));
  }, [account?.uid]);

  const handleToggleLibraryFavorite = useCallback(
    (itemId: string) => {
      setLibraryFavoriteIds((prev) => {
        const exists = prev.includes(itemId);
        const next = exists ? prev.filter((id) => id !== itemId) : [...prev, itemId];
        writeLibraryFavorites(account?.uid, next);
        showToast(exists ? 'Removido dos favoritos da Biblioteca.' : 'Salvo nos favoritos da Biblioteca!');
        return next;
      });
    },
    [account?.uid, showToast]
  );

  const effectiveRole: UserRole = useMemo(() => {
    if (visitorMode || !account || account.status !== 'autorizado' || account.role === 'pendente') {
      return 'visitante';
    }
    return account.role;
  }, [visitorMode, account]);

  const allowedViews = useMemo<ViewId[]>(() => {
    if (effectiveRole === 'gestor') {
      return ['inicio', 'biblioteca', 'professor', 'estudante', 'escola', 'sobre'];
    }
    if (effectiveRole === 'professor') {
      return ['inicio', 'biblioteca', 'professor', 'estudante', 'sobre'];
    }
    if (effectiveRole === 'estudante') {
      return activityConfig.bibliotecaLiberadaParaAlunos
        ? ['inicio', 'biblioteca', 'estudante', 'sobre']
        : ['inicio', 'estudante', 'sobre'];
    }
    return ['inicio', 'previa', 'sobre'];
  }, [effectiveRole, activityConfig.bibliotecaLiberadaParaAlunos]);

  const openWelcomeScreen = useCallback(() => {
    setShowWelcomeScreen(true);
    setMobileNavOpen(false);
    syncLocationHash(null, 'push');
  }, []);

  const navigateTo = useCallback(
    (view: ViewId) => {
      const target = allowedViews.includes(view) ? view : allowedViews[0];
      setShowWelcomeScreen(false);
      setActiveView(target);
      syncLocationHash(target, 'push');
      setMobileNavOpen(false);
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    },
    [allowedViews, reduceMotion]
  );

  // Restore view from initial URL hash once authentication state is resolved
  useEffect(() => {
    if (!authReady || initialHashAppliedRef.current) return;
    initialHashAppliedRef.current = true;

    const rawHash = window.location.hash;
    if (!rawHash || rawHash === '#') return;

    const hashView = parseViewFromHash(rawHash);
    if (!hashView) return;

    const isAuthorized = Boolean(account && account.status === 'autorizado' && account.role !== 'pendente');
    if (isAuthorized) {
      if (allowedViews.includes(hashView)) {
        setShowWelcomeScreen(false);
        setActiveView(hashView);
      } else {
        const fallback = allowedViews[0];
        setShowWelcomeScreen(false);
        setActiveView(fallback);
        syncLocationHash(fallback, 'replace');
      }
      return;
    }

    if (VISITOR_PUBLIC_VIEWS.includes(hashView)) {
      setVisitorMode(true);
      setShowWelcomeScreen(false);
      setActiveView(hashView);
    } else {
      syncLocationHash(null, 'replace');
    }
  }, [authReady, account, allowedViews]);

  // Synchronize section state with browser Back/Forward navigation and manual hash edits
  useEffect(() => {
    if (!authReady) return;

    const syncFromLocationHash = () => {
      const rawHash = window.location.hash;
      if (!rawHash || rawHash === '#') {
        setShowWelcomeScreen(true);
        setMobileNavOpen(false);
        return;
      }

      const hashView = parseViewFromHash(rawHash);
      // Ignore anchor links such as #conteudo-principal
      if (!hashView) return;

      if (allowedViews.includes(hashView)) {
        setShowWelcomeScreen(false);
        setActiveView(hashView);
        setMobileNavOpen(false);
        window.scrollTo({ top: 0, behavior: reduceMotionRef.current ? 'auto' : 'smooth' });
        return;
      }

      const isAuthorized = Boolean(account && account.status === 'autorizado' && account.role !== 'pendente');
      if (!isAuthorized && VISITOR_PUBLIC_VIEWS.includes(hashView)) {
        setVisitorMode(true);
        setShowWelcomeScreen(false);
        setActiveView(hashView);
        setMobileNavOpen(false);
        window.scrollTo({ top: 0, behavior: reduceMotionRef.current ? 'auto' : 'smooth' });
        return;
      }

      const fallback = allowedViews[0];
      setActiveView(fallback);
      syncLocationHash(fallback, 'replace');
    };

    window.addEventListener('popstate', syncFromLocationHash);
    window.addEventListener('hashchange', syncFromLocationHash);
    return () => {
      window.removeEventListener('popstate', syncFromLocationHash);
      window.removeEventListener('hashchange', syncFromLocationHash);
    };
  }, [authReady, account, allowedViews]);

  // Ensure activeView always remains within allowedViews if role/config changes
  useEffect(() => {
    if (!authReady || !initialHashAppliedRef.current || showWelcomeScreen) return;
    if (!allowedViews.includes(activeView)) {
      const fallback = allowedViews[0];
      setActiveView(fallback);
      syncLocationHash(fallback, 'replace');
    }
  }, [authReady, showWelcomeScreen, allowedViews, activeView]);

  const handleGoogleLogin = async (intendedPortal: 'gestor' | 'docente_discente') => {
    setAuthError('');
    setAuthLoading(true);
    manualLoginActiveRef.current = true;
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const synced = await syncSignedInUserProfile(result.user);
      const lastSeen = readLastSeenStatus(synced.uid);
      previousStatusRef.current = synced.status;
      writeLastSeenStatus(synced.uid, synced.status);
      setAccount(synced);
      setVisitorMode(false);

      if (lastSeen && lastSeen !== synced.status) {
        notifyStatusTransition(lastSeen, synced);
      }

      if (synced.status === 'suspenso' || synced.status === 'recusado') {
        setShowWelcomeScreen(false);
        return;
      }

      if (synced.status === 'pendente' || synced.role === 'pendente') {
        setShowWelcomeScreen(false);
        showToast('Solicitação enviada! Aguardando análise do Gestor Escolar.');
        return;
      }

      await loadAuthorizedWorkspace(synced, true);

      if (intendedPortal === 'gestor' && synced.role !== 'gestor') {
        setAuthError(
          `Esta conta (${synced.email}) está designada como ${
            synced.role === 'professor' ? 'Professor' : 'Estudante'
          }, não como Gestor Escolar. Você foi direcionado ao seu ambiente autorizado.`
        );
      }

      const nextView = ROLE_DEFAULT_VIEW[synced.role];
      setShowWelcomeScreen(false);
      setActiveView(nextView);
      syncLocationHash(nextView, 'push');
      showToast(`Acesso autorizado como ${ROLE_LABELS[synced.role]}.`);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError('Não foi possível concluir o login com o Google. Tente novamente.');
      }
    } finally {
      manualLoginActiveRef.current = false;
      setAuthLoading(false);
    }
  };

  const handleEnterAuthorizedApp = async () => {
    if (!account) return;
    setVisitorMode(false);
    setShowWelcomeScreen(false);
    if (account.status === 'autorizado' && account.role !== 'pendente') {
      await loadAuthorizedWorkspace(account);
      const nextView = ROLE_DEFAULT_VIEW[account.role];
      setActiveView(nextView);
      syncLocationHash(nextView, 'push');
    }
  };

  const handleContinueAsVisitor = () => {
    setVisitorMode(true);
    setShowWelcomeScreen(false);
    setActiveView('inicio');
    syncLocationHash('inicio', 'push');
  };

  const handleSignOut = async () => {
    previousStatusRef.current = null;
    loadedWorkspaceKeyRef.current = null;
    studentProgressExistsRef.current = false;
    studentProgressRef.current = null;
    if (accountUnsubRef.current) {
      accountUnsubRef.current();
      accountUnsubRef.current = null;
    }
    try {
      await signOut(auth);
      setAccount(null);
      setVisitorMode(false);
      setPlanos([]);
      setUserAccounts([]);
      setRoleAssignments([]);
      setStudentProgress(null);
      setStudentProgressList([]);
      setAuthError('');
      setSyncError('');
      setAccessDecisionNotice(null);
      setShowWelcomeScreen(true);
      setActiveView('inicio');
      syncLocationHash(null, 'replace');
      showToast('Sessão encerrada com segurança.');
    } catch (err) {
      showToast(formatActionError(err));
    }
  };

  const handleRefreshAuthorization = async () => {
    if (!auth.currentUser) return;
    setAuthLoading(true);
    try {
      const synced = await syncSignedInUserProfile(auth.currentUser);
      const prevStatus = previousStatusRef.current;
      previousStatusRef.current = synced.status;
      writeLastSeenStatus(synced.uid, synced.status);
      setAccount(synced);

      if (synced.status === 'autorizado' && synced.role !== 'pendente') {
        notifyStatusTransition(prevStatus || 'pendente', synced);
        await loadAuthorizedWorkspace(synced, true);
        const nextView = ROLE_DEFAULT_VIEW[synced.role];
        setActiveView(nextView);
        syncLocationHash(nextView, 'replace');
      } else if (synced.status === 'recusado') {
        notifyStatusTransition(prevStatus || 'pendente', synced);
      } else {
        showToast('Seu pedido ainda aguarda análise pelo Gestor Escolar.');
      }
    } catch (err) {
      showToast(formatActionError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  // --- Handlers de Conteúdo e Autorização ---
  const handleAddCustomVideo = async (
    itemId: string,
    video: YouTubeVideoRef
  ): Promise<boolean> => {
    if (!account || (effectiveRole !== 'professor' && effectiveRole !== 'gestor')) return false;
    try {
      const created = await addCustomVideoToFirestore(itemId, video, account.uid);
      setCustomLibraryVideos((prev) => ({
        ...prev,
        [itemId]: [...(prev[itemId] || []), created],
      }));
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleRemoveCustomVideo = async (itemId: string, videoId: string): Promise<boolean> => {
    if (!account || (effectiveRole !== 'professor' && effectiveRole !== 'gestor')) return false;
    const target = (customLibraryVideos[itemId] || []).find((v) => v.id === videoId);
    try {
      if (target?.docId) {
        await deleteCustomVideoFromFirestore(target.docId);
      }
      setCustomLibraryVideos((prev) => ({
        ...prev,
        [itemId]: (prev[itemId] || []).filter((v) => v.id !== videoId),
      }));
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleSavePlan = async (plan: LessonPlan, isEdit: boolean): Promise<boolean> => {
    if (!account || (effectiveRole !== 'professor' && effectiveRole !== 'gestor')) return false;
    try {
      const saved = await saveLessonPlanToFirestore(plan, account.uid, isEdit);
      setPlanos((prev) =>
        isEdit ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev]
      );
      showToast(isEdit ? 'Plano atualizado e salvo no banco!' : 'Plano criado e salvo!');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleTogglePlanAuthorization = async (
    planId: string,
    liberada: boolean
  ): Promise<boolean> => {
    if (!account || (effectiveRole !== 'professor' && effectiveRole !== 'gestor')) return false;
    const authorName = profConta.nome || account.displayName;
    try {
      await toggleLessonPlanAuthorization(planId, liberada, authorName);
      setPlanos((prev) =>
        prev.map((p) =>
          p.id === planId
            ? {
                ...p,
                liberadaParaAlunos: liberada,
                autorizadoPor: liberada ? authorName : '',
                updatedAtIso: new Date().toISOString(),
              }
            : p
        )
      );
      showToast(
        liberada
          ? 'Atividade liberada para os estudantes!'
          : 'Atividade bloqueada para acesso antecipado.'
      );
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleDeletePlan = async (id: string): Promise<boolean> => {
    if (!account || (effectiveRole !== 'professor' && effectiveRole !== 'gestor')) return false;
    try {
      await deleteLessonPlanFromFirestore(id);
      setPlanos((prev) => prev.filter((p) => p.id !== id));
      showToast('Plano removido.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleUpdateActivityConfig = async (
    nextConfig: ActivityAccessConfig
  ): Promise<boolean> => {
    if (!account || (effectiveRole !== 'professor' && effectiveRole !== 'gestor')) return false;
    try {
      const saved = await saveActivityAccessConfig(nextConfig);
      setActivityConfig(saved);
      showToast('Permissões de acesso dos estudantes atualizadas!');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleSeedExamples = async (): Promise<boolean> => {
    if (!account || (effectiveRole !== 'professor' && effectiveRole !== 'gestor')) return false;
    try {
      await seedExamplePlansAndConfig(
        account.uid,
        profConta.nome || account.displayName,
        effectiveRole === 'gestor'
      );
      await loadAuthorizedWorkspace(account, true);
      showToast('Atividades de exemplo carregadas (1 liberada e 1 bloqueada).');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleCreateRoleAssignment = async (input: {
    email: string;
    nome: string;
    role: 'gestor' | 'professor' | 'estudante';
    etapa: UserStage;
    turmaNome: string;
  }): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    try {
      const created = await createRoleAssignment(input, account.uid);
      setRoleAssignments((prev) => [created, ...prev]);

      const matchingUser = userAccounts.find(
        (u) => u.email.trim().toLowerCase() === created.email && u.status !== 'autorizado'
      );
      if (matchingUser) {
        const updates = {
          role: created.role,
          status: 'autorizado' as AccountStatus,
          turmaNome: created.turmaNome,
          etapa: created.etapa,
        };
        await updateUserRoleByGestor(matchingUser.uid, updates);
        setUserAccounts((prev) =>
          prev.map((u) => (u.uid === matchingUser.uid ? { ...u, ...updates } : u))
        );
      }

      showToast(`E-mail ${created.email} pré-designado como ${ROLE_LABELS[created.role]}.`);
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleToggleRoleAssignment = async (id: string, ativo: boolean): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    try {
      await toggleRoleAssignmentActive(id, ativo);
      setRoleAssignments((prev) => prev.map((a) => (a.id === id ? { ...a, ativo } : a)));
      showToast(ativo ? 'Designação reativada.' : 'Designação desativada.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleDeleteRoleAssignment = async (id: string): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    try {
      await deleteRoleAssignment(id);
      setRoleAssignments((prev) => prev.filter((a) => a.id !== id));
      showToast('Pré-autorização removida.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleUpdateUserRole = async (
    uid: string,
    updates: {
      role: AccountRole;
      status: AccountStatus;
      turmaNome: string;
      etapa: UserStage;
    }
  ): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    try {
      await updateUserRoleByGestor(uid, updates);
      setUserAccounts((prev) => prev.map((u) => (u.uid === uid ? { ...u, ...updates } : u)));
      if (updates.status === 'recusado') {
        showToast('Pedido de acesso recusado.');
      } else if (updates.status === 'suspenso') {
        showToast('Acesso bloqueado/suspenso.');
      } else {
        showToast('Permissão do usuário atualizada com sucesso!');
      }
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleDeleteUserAccount = async (uid: string): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor' || uid === account.uid) return false;
    try {
      await deleteUserAccountByGestor(uid);
      setUserAccounts((prev) => prev.filter((u) => u.uid !== uid));
      showToast('Registro apagado do histórico de acessos.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleClearAccessHistory = async (): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    const targets = userAccounts.filter(
      (u) => u.uid !== account.uid && (u.status === 'recusado' || u.status === 'suspenso')
    );
    if (targets.length === 0) return true;
    try {
      await Promise.all(targets.map((u) => deleteUserAccountByGestor(u.uid)));
      const targetIds = new Set(targets.map((t) => t.uid));
      setUserAccounts((prev) => prev.filter((u) => !targetIds.has(u.uid)));
      showToast('Registros recusados e bloqueados removidos do histórico.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleUpdateSchoolInfo = async (info: SchoolInfo): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    try {
      await saveSchoolInfo(info, account.uid);
      setEscola((prev) => ({ ...prev, info }));
      setProfConta((prev) => ({ ...prev, escola: info.nome || prev.escola }));
      showToast('Informações da instituição salvas.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleAddClass = async (turma: SchoolClass): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    try {
      await addSchoolClassToFirestore(turma, account.uid);
      setEscola((prev) => ({ ...prev, turmas: [...prev.turmas, turma] }));
      showToast('Turma adicionada.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleUpdateClass = async (turma: SchoolClass): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    try {
      await updateSchoolClassInFirestore(turma);
      setEscola((prev) => ({
        ...prev,
        turmas: prev.turmas.map((t) => (t.id === turma.id ? turma : t)),
      }));
      showToast('Turma atualizada.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  const handleDeleteClass = async (id: string): Promise<boolean> => {
    if (!account || effectiveRole !== 'gestor') return false;
    try {
      await deleteSchoolClassFromFirestore(id);
      setEscola((prev) => ({ ...prev, turmas: prev.turmas.filter((t) => t.id !== id) }));
      showToast('Turma removida.');
      return true;
    } catch (err) {
      showToast(formatActionError(err));
      return false;
    }
  };

  // --- Handlers de Progresso Salvo do Estudante & Painel Docente ---
  const isPersistedStudent = Boolean(
    account && effectiveRole === 'estudante' && account.status === 'autorizado' && !visitorMode
  );

  const commitStudentProgress = useCallback(
    (mutator: (prev: StudentProgressRecord) => StudentProgressRecord | null) => {
      if (
        !account ||
        account.role !== 'estudante' ||
        account.status !== 'autorizado' ||
        visitorModeRef.current
      ) {
        return;
      }
      const base = studentProgressRef.current || createEmptyStudentProgress(account);
      const next = mutator(base);
      if (!next) return;

      studentProgressRef.current = next;
      setStudentProgress(next);

      const snapshotAccount = account;
      progressWriteChainRef.current = progressWriteChainRef.current
        .then(async () => {
          const existsNow = studentProgressExistsRef.current;
          const ok = await saveOwnStudentProgress(snapshotAccount, next, existsNow);
          if (ok) {
            studentProgressExistsRef.current = true;
          }
        })
        .catch((err) => {
          showToast(formatActionError(err));
        });
    },
    [account, showToast]
  );

  const appendUnique = (arr: string[], value: string, maxLen: number): string[] => {
    if (arr.includes(value)) return arr;
    const next = [...arr, value];
    return next.length > maxLen ? next.slice(next.length - maxLen) : next;
  };

  const handleRecordQuizAnswer = useCallback(
    (quizId: string, isCorrect: boolean) => {
      commitStudentProgress((prev) => ({
        ...prev,
        quizCorrectIds: isCorrect
          ? appendUnique(prev.quizCorrectIds, quizId, 40)
          : prev.quizCorrectIds.filter((id) => id !== quizId),
        quizWrongIds: !isCorrect
          ? appendUnique(prev.quizWrongIds, quizId, 40)
          : prev.quizWrongIds.filter((id) => id !== quizId),
        quizErrorIds: !isCorrect
          ? [...prev.quizErrorIds, quizId].slice(-100)
          : prev.quizErrorIds,
      }));
    },
    [commitStudentProgress]
  );

  const handleRecordQuizHint = useCallback(
    (quizId: string) => {
      commitStudentProgress((prev) => {
        if (prev.quizHintIds.includes(quizId)) return null;
        return {
          ...prev,
          quizHintIds: appendUnique(prev.quizHintIds, quizId, 60),
        };
      });
    },
    [commitStudentProgress]
  );

  const handleChangeQuizIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(50, Math.trunc(nextIndex)));
      setQuizIndex(clamped);
      commitStudentProgress((prev) => {
        if (prev.lastQuizIndex === clamped) return null;
        return { ...prev, lastQuizIndex: clamped };
      });
    },
    [commitStudentProgress]
  );

  const handleResetQuizSession = useCallback(() => {
    commitStudentProgress((prev) => ({
      ...prev,
      lastQuizIndex: 0,
      quizCorrectIds: [],
      quizWrongIds: [],
    }));
  }, [commitStudentProgress]);

  const handleRecordSignAnswer = useCallback(
    (itemId: string, isCorrect: boolean, stageIdx: number) => {
      const stageEvent = `${itemId}|etapa-${stageIdx + 1}`;
      commitStudentProgress((prev) => ({
        ...prev,
        signCorrectIds: isCorrect
          ? appendUnique(prev.signCorrectIds, itemId, 60)
          : prev.signCorrectIds.filter((id) => id !== itemId),
        signWrongIds: !isCorrect
          ? appendUnique(prev.signWrongIds, itemId, 60)
          : prev.signWrongIds.filter((id) => id !== itemId),
        signErrorEvents: !isCorrect
          ? [...prev.signErrorEvents, stageEvent].slice(-120)
          : prev.signErrorEvents,
      }));
    },
    [commitStudentProgress]
  );

  const handleRecordSignHint = useCallback(
    (itemId: string) => {
      commitStudentProgress((prev) => {
        if (prev.signHintIds.includes(itemId)) return null;
        return {
          ...prev,
          signHintIds: appendUnique(prev.signHintIds, itemId, 80),
        };
      });
    },
    [commitStudentProgress]
  );

  const handleMarkSignDoubt = useCallback(
    (itemId: string, stageIdx: number) => {
      const key = `${itemId}|etapa-${stageIdx + 1}`;
      commitStudentProgress((prev) => {
        if (prev.signDoubtMarks.includes(key)) return null;
        return {
          ...prev,
          signDoubtMarks: appendUnique(prev.signDoubtMarks, key, 80),
        };
      });
      showToast('Dúvida registrada para orientar as revisões do professor!');
    },
    [commitStudentProgress, showToast]
  );

  const handleChangeSignIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(50, Math.trunc(nextIndex)));
      commitStudentProgress((prev) => {
        if (prev.lastSignIndex === clamped) return null;
        return { ...prev, lastSignIndex: clamped };
      });
    },
    [commitStudentProgress]
  );

  const handleResetSignPractice = useCallback(() => {
    commitStudentProgress((prev) => ({
      ...prev,
      lastSignIndex: 0,
      signCorrectIds: [],
      signWrongIds: [],
    }));
  }, [commitStudentProgress]);

  const handlePracticeAlphabet = useCallback(
    (letter: string) => {
      commitStudentProgress((prev) => {
        if (prev.alphabetPracticed.includes(letter)) return null;
        return {
          ...prev,
          alphabetPracticed: appendUnique(prev.alphabetPracticed, letter, 30),
        };
      });
    },
    [commitStudentProgress]
  );

  const handleRecordAlphabetAttempt = useCallback(
    (entryId: string, _letter: string, isCorrect: boolean) => {
      if (isCorrect) return;
      const ev = `${entryId}|etapa-1`;
      commitStudentProgress((prev) => ({
        ...prev,
        signErrorEvents: [...prev.signErrorEvents, ev].slice(-120),
      }));
    },
    [commitStudentProgress]
  );

  const handleRefreshStudentProgress = useCallback(async () => {
    if (!account || (effectiveRole !== 'professor' && effectiveRole !== 'gestor')) return;
    try {
      const list = await listStudentProgressForTeacher();
      setStudentProgressList(list);
      showToast('Histórico dos estudantes atualizado!');
    } catch (err) {
      showToast(formatActionError(err));
    }
  }, [account, effectiveRole, showToast]);

  const allNavLinks: Array<{ id: ViewId; label: string }> = [
    { id: 'inicio', label: 'Início' },
    { id: 'previa', label: 'Prévia' },
    { id: 'biblioteca', label: 'Biblioteca' },
    { id: 'estudante', label: 'Atividades' },
    { id: 'escola', label: 'Escola & Acessos' },
    { id: 'sobre', label: 'Sobre' },
  ];
  const navLinks: Array<{ id: ViewId; label: string }> = allNavLinks.filter((link) =>
    allowedViews.includes(link.id)
  );

  if (!authReady) {
    return (
      <MotionConfig reducedMotion={motionReducedSetting}>
        <div className="min-h-screen flex items-center justify-center bg-[var(--es-bg)] text-[var(--es-text)] p-6">
          <p className="text-sm font-bold text-[var(--es-blue-dark)]">
            Verificando credenciais e permissões de acesso...
          </p>
        </div>
      </MotionConfig>
    );
  }

  if (showWelcomeScreen) {
    return (
      <MotionConfig reducedMotion={motionReducedSetting}>
        <WelcomeProfileScreen
          authLoading={authLoading}
          authError={authError}
          currentAccount={account}
          decisionNotice={accessDecisionNotice}
          onDismissNotice={() => setAccessDecisionNotice(null)}
          onGoogleLogin={handleGoogleLogin}
          onEnterAuthorizedApp={handleEnterAuthorizedApp}
          onContinueAsVisitor={handleContinueAsVisitor}
          onOpenAbout={() => {
            setVisitorMode(true);
            setShowWelcomeScreen(false);
            setActiveView('sobre');
            syncLocationHash('sobre', 'push');
          }}
          onSignOut={handleSignOut}
        />
      </MotionConfig>
    );
  }

  // Tela dedicada se usuário logou com Google mas está pendente, recusado ou suspenso
  if (
    !visitorMode &&
    account &&
    (account.status === 'pendente' ||
      account.role === 'pendente' ||
      account.status === 'recusado' ||
      account.status === 'suspenso')
  ) {
    const isSuspended = account.status === 'suspenso';
    const isRejected = account.status === 'recusado';
    const isBlockedOrRejected = isSuspended || isRejected;
    return (
      <MotionConfig reducedMotion={motionReducedSetting}>
        <div className="min-h-screen flex flex-col justify-between bg-[var(--es-bg)] text-[var(--es-text)] p-6">
        <div className="mx-auto my-auto w-full max-w-lg rounded-2xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 sm:p-8 space-y-5 shadow-md">
          <div className="flex items-center gap-3">
            {isBlockedOrRejected ? (
              <ShieldAlert className="h-8 w-8 text-[var(--es-danger-text)] shrink-0" aria-hidden="true" />
            ) : (
              <Clock className="h-8 w-8 text-[var(--es-amber-text)] shrink-0" aria-hidden="true" />
            )}
            <div>
              <p className="text-xs font-bold text-[var(--es-muted)]">{account.email}</p>
              <h1 className="text-xl font-extrabold text-[var(--es-blue-dark)]">
                {isSuspended
                  ? 'Acesso suspenso pela gestão escolar'
                  : isRejected
                  ? 'Pedido de acesso recusado pelo Gestor Escolar'
                  : 'Aguardando designação do Gestor Escolar'}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[var(--es-muted)] leading-relaxed">
            {isSuspended
              ? 'Sua conta está temporariamente bloqueada pelo Gestor Escolar. Procure a coordenação da sua escola para regularizar seu acesso.'
              : isRejected
              ? 'Seu pedido de acesso não foi aprovado pelo Gestor Escolar. Caso haja equívoco, procure a coordenação da sua escola ou navegue pela prévia no Modo Visitante.'
              : 'Para evitar acesso antecipado a atividades e planos de aula sem autorização prévia, o Gestor Escolar precisa designar primeiro se sua conta pertence a um Professor ou a um Estudante.'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {!isBlockedOrRejected && (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleRefreshAuthorization}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{authLoading ? 'Verificando...' : 'Já fui designado, verificar'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleContinueAsVisitor}
              className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-4 py-2 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
            >
              Conhecer como Visitante
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] px-3.5 py-2 text-xs font-bold text-[var(--es-danger-text)] hover:bg-[#B83A3A] hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        </div>
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion={motionReducedSetting}>
      <div className="min-h-screen flex flex-col bg-[var(--es-bg)] text-[var(--es-text)]">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-0 focus:top-0 focus:z-50 focus:rounded-br-lg focus:bg-[var(--es-amber)] focus:px-5 focus:py-3 focus:font-bold focus:text-[#1C314B]"
      >
        Pular para o conteúdo principal
      </a>

      {/* Cabeçalho — Contrato estrito de 3 zonas */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--es-border)] bg-[var(--es-surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-2.5">
          {/* Zona 1: Wordmark */}
          <button
            type="button"
            onClick={() => navigateTo('inicio')}
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[var(--es-blue-dark)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[#2868A9] to-[#256F5B] text-white"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v0" />
                <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
                <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
                <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
              </svg>
            </span>
            <span>EntreSinais</span>
          </button>

          {/* Zona 2: Links permitidos pelo papel */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-[var(--es-muted)]"
          >
            {navLinks.map((link) => {
              const isActive = activeView === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigateTo(link.id)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[var(--es-blue)] text-[var(--es-blue-dark)] font-bold'
                      : 'border-transparent hover:text-[var(--es-blue-dark)] hover:border-[var(--es-border)]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zona 3: 1 ação primária contextual + botão mobile */}
          <div className="flex items-center gap-3 shrink-0">
            {effectiveRole === 'professor' || effectiveRole === 'gestor' ? (
              <button
                type="button"
                onClick={() => navigateTo('professor')}
                className="hidden sm:inline-flex items-center rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Área do Professor
              </button>
            ) : effectiveRole === 'estudante' ? (
              <button
                type="button"
                onClick={() => navigateTo('estudante')}
                className="hidden sm:inline-flex items-center rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Minhas Atividades
              </button>
            ) : (
              <button
                type="button"
                onClick={openWelcomeScreen}
                className="hidden sm:inline-flex items-center rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Entrar com Google
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
              aria-label={mobileNavOpen ? 'Fechar menu' : 'Abrir menu'}
              className="md:hidden inline-flex items-center gap-1.5 rounded-lg border border-[var(--es-border)] bg-[var(--es-blue-soft)] px-3 py-2 text-xs font-bold text-[var(--es-blue-dark)] cursor-pointer whitespace-nowrap"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Menu</span>
            </button>
          </div>
        </div>

        {/* Menu Mobile */}
        {mobileNavOpen && (
          <nav
            id="mobile-nav"
            aria-label="Navegação móvel"
            className="md:hidden border-t border-[var(--es-border)] bg-[var(--es-surface)] px-4 py-3 space-y-1"
          >
            {navLinks.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => navigateTo(link.id)}
                className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-semibold cursor-pointer ${
                  activeView === link.id
                    ? 'bg-[var(--es-btn-blue)] text-white'
                    : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                }`}
              >
                {link.label}
              </button>
            ))}
            {(effectiveRole === 'professor' || effectiveRole === 'gestor') && (
              <button
                type="button"
                onClick={() => navigateTo('professor')}
                className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-bold cursor-pointer ${
                  activeView === 'professor'
                    ? 'bg-[var(--es-btn-blue)] text-white'
                    : 'bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                }`}
              >
                Área do Professor
              </button>
            )}
          </nav>
        )}
      </header>

      {/* Faixa compacta de sessão e controles rápidos */}
      <div className="no-print border-b border-[var(--es-border)] bg-[var(--es-bg)]">
        <div className="relative mx-auto flex max-w-6xl flex-col gap-1.5 px-4 py-1.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="flex min-w-0 items-center gap-1.5 text-[var(--es-muted)]">
            <UserRound className="h-3.5 w-3.5 text-[var(--es-blue-dark)] shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">
              <strong className="text-[var(--es-text)]">{ROLE_LABELS[effectiveRole]}</strong>
              {account && effectiveRole !== 'visitante' ? ` · ${account.email}` : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openWelcomeScreen}
                className="font-semibold text-[var(--es-blue-dark)] hover:underline cursor-pointer whitespace-nowrap"
              >
                Tela inicial
              </button>
              {account && (
                <>
                  <span aria-hidden="true" className="text-[var(--es-border)]">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="font-semibold text-[var(--es-danger-text)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Sair
                  </button>
                </>
              )}
            </div>

            <div
              role="region"
              aria-label="Controles de exibição e acessibilidade"
              className="flex items-center gap-1.5 shrink-0"
            >
              {/* Botão rápido de tema */}
              <button
                type="button"
                aria-pressed={darkMode}
                onClick={() => setDarkMode((v) => !v)}
                aria-label={darkMode ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--es-border)] bg-[var(--es-surface)] px-2 py-1 font-semibold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer whitespace-nowrap"
              >
                {darkMode ? (
                  <>
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Escuro</span>
                  </>
                )}
              </button>

              {/* Menu compacto de acessibilidade */}
              <div ref={a11yMenuRef} className="sm:relative">
                <button
                  type="button"
                  aria-expanded={a11yMenuOpen}
                  aria-controls="a11y-popover"
                  onClick={() => setA11yMenuOpen((o) => !o)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 sm:px-2.5 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    a11yMenuOpen || activeA11yCount > 0
                      ? 'border-[var(--es-blue)] bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                      : 'border-[var(--es-border)] bg-[var(--es-surface)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Acessibilidade{activeA11yCount > 0 ? ` (${activeA11yCount})` : ''}
                  </span>
                </button>

                {a11yMenuOpen && (
                  <div
                    id="a11y-popover"
                    role="dialog"
                    aria-label="Opções de acessibilidade"
                    className="absolute left-4 right-4 top-full z-40 mt-1.5 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-3 shadow-lg space-y-2.5 sm:left-auto sm:right-0 sm:mt-2 sm:w-64"
                  >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--es-blue-dark)]">
                      Tamanho do texto
                    </span>
                    <div
                      role="group"
                      aria-label="Tamanho da letra"
                      className="inline-flex items-center rounded-md border border-[var(--es-border)] bg-[var(--es-bg)] p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setFontScale((s) => Math.max(0.88, Number((s - 0.08).toFixed(2))))
                        }
                        aria-label="Diminuir tamanho da letra"
                        className="rounded px-2 py-0.5 font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() => setFontScale(1)}
                        aria-label="Tamanho padrão da letra"
                        className={`rounded px-2 py-0.5 font-bold cursor-pointer ${
                          Math.abs(fontScale - 1) < 0.02
                            ? 'bg-[var(--es-blue-soft)] text-[var(--es-blue-dark)]'
                            : 'text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                        }`}
                      >
                        A
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFontScale((s) => Math.min(1.24, Number((s + 0.08).toFixed(2))))
                        }
                        aria-label="Aumentar tamanho da letra"
                        className="rounded px-2 py-0.5 font-bold text-[var(--es-text)] hover:bg-[var(--es-blue-soft)] cursor-pointer"
                      >
                        A+
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-pressed={highContrast}
                    onClick={() => setHighContrast((v) => !v)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      highContrast
                        ? 'border-[var(--es-amber)] bg-[var(--es-amber)] text-[#1C314B]'
                        : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Alto contraste</span>
                    </span>
                    <span className="font-bold">{highContrast ? 'Ativo' : 'Desl.'}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={reduceMotion}
                    onClick={() => setReduceMotionOverride(!reduceMotion)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      reduceMotion
                        ? 'border-[var(--es-amber)] bg-[var(--es-amber)] text-[#1C314B]'
                        : 'border-[var(--es-border)] bg-[var(--es-bg)] text-[var(--es-text)] hover:bg-[var(--es-blue-soft)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reduzir animações</span>
                    </span>
                    <span className="font-bold">{reduceMotion ? 'Ativo' : 'Desl.'}</span>
                  </button>
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo Principal */}
      <main id="conteudo-principal" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {accessDecisionNotice && (
          <div
            role="status"
            aria-live="polite"
            className={`mb-6 rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              accessDecisionNotice.type === 'accepted'
                ? 'border-[var(--es-green)] bg-[var(--es-green-soft)] text-[var(--es-text)]'
                : 'border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] text-[var(--es-danger-text)]'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {accessDecisionNotice.type === 'accepted' ? (
                <CheckCircle2 className="h-5 w-5 text-[var(--es-green)] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-[var(--es-danger-text)] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold">{accessDecisionNotice.title}</p>
                <p className="text-xs sm:text-sm opacity-90">{accessDecisionNotice.detail}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {accessDecisionNotice.type === 'accepted' &&
                visitorMode &&
                account &&
                account.status === 'autorizado' && (
                  <button
                    type="button"
                    onClick={handleEnterAuthorizedApp}
                    className="rounded-lg bg-[var(--es-btn-blue)] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
                  >
                    Entrar no meu perfil
                  </button>
                )}
              <button
                type="button"
                onClick={() => setAccessDecisionNotice(null)}
                className="rounded-md border border-current/30 px-2.5 py-1 text-xs font-bold hover:opacity-80 cursor-pointer"
              >
                Dispensar
              </button>
            </div>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-[var(--es-danger-border)] bg-[var(--es-danger-bg)] p-4 text-xs font-semibold text-[var(--es-danger-text)]"
          >
            Erro ao sincronizar dados com o Firebase: {syncError}
          </div>
        )}

        {activeView === 'inicio' && (
          <div className="space-y-8">
            {/* Hero enxuto */}
            <section
              aria-labelledby="titulo-inicio"
              className="rounded-2xl bg-gradient-to-br from-[#1D4F83] via-[#2868A9] to-[#256F5B] p-6 sm:p-8 text-white"
            >
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.55fr_1fr] items-center">
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-[#F0B85C]">
                    Extensão Universitária · Educação Básica
                  </p>
                  <h1
                    id="titulo-inicio"
                    className="text-2xl sm:text-4xl font-extrabold leading-tight [text-wrap:balance]"
                  >
                    Libras integrada ao dia a dia das disciplinas escolares.
                  </h1>
                  <p className="text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
                    Apoio transversal para escolas, com acesso por perfil e liberação prévia das
                    atividades pelos professores.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {effectiveRole === 'professor' || effectiveRole === 'gestor' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => navigateTo('biblioteca')}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#F0B85C] px-4 py-2 text-sm font-bold text-[#1C314B] hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
                        >
                          <PlayCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Explorar Biblioteca</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateTo('professor')}
                          className="rounded-lg border border-white/45 px-4 py-2 text-sm font-bold text-white hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Área do Professor
                        </button>
                      </>
                    ) : effectiveRole === 'estudante' ? (
                      <button
                        type="button"
                        onClick={() => navigateTo('estudante')}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#F0B85C] px-4 py-2 text-sm font-bold text-[#1C314B] hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
                      >
                        <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Abrir Minhas Atividades</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => navigateTo('previa')}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#F0B85C] px-4 py-2 text-sm font-bold text-[#1C314B] hover:brightness-95 transition-all cursor-pointer whitespace-nowrap"
                        >
                          <PlayCircle className="h-4 w-4" aria-hidden="true" />
                          <span>Ver Prévia</span>
                        </button>
                        <button
                          type="button"
                          onClick={openWelcomeScreen}
                          className="inline-flex items-center gap-2 rounded-lg border border-white/45 px-4 py-2 text-sm font-bold text-white hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Lock className="h-4 w-4" aria-hidden="true" />
                          <span>Entrar com Conta Escolar</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <aside
                  aria-label="Princípios da Libras"
                  className="border-t border-white/20 pt-5 lg:border-t-0 lg:border-l lg:pl-7 lg:pt-0 space-y-2.5"
                >
                  <p className="text-sm font-bold text-[#F0B85C]">
                    Libras com gramática própria
                  </p>
                  <ul className="space-y-2 text-xs sm:text-sm text-white/90 leading-relaxed list-disc pl-4">
                    <li>Sem português sinalizado.</li>
                    <li>Parâmetros viso-espaciais e expressões não manuais.</li>
                    <li>Perfis e liberações controlados pela escola.</li>
                  </ul>
                </aside>
              </div>
            </section>

            {/* Acesso rápido aos espaços permitidos */}
            <section aria-labelledby="titulo-espacos" className="space-y-4">
              <h2
                id="titulo-espacos"
                className="text-lg sm:text-xl font-extrabold text-[var(--es-blue-dark)]"
              >
                Acesso rápido
              </h2>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {allowedViews.includes('biblioteca') && (
                  <article className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[var(--es-blue)]">Apoio docente</p>
                      <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                        Biblioteca de Conteúdos
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--es-muted)]">
                        Atividades por disciplina com videoaulas do YouTube integradas.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('biblioteca')}
                      className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                    >
                      Abrir Biblioteca
                    </button>
                  </article>
                )}

                {allowedViews.includes('professor') && (
                  <article className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[var(--es-green)]">Docentes</p>
                      <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                        Área do Professor
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--es-muted)]">
                        Planos de aula, liberações, dúvidas da turma e projeção em sala.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('professor')}
                      className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                    >
                      Ir para Área do Professor
                    </button>
                  </article>
                )}

                {allowedViews.includes('estudante') && (
                  <article className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[var(--es-amber-text)]">Discentes</p>
                      <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                        Atividades e Prática 3D
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--es-muted)]">
                        Aulas liberadas, alfabeto A–Z, soletrador de nomes e quiz.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('estudante')}
                      className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                    >
                      Abrir Atividades
                    </button>
                  </article>
                )}

                {allowedViews.includes('escola') && (
                  <article className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[var(--es-blue)]">Gestor escolar</p>
                      <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                        Escola & Perfis
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--es-muted)]">
                        Aprovação de contas, pré-autorizações em lote e turmas.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('escola')}
                      className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                    >
                      Gerenciar Escola
                    </button>
                  </article>
                )}

                {allowedViews.includes('previa') && (
                  <article className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--es-blue)] bg-[var(--es-surface)] p-4">
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-[var(--es-amber-text)]">
                        Amostra pública
                      </p>
                      <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                        Prévia de Aula e Quiz
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--es-muted)]">
                        Explore uma aula modelo, quiz demonstrativo e referências.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo('previa')}
                      className="rounded-lg bg-[var(--es-btn-blue)] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] transition-colors cursor-pointer self-start"
                    >
                      Explorar Prévia
                    </button>
                  </article>
                )}

                <article className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[var(--es-green)]">Institucional</p>
                    <h3 className="text-base font-bold text-[var(--es-blue-dark)]">
                      Sobre e Fontes
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--es-muted)]">
                      Base legal da Libras e acervo bibliográfico e audiovisual.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('sobre')}
                    className="rounded-lg border border-[var(--es-border)] bg-[var(--es-bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--es-blue-dark)] hover:bg-[var(--es-blue-soft)] transition-colors cursor-pointer self-start"
                  >
                    Ver Sobre e Fontes
                  </button>
                </article>
              </div>
            </section>
          </div>
        )}

        <Suspense
          fallback={
            <div className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 text-sm font-semibold text-[var(--es-muted)]">
              Carregando módulo...
            </div>
          }
        >
          {activeView === 'previa' && allowedViews.includes('previa') && (
            <VisitorPreviewView onRequestLogin={openWelcomeScreen} />
          )}

          {activeView === 'biblioteca' && allowedViews.includes('biblioteca') && (
            <BibliotecaView
              items={BIBLIOTECA_INICIAL}
              customVideosMap={customLibraryVideos}
              favoriteIds={libraryFavoriteIds}
              onToggleFavorite={handleToggleLibraryFavorite}
              onAddCustomVideo={handleAddCustomVideo}
              onRemoveCustomVideo={handleRemoveCustomVideo}
              onProject={setProjectionPayload}
              onUseInPlan={(item) => {
                if (effectiveRole !== 'professor' && effectiveRole !== 'gestor') {
                  showToast('Apenas professores podem criar planos de aula.');
                  return;
                }
                setDraftFromLibrary(item);
                navigateTo('professor');
                showToast('Conteúdo carregado no editor de plano!');
              }}
              onNotify={showToast}
            />
          )}

          {activeView === 'professor' &&
            (effectiveRole === 'professor' || effectiveRole === 'gestor') && (
              <ProfessorView
                planos={planos}
                libraryItems={BIBLIOTECA_INICIAL}
                favoriteLibraryIds={libraryFavoriteIds}
                customVideosMap={customLibraryVideos}
                profConta={profConta}
                escolaInfo={escola.info}
                activityConfig={activityConfig}
                draftFromLibrary={draftFromLibrary}
                studentProgressList={studentProgressList}
                quizzes={QUIZZES}
                signItems={SIGN_PRACTICE_ITEMS}
                onRefreshStudentProgress={handleRefreshStudentProgress}
                onClearDraft={() => setDraftFromLibrary(null)}
                onSavePlan={handleSavePlan}
                onTogglePlanAuthorization={handleTogglePlanAuthorization}
                onDeletePlan={handleDeletePlan}
                onUpdateActivityConfig={handleUpdateActivityConfig}
                onSeedExamples={handleSeedExamples}
                onSaveProfile={(profile) => {
                  setProfConta(profile);
                  showToast('Assinatura docente atualizada.');
                }}
                onProject={setProjectionPayload}
                onNotify={showToast}
              />
            )}

          {activeView === 'estudante' && allowedViews.includes('estudante') && (
            <EstudanteView
              planos={planos}
              libraryItems={BIBLIOTECA_INICIAL}
              customVideosMap={customLibraryVideos}
              quizzes={QUIZZES}
              signItems={SIGN_PRACTICE_ITEMS}
              activityConfig={activityConfig}
              escolaInfo={escola.info}
              isTeacherPreview={effectiveRole === 'professor' || effectiveRole === 'gestor'}
              quizIndex={quizIndex}
              onChangeQuizIndex={handleChangeQuizIndex}
              onProject={setProjectionPayload}
              studentProgress={studentProgress}
              isPersistedStudent={isPersistedStudent}
              onRecordQuizAnswer={handleRecordQuizAnswer}
              onRecordQuizHint={handleRecordQuizHint}
              onResetQuizSession={handleResetQuizSession}
              onRecordSignAnswer={handleRecordSignAnswer}
              onRecordSignHint={handleRecordSignHint}
              onMarkSignDoubt={handleMarkSignDoubt}
              onChangeSignIndex={handleChangeSignIndex}
              onResetSignPractice={handleResetSignPractice}
              onPracticeAlphabet={handlePracticeAlphabet}
              onRecordAlphabetAttempt={handleRecordAlphabetAttempt}
            />
          )}

          {activeView === 'escola' && effectiveRole === 'gestor' && account && (
            <EscolaView
              escola={escola}
              planosCount={planos.length}
              planos={planos}
              currentUid={account.uid}
              userAccounts={userAccounts}
              roleAssignments={roleAssignments}
              onCreateRoleAssignment={handleCreateRoleAssignment}
              onToggleRoleAssignment={handleToggleRoleAssignment}
              onDeleteRoleAssignment={handleDeleteRoleAssignment}
              onUpdateUserRole={handleUpdateUserRole}
              onDeleteUserAccount={handleDeleteUserAccount}
              onClearAccessHistory={handleClearAccessHistory}
              onUpdateInfo={handleUpdateSchoolInfo}
              onAddClass={handleAddClass}
              onUpdateClass={handleUpdateClass}
              onDeleteClass={handleDeleteClass}
            />
          )}

          {activeView === 'sobre' && (
            <section aria-labelledby="titulo-sobre" className="space-y-6">
              <div>
                <h1
                  id="titulo-sobre"
                  className="text-2xl sm:text-3xl font-extrabold text-[var(--es-blue-dark)] tracking-tight"
                >
                  Sobre o Projeto e Proposta Pedagógica
                </h1>
                <p className="mt-1.5 text-sm sm:text-base text-[var(--es-muted)] max-w-2xl">
                  Iniciativa acadêmica e de extensão universitária voltada à democratização da
                  Libras na Educação Básica brasileira.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <article className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 space-y-3">
                  <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
                    Princípios Linguísticos: Libras não é português sinalizado
                  </h2>
                  <p className="text-sm text-[var(--es-muted)] leading-relaxed">
                    A Lei nº 10.436/2002 e o Decreto nº 5.626/2005 reconhecem a Libras como meio
                    legal de comunicação e expressão, com sistema linguístico próprio.
                  </p>
                  <p className="text-sm text-[var(--es-muted)] leading-relaxed">
                    O <strong className="text-[var(--es-text)]">português sinalizado</strong>{' '}
                    consiste em usar sinais seguindo a ordem linear da língua portuguesa — prática
                    que descaracteriza a Libras e dificulta a compreensão real pela comunidade
                    surda.
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--es-muted)]">
                    <li>
                      <strong className="text-[var(--es-text)]">
                        Estrutura espacial e direcionalidade:
                      </strong>{' '}
                      uso de referentes no espaço de sinalização.
                    </li>
                    <li>
                      <strong className="text-[var(--es-text)]">
                        Expressões não-manuais (ENM):
                      </strong>{' '}
                      movimentos de sobrancelha, cabeça e tronco com valor sintático.
                    </li>
                    <li>
                      <strong className="text-[var(--es-text)]">
                        Classificadores e simultaneidade:
                      </strong>{' '}
                      representação visual de formas, deslocamentos e relações científicas.
                    </li>
                  </ul>
                </article>

                <article className="rounded-xl border border-[var(--es-border)] bg-[var(--es-surface)] p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[var(--es-blue-dark)]">
                    Governança de Acessos e Segurança Pedagógica
                  </h2>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm text-[var(--es-muted)]">
                    <li>
                      Acesso separado para o <strong>Gestor Escolar</strong>, responsável por
                      designar quem é Professor e quem é Estudante.
                    </li>
                    <li>
                      Estudantes só visualizam atividades, quizzes e sinais expressamente liberados
                      pelo professor na aula.
                    </li>
                    <li>
                      Alto Contraste, controle de tamanho de letra, redução de animações e modo
                      escuro.
                    </li>
                    <li>
                      Proteção de dados de menores: sem coleta de notas individuais nem rankings
                      públicos.
                    </li>
                  </ul>
                </article>
              </div>

              <SourcesCatalogSection />
            </section>
          )}
        </Suspense>
      </main>

      {/* Rodapé enxuto */}
      <footer className="no-print bg-[#1D4F83] text-[#E6EFF8] py-5 text-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <div className="space-y-0.5">
            <p className="text-sm font-extrabold text-[#F0B85C]">EntreSinais</p>
            <p className="text-white/80">
              {effectiveRole !== 'visitante' && escola.info.nome.trim()
                ? `${escola.info.nome}${
                    escola.info.rede || escola.info.uf
                      ? ` · ${[escola.info.rede, escola.info.uf].filter(Boolean).join(' · ')}`
                      : ''
                  }`
                : 'Extensão universitária · Educação inclusiva em Libras.'}
            </p>
          </div>
          <nav aria-label="Links do rodapé" className="flex flex-wrap items-center gap-4 font-semibold">
            <button
              type="button"
              onClick={() => navigateTo('inicio')}
              className="hover:underline cursor-pointer"
            >
              Início
            </button>
            <button
              type="button"
              onClick={() => navigateTo('sobre')}
              className="hover:underline cursor-pointer"
            >
              Sobre e Fontes
            </button>
            <button
              type="button"
              onClick={openWelcomeScreen}
              className="hover:underline cursor-pointer"
            >
              Portal de entrada
            </button>
          </nav>
        </div>
      </footer>

      {/* Modal de Projeção em Sala */}
      {projectionPayload && (
        <Suspense fallback={null}>
          <ProjectionModal
            payload={projectionPayload}
            onClose={() => setProjectionPayload(null)}
          />
        </Suspense>
      )}

      {/* Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 max-w-xs rounded-lg bg-[#1D4F83] px-4 py-3 text-xs font-bold text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
      </div>
    </MotionConfig>
  );
}
