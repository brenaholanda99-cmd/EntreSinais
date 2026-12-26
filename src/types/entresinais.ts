export type UserRole = 'visitante' | 'professor' | 'estudante' | 'gestor';

export type AccountRole = 'gestor' | 'professor' | 'estudante' | 'pendente';

export type AccountStatus = 'autorizado' | 'pendente' | 'recusado' | 'suspenso';

export type ViewId =
  | 'inicio'
  | 'previa'
  | 'biblioteca'
  | 'professor'
  | 'estudante'
  | 'escola'
  | 'sobre';

export type SchoolStage = 'Fundamental I' | 'Fundamental II' | 'Ensino Médio';

export type UserStage = SchoolStage | 'Geral';

export type LibrasLevel = 'Introdutório' | 'Intermediário' | 'Aprofundamento';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: AccountRole;
  status: AccountStatus;
  turmaNome: string;
  etapa: UserStage;
  assignmentId?: string;
}

export interface RoleAssignment {
  id: string;
  email: string;
  nome: string;
  role: 'gestor' | 'professor' | 'estudante';
  etapa: UserStage;
  turmaNome: string;
  ativo: boolean;
  assignedBy: string;
}

export interface ActivityAccessConfig {
  quizLiberado: boolean;
  praticaSinaisLiberada: boolean;
  bibliotecaLiberadaParaAlunos: boolean;
  atualizadoPor: string;
}

export interface YouTubeVideoRef {
  id: string;
  titulo: string;
  canal: string;
  url: string;
  dicaAplicacao: string;
  isCustom?: boolean;
  docId?: string;
}

export interface LibraryItem {
  id: string;
  titulo: string;
  categoria: string;
  disciplina: string;
  etapa: SchoolStage;
  nivel: LibrasLevel;
  contexto: string;
  gramaticaLibras: string;
  praticaAula: string;
  roteiroProjecao: string[];
  videos: YouTubeVideoRef[];
}

export interface LessonPlan {
  id: string;
  titulo: string;
  disciplina: string;
  etapa: SchoolStage;
  serie: string;
  tema: string;
  objetivos: string;
  roteiro: string;
  recursoId: string;
  videoUrlCustom?: string;
  videoTituloCustom?: string;
  criadoEm: string;
  dataPrevista?: string;
  liberadaParaAlunos: boolean;
  autorizadoPor?: string;
  ownerId?: string;
  updatedAtIso?: string;
}

export interface QuizQuestion {
  id: string;
  recursoId: string;
  atividadeTitulo: string;
  etapa: SchoolStage;
  disciplina: string;
  pergunta: string;
  dica: string;
  contextoVideo: string;
  opcoes: string[];
  correta: number;
  explicacao: string;
  videoApoio?: YouTubeVideoRef;
}

export interface SignMotionStep {
  labelSemSpoiler: string;
  labelCompleta: string;
  descricao: string;
}

export interface SignPracticeItem {
  id: string;
  sinalNome: string;
  categoria: string;
  etapa: SchoolStage;
  isSinalComposto: boolean;
  etapasMovimento: SignMotionStep[];
  imagemUrl: string;
  imagemAlt: string;
  configuracaoMao: string;
  pontoArticulacao: string;
  movimento: string;
  expressaoNaoManual: string;
  contextoUso: string;
  distratores: string[];
  videoApoio?: YouTubeVideoRef;
}

export interface SchoolClass {
  id: string;
  nome: string;
  etapa: SchoolStage;
  docente: string;
  disciplina: string;
  participacao: string;
}

export interface SchoolInfo {
  nome: string;
  rede: string;
  uf: string;
}

export interface SchoolState {
  info: SchoolInfo;
  turmas: SchoolClass[];
}

export interface TeacherProfile {
  nome: string;
  escola: string;
  area: string;
}

export interface ProjectionPayload {
  titulo: string;
  meta: string;
  slides: string[];
  videos: YouTubeVideoRef[];
}

export interface StudentProgressRecord {
  uid: string;
  displayName: string;
  turmaNome: string;
  etapa: UserStage;
  lastSignIndex: number;
  lastQuizIndex: number;
  signCorrectIds: string[];
  signWrongIds: string[];
  signHintIds: string[];
  signErrorEvents: string[];
  signDoubtMarks: string[];
  quizCorrectIds: string[];
  quizWrongIds: string[];
  quizErrorIds: string[];
  quizHintIds: string[];
  alphabetPracticed: string[];
  updatedAtIso?: string;
}

export interface AppState {
  role: UserRole;
  profConta: TeacherProfile;
  planos: LessonPlan[];
  escola: SchoolState;
  quizIndex: number;
  customLibraryVideos: Record<string, YouTubeVideoRef[]>;
}
