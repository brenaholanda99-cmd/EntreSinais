import type { SignPracticeItem } from '../types/entresinais';

export interface AlphabetEntry {
  letter: string;
  id: string;
  hasMotion: boolean;
  handshapeTip: string;
  orientationTip: string;
  movementTip: string;
  confusionAlert?: string;
  item: SignPracticeItem;
}

const INCLUIR_ALPHABET_VIDEO_IDS: Record<string, string> = {
  A: 'JSBlCLlnOjg',
  B: 'gQUFF0w_4WA',
  C: 'nf9gBzoUI68',
  D: 'W6G5_iJHO4s',
  E: 'yS-PGhIp9wc',
  F: 'ngG5Eih07GM',
  G: '142vjBvDT2Y',
  H: 'GmCu1WWKzXk',
  I: 'HsF0pWCZKWo',
  J: 'I2vSibIAsIE',
  K: '-V1yQb33b9U',
  L: 'TNEXn3RZc0Q',
  M: 'bNGIXsnO-50',
  N: 'uF0WXavrbls',
  O: 'ZqfjkUtm-Iw',
  P: 'rRCsZEcLPIE',
  Q: 'cKDMYrdBRlU',
  R: 'q2whkbF6X6Y',
  S: 'nS2N9qI_suk',
  T: 'x4AaudNl5j4',
  U: '3sEaKyyhsc8',
  V: '67JmKU7F4cw',
  W: 'dlcVqCTnfIQ',
  X: 'hJ3msynk9Lw',
  Y: 'kYzoiKyrssk',
  Z: '2kyw0EPb0HU',
};

