import type { QuizQuestion, SchoolStage, YouTubeVideoRef } from '../types/entresinais';
import { LIBRAS_ALPHABET_ENTRIES } from './alphabetData';
import { BIBLIOTECA_INICIAL, SIGN_PRACTICE_ITEMS } from './initialData';

export interface VisitorCurriculumSummary {
  id: string;
  disciplina: string;
  etapa: string;
  temaResumo: string;
  focoLibras: string;
  fontePrincipal: string;
}

export interface SourceVideoReference {
  sinalOuTema: string;
  canal?: string;
  url: string;
}

export interface SourceAlphabetVideoReference {
  letra: string;
  titulo: string;
  url: string;
}

export interface SourceReferenceItem {
  id: string;
  categoria: 'Legislação' | 'Acervo Audiovisual' | 'Base Linguística' | 'Governança de Dados';
  titulo: string;
  autorOuOrgao: string;
  descricao: string;
  usoNoApp: string;
  url?: string;
  videosReferencia?: SourceVideoReference[];
  alfabetoVideos?: SourceAlphabetVideoReference[];
}

const BIBLIOTECA_VIDEOS_MAP = new Map<string, YouTubeVideoRef>(
  BIBLIOTECA_INICIAL.flatMap((item) => item.videos.map((video) => [video.id, video] as const))
);

function pickLibraryVideoRefs(ids: string[], includeChannel = false): SourceVideoReference[] {
  return ids
    .map((id) => BIBLIOTECA_VIDEOS_MAP.get(id))
    .filter((video): video is YouTubeVideoRef => Boolean(video))
    .map((video) => ({
      sinalOuTema: video.titulo,
      canal: includeChannel ? video.canal : undefined,
      url: video.url,
    }));
}

export const VISITOR_DEMO_VIDEO: YouTubeVideoRef = {
  id: '0Blw0JGc59I',
  titulo: 'Libras - Bom dia (Vídeo de Referência)',
  canal: 'Incluir Tecnologia',
  url: 'https://www.youtube.com/watch?v=0Blw0JGc59I',
  dicaAplicacao:
    'Demonstração clara do sinal composto BOM (mão em pinça junto à boca/queixo abrindo para frente) + DIA (letra D cruzando horizontalmente o peito da esquerda para a direita), base visual do modelo 3D.',
};

export const VISITOR_DEMO_LESSON = {
  titulo: 'Aula Demonstrativa: Saudações, Contato Visual e Parâmetros da Libras',
  disciplina: 'Comunicação e Convivência',
  etapa: 'Fundamental I' as SchoolStage,
  serie: '4º e 5º anos',
  objetivo:
    'Demonstrar aos visitantes como o EntreSinais combina modelagem 3D articulada do sinal, videoaula de apoio no YouTube e explicação gramatical sem depender de português sinalizado.',
  roteiroEtapas: [
    'Etapa 1 (Acolhida visual): Antes de sinalizar, estabelece-se contato visual entrando no campo de visão do interlocutor — nunca chamando pelas costas sem aviso visual.',
    'Etapa 2 (Observação em 3D em dois tempos): Demonstração articulada do sinal composto "Bom dia" — BOM (mão em pinça junto à boca/queixo abrindo para frente) seguido de DIA (letra D cruzando o peito da esquerda para a direita) — permitindo girar a câmera e focar dedos e rosto.',
    'Etapa 3 (Expressão não-manual): Comparação prática entre afirmação e pergunta usando a elevação/franzimento das sobrancelhas, evitando traduzir palavra por palavra do português.',
  ],
  notaLinguistica:
    'Na Libras, cinco parâmetros formam cada sinal: Configuração de Mão (CM), Ponto de Articulação (PA), Movimento (M), Orientação da palma (Or) e Expressões Não-Manuais (ENM).',
};

