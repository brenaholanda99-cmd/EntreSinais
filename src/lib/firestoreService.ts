import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ESCOLA_INICIAL, PLANOS_INICIAIS } from '../data/initialData';
import type {
  AccountRole,
  AccountStatus,
  ActivityAccessConfig,
  LessonPlan,
  RoleAssignment,
  SchoolClass,
  SchoolInfo,
  SchoolStage,
  StudentProgressRecord,
  UserAccount,
  UserStage,
  YouTubeVideoRef,
} from '../types/entresinais';
import {
  OperationType,
  db,
  handleFirestoreError,
  isBootstrappedGestorEmail,
} from './firebase';

function clip(value: string, maxLen: number, fallback = ''): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function makeUniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function sanitizeStage(etapa: string | undefined): SchoolStage {
  if (etapa === 'Fundamental I' || etapa === 'Fundamental II' || etapa === 'Ensino Médio') {
    return etapa;
  }
  return 'Fundamental I';
}

function sanitizeUserStage(etapa: string | undefined): UserStage {
  if (
    etapa === 'Fundamental I' ||
    etapa === 'Fundamental II' ||
    etapa === 'Ensino Médio' ||
    etapa === 'Geral'
  ) {
    return etapa;
  }
  return 'Geral';
}

export const DEFAULT_ACTIVITY_CONFIG: ActivityAccessConfig = {
  quizLiberado: false,
  praticaSinaisLiberada: false,
  bibliotecaLiberadaParaAlunos: false,
  atualizadoPor: 'Aguardando liberação docente',
};