const RAW_ALPHABET: {
  letter: string;
  hasMotion: boolean;
  handshapeTip: string;
  orientationTip: string;
  movementTip: string;
  confusionAlert?: string;
  distratores: string[];
}[] = [
  {
    letter: 'A',
    hasMotion: false,
    handshapeTip: '4 dedos totalmente fechados na palma e polegar erguido ao lado do indicador.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático (sem movimento), firme na altura do ombro.',
    confusionAlert: 'Diferencie de S: no A o polegar fica ao lado; no S ele cruza na frente dos dedos.',
    distratores: ['Letra S', 'Letra E', 'Letra O'],
  },
  {
    letter: 'B',
    hasMotion: false,
    handshapeTip: '4 dedos estendidos juntos para cima; polegar dobrado sobre a palma.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático na altura do ombro.',
    distratores: ['Letra U', 'Letra V', 'Letra D'],
  },
  {
    letter: 'C',
    hasMotion: false,
    handshapeTip: 'Todos os dedos curvados juntos em arco formando a letra C com o polegar.',
    orientationTip: 'Abertura do C voltada para a esquerda (perfil visível ao observador).',
    movementTip: 'Estático, mantendo o vão circular aberto.',
    distratores: ['Letra O', 'Letra E', 'Letra G'],
  },
  {
    letter: 'D',
    hasMotion: false,
    handshapeTip: 'Indicador estendido reto para cima; polegar unido às pontas dos outros 3 dedos.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático (também é a base da 2ª etapa do sinal de DIA).',
    confusionAlert: 'Diferencie de G: no D o polegar fecha círculo com médio/anelar/mínimo; no G os 3 dedos fecham na palma.',
    distratores: ['Letra G', 'Letra L', 'Letra I'],
  },
  {
    letter: 'E',
    hasMotion: false,
    handshapeTip: '4 dedos arqueados em garra com as pontas acima do polegar dobrado à frente.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    distratores: ['Letra A', 'Letra S', 'Letra C'],
  },
  {
    letter: 'F',
    hasMotion: false,
    handshapeTip: 'Indicador dobrado à frente com o polegar encostado do LADO DE FORA; médio, anelar e mínimo estendidos.',
    orientationTip: 'Palma voltada para frente/leve diagonal para mostrar o polegar externo.',
    movementTip: 'Estático.',
    confusionAlert: 'Atenção clássica em Libras: no F o polegar fica do lado de FORA do indicador; no T ele fica POR DENTRO.',
    distratores: ['Letra T', 'Letra W', 'Letra B'],
  },
  {
    letter: 'G',
    hasMotion: false,
    handshapeTip: 'Indicador estendido para cima e polegar paralelo ao lado; demais dedos fechados na palma.',
    orientationTip: 'Palma levemente virada para dentro/frente.',
    movementTip: 'Estático.',
    distratores: ['Letra D', 'Letra Q', 'Letra L'],
  },
  {
    letter: 'H',
    hasMotion: true,
    handshapeTip: 'Indicador reto, médio inclinado e polegar encaixado entre eles (mesma base de K/P).',
    orientationTip: 'Começa palma para frente e gira o punho 180° para dentro/trás.',
    movementTip: 'Com movimento: rotação contínua do punho para dentro.',
    confusionAlert: 'H, K e P compartilham a configuração dos dedos e se diferenciam pelo movimento/orientação.',
    distratores: ['Letra K', 'Letra P', 'Letra V'],
  },
  {
    letter: 'I',
    hasMotion: false,
    handshapeTip: 'Apenas o dedo mínimo estendido reto para cima; outros dedos fechados sob o polegar.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    distratores: ['Letra J', 'Letra Y', 'Letra L'],
  },
  {
    letter: 'J',
    hasMotion: true,
    handshapeTip: 'Mesma configuração da letra I (apenas dedo mínimo estendido).',
    orientationTip: 'Palma voltada para frente acompanhando a curva.',
    movementTip: 'Com movimento: desce e curva em gancho desenhando o formato da letra J no ar.',
    distratores: ['Letra I', 'Letra Z', 'Letra Y'],
  },
  {
    letter: 'K',
    hasMotion: true,
    handshapeTip: 'Indicador reto, médio inclinado à frente e polegar encostado entre os dois.',
    orientationTip: 'Palma para frente/lado.',
    movementTip: 'Com movimento: elevação firme e rápida da mão para cima.',
    distratores: ['Letra H', 'Letra P', 'Letra V'],
  },
  {
    letter: 'L',
    hasMotion: false,
    handshapeTip: 'Indicador reto para cima e polegar aberto horizontalmente em ângulo de 90°.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    distratores: ['Letra G', 'Letra D', 'Letra Y'],
  },
  {
    letter: 'M',
    hasMotion: false,
    handshapeTip: 'Três dedos (indicador, médio e anelar) estendidos juntos para BAIXO; mínimo e polegar recolhidos.',
    orientationTip: 'Dorso voltado para o observador, pontas apontando para baixo.',
    movementTip: 'Estático (3 pontas para baixo = 3 pernas do M).',
    confusionAlert: 'Em Libras, M tem 3 dedos para baixo e N tem 2 dedos para baixo.',
    distratores: ['Letra N', 'Letra W', 'Letra U'],
  },
  {
    letter: 'N',
    hasMotion: false,
    handshapeTip: 'Dois dedos (indicador e médio) estendidos juntos para BAIXO; anelar, mínimo e polegar recolhidos.',
    orientationTip: 'Dorso voltado para o observador, pontas apontando para baixo.',
    movementTip: 'Estático (2 pontas para baixo = 2 pernas do N).',
    distratores: ['Letra M', 'Letra U', 'Letra Q'],
  },
  {
    letter: 'O',
    hasMotion: false,
    handshapeTip: 'Pontas dos 4 dedos unidas à ponta do polegar desenhando um círculo fechado.',
    orientationTip: 'Lateralizada levemente para deixar o círculo visível.',
    movementTip: 'Estático.',
    distratores: ['Letra C', 'Letra E', 'Letra A'],
  },
  {
    letter: 'P',
    hasMotion: false,
    handshapeTip: 'Mesma configuração de K (indicador reto, médio inclinado, polegar entre eles).',
    orientationTip: 'Mão deitada horizontalmente com dedos apontando para frente e palma para baixo/esquerda.',
    movementTip: 'Estático na posição horizontal.',
    distratores: ['Letra K', 'Letra H', 'Letra Q'],
  },
  {
    letter: 'Q',
    hasMotion: false,
    handshapeTip: 'Indicador e polegar estendidos juntos apontando para BAIXO (igual ao G invertido).',
    orientationTip: 'Dorso voltado para frente e indicador apontado para o chão.',
    movementTip: 'Estático.',
    distratores: ['Letra G', 'Letra N', 'Letra P'],
  },
  {
    letter: 'R',
    hasMotion: false,
    handshapeTip: 'Indicador cruzado sobre o dedo médio estendidos para cima; demais dedos fechados.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    distratores: ['Letra U', 'Letra V', 'Letra K'],
  },
  {
    letter: 'S',
    hasMotion: false,
    handshapeTip: 'Punho fechado com o polegar cruzado horizontalmente NA FRENTE dos dedos.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    distratores: ['Letra A', 'Letra E', 'Letra O'],
  },
  {
    letter: 'T',
    hasMotion: false,
    handshapeTip: 'Polegar encaixado POR DENTRO atrás do indicador dobrado; médio, anelar e mínimo estendidos.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    confusionAlert: 'Compare com F: no T o polegar fica escondido atrás do indicador; no F o polegar apoia do lado de fora.',
    distratores: ['Letra F', 'Letra W', 'Letra B'],
  },
  {
    letter: 'U',
    hasMotion: false,
    handshapeTip: 'Indicador e médio estendidos unidos lado a lado para cima.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    distratores: ['Letra V', 'Letra R', 'Letra N'],
  },
  {
    letter: 'V',
    hasMotion: false,
    handshapeTip: 'Indicador e médio estendidos separados em formato de V.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    distratores: ['Letra U', 'Letra W', 'Letra R'],
  },
  {
    letter: 'W',
    hasMotion: false,
    handshapeTip: 'Indicador, médio e anelar estendidos separados para cima; mínimo fechado sob o polegar.',
    orientationTip: 'Palma voltada para frente.',
    movementTip: 'Estático.',
    distratores: ['Letra V', 'Letra M', 'Letra F'],
  },
  {
    letter: 'X',
    hasMotion: true,
    handshapeTip: 'Indicador dobrado em gancho com os demais dedos fechados.',
    orientationTip: 'Palma levemente virada para a esquerda/frente.',
    movementTip: 'Com movimento: puxa a mão em gancho para trás em direção ao corpo.',
    distratores: ['Letra Z', 'Letra D', 'Letra G'],
  },
  {
    letter: 'Y',
    hasMotion: false,
    handshapeTip: 'Polegar e dedo mínimo estendidos para os lados; 3 dedos centrais fechados na palma.',
    orientationTip: 'Palma voltada para frente, com leve avanço suave.',
    movementTip: 'Estático ou com pequeno balanço/avanço na altura do ombro.',
    distratores: ['Letra I', 'Letra L', 'Letra J'],
  },
  {
    letter: 'Z',
    hasMotion: true,
    handshapeTip: 'Indicador estendido apontando para frente/cima com demais dedos fechados.',
    orientationTip: 'Palma para frente acompanhando o traçado.',
    movementTip: 'Com movimento: desenha o zigue-zague da letra Z no ar diante do ombro.',
    distratores: ['Letra J', 'Letra X', 'Letra G'],
  },
];