export const VISITOR_DEMO_QUIZZES: QuizQuestion[] = [
  {
    id: 'demo-q1',
    recursoId: 'demo-saudacoes',
    atividadeTitulo: 'Amostra Pública — Saudações e Contato Visual',
    etapa: 'Fundamental I',
    disciplina: 'Comunicação e Convivência',
    contextoVideo:
      'Questão demonstrativa aberta baseada nos fundamentos de acolhida visual apresentados no vídeo de apoio da EducaRecife.',
    pergunta:
      'Ao cumprimentar um colega surdo na chegada à escola utilizando o sinal composto "Bom dia" e perguntando "Tudo bem?", qual elemento gramatical transforma a expressão em uma pergunta em Libras?',
    dica: 'Observe o papel do rosto e das sobrancelhas na comunicação viso-espacial.',
    opcoes: [
      'Apenas acelerar o movimento das mãos ao final da frase.',
      'A expressão não-manual, especialmente o leve levantamento das sobrancelhas acompanhado de contato visual.',
      'Soletrar o ponto de interrogação com o dedo indicador após cada sinal.',
      'Repetir os sinais em voz alta seguindo exatamente a ordem das palavras do português.',
    ],
    correta: 1,
    explicacao:
      'As expressões não-manuais (como posição das sobrancelhas, cabeça e olhar) possuem valor sintático na Libras e diferenciam perguntas, afirmações e negações sem depender de sinais extras do português.',
    videoApoio: VISITOR_DEMO_VIDEO,
  },
  {
    id: 'demo-q2',
    recursoId: 'demo-parametros',
    atividadeTitulo: 'Amostra Pública — Estrutura da Libras',
    etapa: 'Fundamental II',
    disciplina: 'Fundamentos da Libras',
    contextoVideo:
      'Questão demonstrativa sobre a diferença entre Libras (língua natural) e português sinalizado.',
    pergunta:
      'Por que a proposta pedagógica do EntreSinais orienta professores a evitar o "português sinalizado" durante as aulas das disciplinas escolares?',
    dica: 'Compare a organização linear do português com a simultaneidade espacial da Libras.',
    opcoes: [
      'Porque a Libras possui gramática própria (como uso do espaço, classificadores e topicalização), e seguir palavra por palavra do português compromete o sentido visual.',
      'Porque a Libras não possui verbos nem formas de expressar tempo passado e futuro.',
      'Porque apenas professores de Língua Portuguesa podem utilizar sinais em sala de aula.',
      'Porque os sinais da Libras são idênticos aos gestos universais sem regras gramaticais.',
    ],
    correta: 0,
    explicacao:
      'Reconhecida pela Lei nº 10.436/2002, a Libras é uma língua completa com estrutura sintática própria. Trabalhá-la respeitando o espaço de sinalização e os classificadores favorece a aprendizagem real.',
  },
];

export const VISITOR_CURRICULUM_TOPICS: VisitorCurriculumSummary[] = [
  {
    id: 'sum-1',
    disciplina: 'Comunicação e Convivência',
    etapa: 'Fundamental I',
    temaResumo: 'Saudações, turnos de conversa e combinados no ambiente escolar',
    focoLibras: 'Contato visual, sinais compostos e referenciação no espaço real',
    fontePrincipal: 'EducaRecife · TV INES (Educação I)',
  },
  {
    id: 'sum-2',
    disciplina: 'Português',
    etapa: 'Fundamental II / Médio',
    temaResumo: 'Datilologia de nomes, sinal pessoal e contraste sintático (L1/L2)',
    focoLibras: 'Estrutura Tópico-Comentário, negação simultânea e identidade surda',
    fontePrincipal: 'TV INES (Abecedário e Gramática I e II)',
  },
  {
    id: 'sum-3',
    disciplina: 'Matemática',
    etapa: 'Fundamental II',
    temaResumo: 'Frações, proporções e divisão visual de inteiro e partes',
    focoLibras: 'Disposição espacial das duas mãos e classificadores de quantidade',
    fontePrincipal: 'MathLibras (UFPel) · TV INES (Matemática)',
  },
  {
    id: 'sum-4',
    disciplina: 'Ciências',
    etapa: 'Fundamental II',
    temaResumo: 'Célula animal, organelas e processos de transporte pela membrana',
    focoLibras: 'Classificadores descritivos simultâneos de forma e fluxo',
    fontePrincipal: 'IFSC Câmpus Palhoça Bilíngue · Cecierj',
  },
  {
    id: 'sum-5',
    disciplina: 'História e Geografia',
    etapa: 'Fundamental II / Médio',
    temaResumo: 'Marcos da educação de surdos (INES, Lei 10.436) e regiões do Brasil',
    focoLibras: 'Linha do tempo corporal (passado/presente/futuro) e variação regional',
    fontePrincipal: 'TV INES (História do Surdo) · Aldemir e Roseane Lima',
  },
  {
    id: 'sum-6',
    disciplina: 'Artes, Filosofia e Sociologia',
    etapa: 'Ensino Médio',
    temaResumo: 'Cultura surda, poesia visual e perspectiva socioantropológica',
    focoLibras: 'Ritmo visual, simetria e expressões não-manuais poéticas',
    fontePrincipal: 'Hand Talk · TV INES (Literatura Brasileira)',
  },
];