export async function syncSignedInUserProfile(fbUser: User): Promise<UserAccount> {
  const email = (fbUser.email || '').trim().toLowerCase();
  const displayName = clip(fbUser.displayName || email.split('@')[0] || 'Usuário', 120, 'Usuário');
  const userPath = `users/${fbUser.uid}`;

  let matchedAssignment: RoleAssignment | null = null;
  if (email) {
    try {
      const assignQuery = query(
        collection(db, 'roleAssignments'),
        where('email', '==', email),
        limit(1)
      );
      const assignSnap = await getDocs(assignQuery);
      if (!assignSnap.empty) {
        const d = assignSnap.docs[0];
        const data = d.data();
        if (data.ativo === true) {
          matchedAssignment = {
            id: d.id,
            email: String(data.email || ''),
            nome: String(data.nome || ''),
            role: data.role as RoleAssignment['role'],
            etapa: sanitizeUserStage(data.etapa),
            turmaNome: String(data.turmaNome || ''),
            ativo: true,
            assignedBy: String(data.assignedBy || ''),
          };
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'roleAssignments');
    }
  }

  let existingSnap;
  try {
    existingSnap = await getDoc(doc(db, 'users', fbUser.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const isBootstrapped = isBootstrappedGestorEmail(email);

  if (!existingSnap.exists()) {
    const initialRole: AccountRole = isBootstrapped
      ? 'gestor'
      : matchedAssignment
      ? matchedAssignment.role
      : 'pendente';
    const initialStatus: AccountStatus = isBootstrapped || matchedAssignment ? 'autorizado' : 'pendente';
    const initialTurma = matchedAssignment ? clip(matchedAssignment.turmaNome, 80) : '';
    const initialEtapa: UserStage = matchedAssignment
      ? matchedAssignment.etapa
      : 'Geral';
    const assignmentId = matchedAssignment ? clip(matchedAssignment.id, 128) : '';

    const payload = {
      uid: fbUser.uid,
      email: clip(email, 150, 'sem-email@escola'),
      displayName: clip(matchedAssignment?.nome || displayName, 120, 'Usuário'),
      role: initialRole,
      status: initialStatus,
      turmaNome: initialTurma,
      etapa: initialEtapa,
      assignmentId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'users', fbUser.uid), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    return {
      uid: fbUser.uid,
      email: payload.email,
      displayName: payload.displayName,
      role: initialRole,
      status: initialStatus,
      turmaNome: initialTurma,
      etapa: initialEtapa,
      assignmentId,
    };
  }

  const existingData = existingSnap.data();

  // Auto-promote bootstrapped developer/gestor accounts if they previously signed in as pending
  if (
    isBootstrapped &&
    (existingData.role !== 'gestor' || existingData.status !== 'autorizado')
  ) {
    const adminUpdates = {
      role: 'gestor' as AccountRole,
      status: 'autorizado' as AccountStatus,
      displayName: String(existingData.displayName || displayName),
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(doc(db, 'users', fbUser.uid), adminUpdates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }

    return {
      uid: fbUser.uid,
      email: String(existingData.email || email),
      displayName: adminUpdates.displayName,
      role: 'gestor',
      status: 'autorizado',
      turmaNome: String(existingData.turmaNome || ''),
      etapa: sanitizeUserStage(existingData.etapa),
      assignmentId: String(existingData.assignmentId || ''),
    };
  }

  // If user was pending and now has an active RoleAssignment created by Gestor, claim it securely
  if (
    existingData.role === 'pendente' &&
    existingData.status === 'pendente' &&
    matchedAssignment
  ) {
    const claimUpdates = {
      role: matchedAssignment.role,
      status: 'autorizado' as AccountStatus,
      turmaNome: clip(matchedAssignment.turmaNome, 80),
      etapa: matchedAssignment.etapa,
      assignmentId: clip(matchedAssignment.id, 128),
      displayName: clip(matchedAssignment.nome || existingData.displayName || displayName, 120),
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(doc(db, 'users', fbUser.uid), claimUpdates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }

    return {
      uid: fbUser.uid,
      email: String(existingData.email || email),
      displayName: claimUpdates.displayName,
      role: claimUpdates.role,
      status: claimUpdates.status,
      turmaNome: claimUpdates.turmaNome,
      etapa: claimUpdates.etapa,
      assignmentId: claimUpdates.assignmentId,
    };
  }

  return {
    uid: fbUser.uid,
    email: String(existingData.email || email),
    displayName: String(existingData.displayName || displayName),
    role: existingData.role as AccountRole,
    status: existingData.status as AccountStatus,
    turmaNome: String(existingData.turmaNome || ''),
    etapa: sanitizeUserStage(existingData.etapa),
    assignmentId: String(existingData.assignmentId || ''),
  };
}

export async function listUserAccounts(): Promise<UserAccount[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: String(data.email || ''),
        displayName: String(data.displayName || ''),
        role: data.role as AccountRole,
        status: data.status as AccountStatus,
        turmaNome: String(data.turmaNome || ''),
        etapa: sanitizeUserStage(data.etapa),
        assignmentId: String(data.assignmentId || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleByGestor(
  uid: string,
  updates: {
    role: AccountRole;
    status: AccountStatus;
    turmaNome: string;
    etapa: UserStage;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role: updates.role,
      status: updates.status,
      turmaNome: clip(updates.turmaNome, 80),
      etapa: sanitizeUserStage(updates.etapa),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserAccountByGestor(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToOwnUserAccount(
  uid: string,
  onAccountChange: (account: UserAccount | null) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onAccountChange(null);
        return;
      }
      const data = snap.data();
      onAccountChange({
        uid: snap.id,
        email: String(data.email || ''),
        displayName: String(data.displayName || 'Usuário'),
        role: data.role as AccountRole,
        status: data.status as AccountStatus,
        turmaNome: String(data.turmaNome || ''),
        etapa: sanitizeUserStage(data.etapa),
        assignmentId: String(data.assignmentId || ''),
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function listRoleAssignments(): Promise<RoleAssignment[]> {
  try {
    const snap = await getDocs(query(collection(db, 'roleAssignments'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        email: String(data.email || ''),
        nome: String(data.nome || ''),
        role: data.role as RoleAssignment['role'],
        etapa: sanitizeUserStage(data.etapa),
        turmaNome: String(data.turmaNome || ''),
        ativo: Boolean(data.ativo),
        assignedBy: String(data.assignedBy || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'roleAssignments');
  }
}

export async function createRoleAssignment(
  input: {
    email: string;
    nome: string;
    role: 'gestor' | 'professor' | 'estudante';
    etapa: UserStage;
    turmaNome: string;
  },
  gestorUid: string
): Promise<RoleAssignment> {
  const id = makeUniqueId('assign');
  const path = `roleAssignments/${id}`;
  const normalizedEmail = clip(input.email.toLowerCase(), 150);
  const nome = clip(input.nome, 120, 'Integrante Escolar');
  const turmaNome = clip(input.turmaNome, 80);
  const etapa = sanitizeUserStage(input.etapa);

  try {
    await setDoc(doc(db, 'roleAssignments', id), {
      email: normalizedEmail,
      nome,
      role: input.role,
      etapa,
      turmaNome,
      ativo: true,
      assignedBy: gestorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id,
    email: normalizedEmail,
    nome,
    role: input.role,
    etapa,
    turmaNome,
    ativo: true,
    assignedBy: gestorUid,
  };
}

export async function toggleRoleAssignmentActive(id: string, ativo: boolean): Promise<void> {
  const path = `roleAssignments/${id}`;
  try {
    await updateDoc(doc(db, 'roleAssignments', id), {
      ativo,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRoleAssignment(id: string): Promise<void> {
  const path = `roleAssignments/${id}`;
  try {
    await deleteDoc(doc(db, 'roleAssignments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchLessonPlansForRole(role: AccountRole): Promise<LessonPlan[]> {
  if (role === 'pendente') return [];
  try {
    const q =
      role === 'estudante'
        ? query(
            collection(db, 'lessonPlans'),
            where('liberadaParaAlunos', '==', true),
            limit(50)
          )
        : query(collection(db, 'lessonPlans'), limit(50));

    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        titulo: String(data.titulo || ''),
        disciplina: String(data.disciplina || ''),
        etapa: sanitizeStage(data.etapa),
        serie: String(data.serie || ''),
        tema: String(data.tema || ''),
        objetivos: String(data.objetivos || ''),
        roteiro: String(data.roteiro || ''),
        recursoId: String(data.recursoId || ''),
        videoUrlCustom: data.videoUrlCustom ? String(data.videoUrlCustom) : undefined,
        videoTituloCustom: data.videoTituloCustom ? String(data.videoTituloCustom) : undefined,
        criadoEm: String(data.criadoEm || ''),
        dataPrevista:
          typeof data.dataPrevista === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.dataPrevista)
            ? data.dataPrevista
            : undefined,
        liberadaParaAlunos: Boolean(data.liberadaParaAlunos),
        autorizadoPor: String(data.autorizadoPor || ''),
        ownerId: String(data.ownerId || ''),
        updatedAtIso: (() => {
          const ts = (data.updatedAt ?? data.createdAt) as { toDate?: () => Date } | undefined;
          return ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : undefined;
        })(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'lessonPlans');
  }
}

export async function saveLessonPlanToFirestore(
  plan: LessonPlan,
  ownerUid: string,
  isEdit: boolean
): Promise<LessonPlan> {
  const safeId = clip(plan.id.replace(/[^a-zA-Z0-9_-]/g, ''), 128, makeUniqueId('plano'));
  const path = `lessonPlans/${safeId}`;

  const payloadBase = {
    titulo: clip(plan.titulo, 160, 'Plano de Aula'),
    disciplina: clip(plan.disciplina, 80, 'Interdisciplinar'),
    etapa: sanitizeStage(plan.etapa),
    serie: clip(plan.serie, 60, 'Turma'),
    tema: clip(plan.tema, 400, 'Tema'),
    objetivos: clip(plan.objetivos, 1500, 'Objetivos'),
    roteiro: clip(plan.roteiro, 4000, 'Roteiro'),
    recursoId: clip(plan.recursoId || '', 80),
    videoUrlCustom: clip(plan.videoUrlCustom || '', 300),
    videoTituloCustom: clip(plan.videoTituloCustom || '', 160),
    dataPrevista:
      plan.dataPrevista && /^\d{4}-\d{2}-\d{2}$/.test(plan.dataPrevista.trim())
        ? plan.dataPrevista.trim()
        : '',
    liberadaParaAlunos: Boolean(plan.liberadaParaAlunos),
    autorizadoPor: clip(plan.autorizadoPor || '', 120),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'lessonPlans', safeId), payloadBase);
    } else {
      await setDoc(doc(db, 'lessonPlans', safeId), {
        ...payloadBase,
        criadoEm: clip(plan.criadoEm, 30, new Date().toLocaleDateString('pt-BR')),
        ownerId: ownerUid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }

  return {
    ...plan,
    id: safeId,
    ownerId: plan.ownerId || ownerUid,
    updatedAtIso: new Date().toISOString(),
  };
}

export async function toggleLessonPlanAuthorization(
  planId: string,
  liberadaParaAlunos: boolean,
  authorName: string
): Promise<void> {
  const path = `lessonPlans/${planId}`;
  try {
    await updateDoc(doc(db, 'lessonPlans', planId), {
      liberadaParaAlunos,
      autorizadoPor: liberadaParaAlunos ? clip(authorName, 120, 'Docente') : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLessonPlanFromFirestore(planId: string): Promise<void> {
  const path = `lessonPlans/${planId}`;
  try {
    await deleteDoc(doc(db, 'lessonPlans', planId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchActivityAccessConfig(): Promise<ActivityAccessConfig> {
  const path = 'activityAccessConfig/global';
  try {
    const snap = await getDoc(doc(db, 'activityAccessConfig', 'global'));
    if (!snap.exists()) {
      return DEFAULT_ACTIVITY_CONFIG;
    }
    const data = snap.data();
    return {
      quizLiberado: Boolean(data.quizLiberado),
      praticaSinaisLiberada: Boolean(data.praticaSinaisLiberada),
      bibliotecaLiberadaParaAlunos: Boolean(data.bibliotecaLiberadaParaAlunos),
      atualizadoPor: String(data.atualizadoPor || 'Docente'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveActivityAccessConfig(
  config: ActivityAccessConfig
): Promise<ActivityAccessConfig> {
  const path = 'activityAccessConfig/global';
  const safeName = clip(config.atualizadoPor, 120, 'Docente');
  try {
    await setDoc(doc(db, 'activityAccessConfig', 'global'), {
      quizLiberado: Boolean(config.quizLiberado),
      praticaSinaisLiberada: Boolean(config.praticaSinaisLiberada),
      bibliotecaLiberadaParaAlunos: Boolean(config.bibliotecaLiberadaParaAlunos),
      atualizadoPor: safeName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
  return { ...config, atualizadoPor: safeName };
}

export async function fetchSchoolInfo(): Promise<SchoolInfo> {
  const path = 'schoolSettings/institution';
  try {
    const snap = await getDoc(doc(db, 'schoolSettings', 'institution'));
    if (!snap.exists()) {
      return ESCOLA_INICIAL.info;
    }
    const data = snap.data();
    return {
      nome: String(data.nome || ESCOLA_INICIAL.info.nome),
      rede: String(data.rede || ESCOLA_INICIAL.info.rede),
      uf: String(data.uf || ESCOLA_INICIAL.info.uf),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSchoolInfo(info: SchoolInfo, gestorUid: string): Promise<void> {
  const path = 'schoolSettings/institution';
  try {
    await setDoc(doc(db, 'schoolSettings', 'institution'), {
      nome: clip(info.nome, 140, ESCOLA_INICIAL.info.nome),
      rede: clip(info.rede, 80, ESCOLA_INICIAL.info.rede),
      uf: clip(info.uf, 60, ESCOLA_INICIAL.info.uf),
      updatedBy: gestorUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSchoolClasses(): Promise<SchoolClass[]> {
  try {
    const snap = await getDocs(query(collection(db, 'schoolClasses'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        nome: String(data.nome || ''),
        etapa: sanitizeStage(data.etapa),
        docente: String(data.docente || ''),
        disciplina: String(data.disciplina || ''),
        participacao: String(data.participacao || '75%'),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'schoolClasses');
  }
}

export async function addSchoolClassToFirestore(
  turma: SchoolClass,
  gestorUid: string
): Promise<void> {
  const safeId = clip(turma.id.replace(/[^a-zA-Z0-9_-]/g, ''), 128, makeUniqueId('t'));
  const path = `schoolClasses/${safeId}`;
  try {
    await setDoc(doc(db, 'schoolClasses', safeId), {
      nome: clip(turma.nome, 80, 'Turma'),
      etapa: sanitizeStage(turma.etapa),
      docente: clip(turma.docente, 120, 'Docente'),
      disciplina: clip(turma.disciplina, 80, 'Geral'),
      participacao: clip(turma.participacao, 10, '75%'),
      ownerId: gestorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSchoolClassInFirestore(turma: SchoolClass): Promise<void> {
  const safeId = clip(turma.id.replace(/[^a-zA-Z0-9_-]/g, ''), 128);
  if (!safeId) return;
  const path = `schoolClasses/${safeId}`;
  try {
    await updateDoc(doc(db, 'schoolClasses', safeId), {
      nome: clip(turma.nome, 80, 'Turma'),
      etapa: sanitizeStage(turma.etapa),
      docente: clip(turma.docente, 120, 'Docente'),
      disciplina: clip(turma.disciplina, 80, 'Geral'),
      participacao: clip(turma.participacao, 10, '75%'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSchoolClassFromFirestore(id: string): Promise<void> {
  const path = `schoolClasses/${id}`;
  try {
    await deleteDoc(doc(db, 'schoolClasses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCustomVideosMap(): Promise<Record<string, YouTubeVideoRef[]>> {
  try {
    const snap = await getDocs(query(collection(db, 'customVideos'), limit(50)));
    const map: Record<string, YouTubeVideoRef[]> = {};
    for (const d of snap.docs) {
      const data = d.data();
      const itemId = String(data.itemId || '');
      if (!itemId) continue;
      if (!map[itemId]) map[itemId] = [];
      map[itemId].push({
        id: String(data.videoId || ''),
        titulo: String(data.titulo || ''),
        canal: String(data.canal || 'Adicionado pelo docente'),
        url: String(data.url || ''),
        dicaAplicacao: String(data.dicaAplicacao || ''),
        isCustom: true,
        docId: d.id,
      });
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'customVideos');
  }
}

export async function addCustomVideoToFirestore(
  itemId: string,
  video: YouTubeVideoRef,
  ownerUid: string
): Promise<YouTubeVideoRef> {
  const docId = makeUniqueId('vid');
  const path = `customVideos/${docId}`;
  try {
    await setDoc(doc(db, 'customVideos', docId), {
      itemId: clip(itemId, 80),
      videoId: clip(video.id.replace(/[^a-zA-Z0-9_-]/g, ''), 20),
      titulo: clip(video.titulo, 160, 'Vídeo complementar'),
      canal: clip(video.canal, 100, 'Link adicionado pelo docente'),
      url: clip(video.url, 300),
      dicaAplicacao: clip(video.dicaAplicacao, 400, 'Vídeo complementar.'),
      ownerId: ownerUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return { ...video, isCustom: true, docId };
}

export async function deleteCustomVideoFromFirestore(docId: string): Promise<void> {
  const path = `customVideos/${docId}`;
  try {
    await deleteDoc(doc(db, 'customVideos', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedExamplePlansAndConfig(
  ownerUid: string,
  authorName: string,
  includeSchoolClasses: boolean
): Promise<void> {
  for (const plan of PLANOS_INICIAIS) {
    await saveLessonPlanToFirestore(
      {
        ...plan,
        autorizadoPor: plan.liberadaParaAlunos ? authorName : '',
      },
      ownerUid,
      false
    );
  }
  await saveActivityAccessConfig({
    quizLiberado: true,
    praticaSinaisLiberada: true,
    bibliotecaLiberadaParaAlunos: false,
    atualizadoPor: authorName,
  });
  if (includeSchoolClasses) {
    await saveSchoolInfo(ESCOLA_INICIAL.info, ownerUid);
    for (const turma of ESCOLA_INICIAL.turmas) {
      await addSchoolClassToFirestore(turma, ownerUid);
    }
  }
}

function sanitizeStringList(raw: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const entry of raw) {
    if (out.length >= maxItems) break;
    const cleaned = clip(typeof entry === 'string' ? entry : String(entry ?? ''), maxLen);
    if (cleaned) out.push(cleaned);
  }
  return out;
}

function sanitizeBoundedInt(value: unknown, maxVal: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : 0;
  return Math.max(0, Math.min(maxVal, n));
}

export function createEmptyStudentProgress(acc: UserAccount): StudentProgressRecord {
  return {
    uid: acc.uid,
    displayName: clip(acc.displayName, 120, 'Estudante'),
    turmaNome: clip(acc.turmaNome, 80),
    etapa: sanitizeUserStage(acc.etapa),
    lastSignIndex: 0,
    lastQuizIndex: 0,
    signCorrectIds: [],
    signWrongIds: [],
    signHintIds: [],
    signErrorEvents: [],
    signDoubtMarks: [],
    quizCorrectIds: [],
    quizWrongIds: [],
    quizErrorIds: [],
    quizHintIds: [],
    alphabetPracticed: [],
  };
}

function mapStudentProgressDoc(
  id: string,
  data: Record<string, unknown>
): StudentProgressRecord {
  const ts = data.updatedAt as { toDate?: () => Date } | undefined;
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || 'Estudante'),
    turmaNome: String(data.turmaNome || ''),
    etapa: sanitizeUserStage(typeof data.etapa === 'string' ? data.etapa : undefined),
    lastSignIndex: sanitizeBoundedInt(data.lastSignIndex, 50),
    lastQuizIndex: sanitizeBoundedInt(data.lastQuizIndex, 50),
    signCorrectIds: sanitizeStringList(data.signCorrectIds, 60, 80),
    signWrongIds: sanitizeStringList(data.signWrongIds, 60, 80),
    signHintIds: sanitizeStringList(data.signHintIds, 80, 80),
    signErrorEvents: sanitizeStringList(data.signErrorEvents, 120, 100),
    signDoubtMarks: sanitizeStringList(data.signDoubtMarks, 80, 100),
    quizCorrectIds: sanitizeStringList(data.quizCorrectIds, 40, 80),
    quizWrongIds: sanitizeStringList(data.quizWrongIds, 40, 80),
    quizErrorIds: sanitizeStringList(data.quizErrorIds, 100, 80),
    quizHintIds: sanitizeStringList(data.quizHintIds, 60, 80),
    alphabetPracticed: sanitizeStringList(data.alphabetPracticed, 30, 16),
    updatedAtIso: ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : undefined,
  };
}

export async function fetchOwnStudentProgress(
  acc: UserAccount
): Promise<{ record: StudentProgressRecord; exists: boolean }> {
  const path = `studentProgress/${acc.uid}`;
  try {
    const snap = await getDoc(doc(db, 'studentProgress', acc.uid));
    if (!snap.exists()) {
      return { record: createEmptyStudentProgress(acc), exists: false };
    }
    return {
      record: mapStudentProgressDoc(snap.id, snap.data() as Record<string, unknown>),
      exists: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveOwnStudentProgress(
  acc: UserAccount,
  progress: StudentProgressRecord,
  alreadyExists: boolean
): Promise<boolean> {
  const path = `studentProgress/${acc.uid}`;
  const mutablePayload = {
    displayName: clip(acc.displayName || progress.displayName, 120, 'Estudante'),
    turmaNome: clip(acc.turmaNome || progress.turmaNome, 80),
    etapa: sanitizeUserStage(acc.etapa || progress.etapa),
    lastSignIndex: sanitizeBoundedInt(progress.lastSignIndex, 50),
    lastQuizIndex: sanitizeBoundedInt(progress.lastQuizIndex, 50),
    signCorrectIds: sanitizeStringList(progress.signCorrectIds, 60, 80),
    signWrongIds: sanitizeStringList(progress.signWrongIds, 60, 80),
    signHintIds: sanitizeStringList(progress.signHintIds, 80, 80),
    signErrorEvents: sanitizeStringList(progress.signErrorEvents, 120, 100),
    signDoubtMarks: sanitizeStringList(progress.signDoubtMarks, 80, 100),
    quizCorrectIds: sanitizeStringList(progress.quizCorrectIds, 40, 80),
    quizWrongIds: sanitizeStringList(progress.quizWrongIds, 40, 80),
    quizErrorIds: sanitizeStringList(progress.quizErrorIds, 100, 80),
    quizHintIds: sanitizeStringList(progress.quizHintIds, 60, 80),
    alphabetPracticed: sanitizeStringList(progress.alphabetPracticed, 30, 16),
    updatedAt: serverTimestamp(),
  };

  try {
    if (alreadyExists) {
      await updateDoc(doc(db, 'studentProgress', acc.uid), mutablePayload);
    } else {
      await setDoc(doc(db, 'studentProgress', acc.uid), {
        uid: acc.uid,
        ...mutablePayload,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, alreadyExists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function listStudentProgressForTeacher(): Promise<StudentProgressRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'studentProgress'), limit(50)));
    return snap.docs.map((d) => mapStudentProgressDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'studentProgress');
  }
}