export const LIBRAS_ALPHABET_ENTRIES: AlphabetEntry[] = RAW_ALPHABET.map((entry) => {
  const id = `alpha-${entry.letter}`;
  const fullName = `Letra ${entry.letter}`;
  return {
    letter: entry.letter,
    id,
    hasMotion: entry.hasMotion,
    handshapeTip: entry.handshapeTip,
    orientationTip: entry.orientationTip,
    movementTip: entry.movementTip,
    confusionAlert: entry.confusionAlert,
    item: {
      id,
      sinalNome: fullName,
      categoria: 'Alfabeto Manual (Datilologia)',
      etapa: 'Fundamental I',
      isSinalComposto: false,
      etapasMovimento: [
        {
          labelSemSpoiler: entry.hasMotion
            ? 'Datilologia · Letra com movimento característico'
            : 'Datilologia · Configuração estática na altura do ombro',
          labelCompleta: entry.hasMotion
            ? `${fullName} · Configuração e Movimento`
            : `${fullName} · Configuração na altura do ombro`,
          descricao: `${entry.handshapeTip} ${entry.movementTip}`,
        },
      ],
      imagemUrl: '/src/assets/images/sinal_bom_dia_1796723572451.jpg',
      imagemAlt: `Demonstração 3D em Libras da ${fullName}: ${entry.handshapeTip}`,
      configuracaoMao: entry.handshapeTip,
      pontoArticulacao: 'Espaço neutro à frente e na altura do ombro direito (datilologia estável).',
      movimento: `${entry.orientationTip} ${entry.movementTip}`,
      expressaoNaoManual: 'Olhar direcionado e expressão facial neutra durante a soletração.',
      contextoUso: entry.confusionAlert
        ? `${entry.confusionAlert} Usada na soletração de nomes próprios, siglas e palavras sem sinal específico.`
        : 'Usada na soletração de nomes próprios, siglas e empréstimos linguísticos mantendo o braço firme na altura do ombro.',
      distratores: entry.distratores,
      videoApoio: {
        id: INCLUIR_ALPHABET_VIDEO_IDS[entry.letter] || 'JSBlCLlnOjg',
        titulo: `Libras - ${entry.letter}`,
        canal: 'Incluir Tecnologia',
        url: `https://www.youtube.com/watch?v=${
          INCLUIR_ALPHABET_VIDEO_IDS[entry.letter] || 'JSBlCLlnOjg'
        }`,
        dicaAplicacao: `Videoaula oficial da letra ${entry.letter} no canal Incluir Tecnologia (@incluirtecnologia) para comparar a posição exata dos dedos.`,
      },
    },
  };
});