export const CONTENT_SOURCES_CATALOG: SourceReferenceItem[] = [
  {
    id: 'src-lei-10436',
    categoria: 'Legislação',
    titulo: 'Lei nº 10.436, de 24 de abril de 2002',
    autorOuOrgao: 'Presidência da República — Planalto',
    descricao:
      'Reconhece a Língua Brasileira de Sinais (Libras) como meio legal de comunicação e expressão oriundo de comunidades de pessoas surdas do Brasil.',
    usoNoApp: 'Base jurídica da proposta bilíngue e dos marcos históricos abordados em História.',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/2002/l10436.htm',
  },
  {
    id: 'src-decreto-5626',
    categoria: 'Legislação',
    titulo: 'Decreto nº 5.626, de 22 de dezembro de 2005',
    autorOuOrgao: 'Presidência da República — Planalto',
    descricao:
      'Regulamenta a Lei nº 10.436/2002, estabelecendo diretrizes para formação docente, inclusão da Libras na educação e direito à educação bilíngue.',
    usoNoApp: 'Fundamenta a separação entre Libras (L1) e Português escrito (L2) nos roteiros.',
    url: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2005/decreto/d5626.htm',
  },
  {
    id: 'src-lei-14191',
    categoria: 'Legislação',
    titulo: 'Lei nº 14.191, de 3 de agosto de 2021 (LDB Bilíngue)',
    autorOuOrgao: 'Presidência da República — Planalto',
    descricao:
      'Altera a Lei de Diretrizes e Bases da Educação Nacional para dispor sobre a modalidade de educação bilíngue de surdos.',
    usoNoApp: 'Contextualiza o uso transversal da Libras nas escolas públicas e privadas.',
    url: 'https://www.planalto.gov.br/ccivil_03/_ato2019-2022/2021/lei/l14191.htm',
  },
  {
    id: 'src-incluir-sinais',
    categoria: 'Acervo Audiovisual',
    titulo: 'Incluir Tecnologia — Vídeos de Referência dos Sinais em Libras e Alfabeto Manual (A–Z)',
    autorOuOrgao: 'Incluir Tecnologia (@incluirtecnologia)',
    descricao:
      'Vídeos demonstrativos frame a frame utilizados como referência direta para a postura das mãos, pontos de articulação, movimentos e expressões dos sinais em Libras e da datilologia (A–Z) na plataforma.',
    usoNoApp:
      'Base visual direta dos 9 sinais práticos modelados em 3D (Bom dia, Boa tarde, Boa noite, Desculpa, Tudo bem?, Obrigado(a), Por favor, Escola/Estudar e Ajuda/Ajudar) e das 26 letras do Alfabeto Manual.',
    url: 'https://www.youtube.com/@incluirtecnologia',
    videosReferencia: SIGN_PRACTICE_ITEMS.flatMap((sign) =>
      sign.videoApoio
        ? [
            {
              sinalOuTema: sign.sinalNome,
              url: sign.videoApoio.url,
            },
          ]
        : []
    ),
    alfabetoVideos: LIBRAS_ALPHABET_ENTRIES.flatMap((entry) =>
      entry.item.videoApoio
        ? [
            {
              letra: entry.letter,
              titulo: entry.item.videoApoio.titulo,
              url: entry.item.videoApoio.url,
            },
          ]
        : []
    ),
  },
  {
    id: 'src-tv-ines',
    categoria: 'Acervo Audiovisual',
    titulo: 'TV INES — Série "A Vida em Libras" e Curso Básico / Abecedário',
    autorOuOrgao: 'Instituto Nacional de Educação de Surdos (INES)',
    descricao:
      'Acervo público nacional de referência com aulas de gramática da Libras, alfabeto manual, educação, matemática, literatura e história do surdo.',
    usoNoApp:
      'Videoaulas integradas às disciplinas de Apresentações, Ambiente Escolar, Português, Matemática, História e Artes.',
    url: 'https://www.youtube.com/@TVINES',
    videosReferencia: pickLibraryVideoRefs([
      'nSuysTxvGJA',
      '_j-gkWhJs7w',
      'Y_SiGWPqH9o',
      'GLsORSmyqiY',
      'ZDKIGpKWhQQ',
      '8_cnbg_SUwE',
      'kcVHHBQh7hM',
      'RnjF9VEy7jw',
    ]),
  },
  {
    id: 'src-mathlibras',
    categoria: 'Acervo Audiovisual',
    titulo: 'MathLibras — Videoaulas Bilíngues de Matemática em Libras',
    autorOuOrgao: 'Universidade Federal de Pelotas (UFPel)',
    descricao:
      'Projeto acadêmico de extensão e pesquisa que produz objetos educacionais digitais bilíngues (Libras/Português) para o ensino de Matemática.',
    usoNoApp: 'Videoaula de apoio e base visual do módulo de frações e proporções espaciais.',
    url: 'https://www.youtube.com/watch?v=UPp4JeiDJls',
    videosReferencia: pickLibraryVideoRefs(['UPp4JeiDJls']),
  },
  {
    id: 'src-ifsc-cecierj',
    categoria: 'Acervo Audiovisual',
    titulo: 'IFSC Câmpus Palhoça Bilíngue & Pré-Vestibular Social Cecierj',
    autorOuOrgao: 'IFSC / Fundação CECIERJ',
    descricao:
      'Materiais bilíngues voltados ao vocabulário científico de Biologia e organização celular com sinalização clara e esquemas gráficos.',
    usoNoApp: 'Apoio audiovisual ao plano modelo "A Célula como Sistema Visual" em Ciências.',
    url: 'https://www.youtube.com/watch?v=lEXb5bva3eg',
    videosReferencia: pickLibraryVideoRefs(['lEXb5bva3eg', '1wAJXgetOzw'], true),
  },
  {
    id: 'src-educarecife-handtalk',
    categoria: 'Acervo Audiovisual',
    titulo: 'EducaRecife, Neto Libras, Hand Talk e Aldemir & Roseane Lima',
    autorOuOrgao: 'Redes públicas e produtores educacionais de Libras',
    descricao:
      'Videoaulas de saudações cotidianas em contexto escolar, geografia do território brasileiro e poesia visual surda utilizadas nos módulos temáticos.',
    usoNoApp:
      'Apoio audiovisual aos roteiros de acolhida escolar, variação regional e cultura surda.',
    url: 'https://www.youtube.com/watch?v=R5ey_vJOrm0',
    videosReferencia: pickLibraryVideoRefs(
      ['R5ey_vJOrm0', 't4h8M9FX0YA', 'a4kRR5QowuQ', 'jyTobbA52qA'],
      true
    ),
  },
  {
    id: 'src-dicionario-ines',
    categoria: 'Base Linguística',
    titulo: 'Dicionário da Língua Brasileira de Sinais & Glossário Letras-Libras',
    autorOuOrgao: 'INES / Acessibilidade Brasil / UFSC',
    descricao:
      'Repositórios terminológicos e estudos linguísticos descritivos sobre os cinco parâmetros fonológicos da Libras (CM, PA, M, Or, ENM), classificadores e direcionalidade.',
    usoNoApp:
      'Referência para a descrição detalhada das configurações de mão e etapas de movimento de cada sinal.',
    url: 'https://www.ines.gov.br/',
  },
  {
    id: 'src-bibliografia',
    categoria: 'Base Linguística',
    titulo: 'Estudos Linguísticos da Libras e Educação Bilíngue',
    autorOuOrgao: 'Quadros & Karnopp (2004); Capovilla et al. (Dicionário Trilíngue)',
    descricao:
      'Literatura de referência sobre estrutura sintática tópico-comentário, aquisição da linguagem e oposição ao decalque do português sinalizado.',
    usoNoApp:
      'Fundamenta os princípios linguísticos e as explicações pedagógicas do quiz e da biblioteca.',
  },
  {
    id: 'src-governanca',
    categoria: 'Governança de Dados',
    titulo: 'Modelo de Dados Firebase e Proteção de Menores (LGPD / ECA)',
    autorOuOrgao: 'Arquitetura EntreSinais',
    descricao:
      'Separação estrita entre contas designadas pelo Gestor Escolar, liberação prévia de planos pelo Professor e indicadores agregados por turma (sem coleta de notas individuais de estudantes).',
    usoNoApp:
      'Garante que estudantes não acessem avaliações nem planos docentes antes da autorização em sala.',
  },
];
