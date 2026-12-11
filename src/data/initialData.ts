import type {
  AppState,
  LessonPlan,
  LibraryItem,
  QuizQuestion,
  SchoolState,
  SignPracticeItem,
} from '../types/entresinais';

export const BIBLIOTECA_INICIAL: LibraryItem[] = [
  {
    id: 'lib-1',
    titulo: 'Cumprimentos e turnos de conversa na chegada à escola',
    categoria: 'Saudações',
    disciplina: 'Comunicação e Convivência',
    etapa: 'Fundamental I',
    nivel: 'Introdutório',
    contexto:
      'Acolhida na entrada da escola ou início da aula, estabelecendo contato visual antes de iniciar a sinalização.',
    gramaticaLibras:
      'Na Libras, iniciar conversa exige atenção visual (tocar levemente no ombro, acenar no campo visual ou piscar a luz em sala). Saudações como BOM-DIA ou BOA-TARDE unem configuração de mão e expressão facial acolhedora, sem depender de preposições do português.',
    praticaAula:
      'Organizar um círculo visual de 5 minutos no início da semana para que todos cumprimentem colegas com contato visual e expressões não-manuais adequadas.',
    roteiroProjecao: [
      '1. Antes de sinalizar, estabeleça contato visual com o interlocutor.',
      '2. Pratique BOM-DIA em dois tempos: BOM (pinça fechada junto à boca/queixo abrindo para frente) + DIA (letra D cruzando da esquerda do peito até o lado direito), sem usar a letra B no início.',
      '3. Pergunte TUDO-BEM? combinando BOM + polegar positivo com elevação/franzimento de sobrancelhas (marcação não-manual interrogativa).',
    ],
    videos: [
      {
        id: '0Blw0JGc59I',
        titulo: 'Libras - Bom dia',
        canal: 'Incluir Tecnologia',
        url: 'https://www.youtube.com/watch?v=0Blw0JGc59I',
        dicaAplicacao:
          'Referência direta da execução correta de BOM + DIA: a mão inicia fechada com pontas dos dedos unidas junto à boca/queixo abrindo para frente (BOM), seguida da configuração em D (DIA).',
      },
      {
        id: 'R5ey_vJOrm0',
        titulo: 'Saudações e Cumprimentos em Libras',
        canal: 'EducaRecife',
        url: 'https://www.youtube.com/watch?v=R5ey_vJOrm0',
        dicaAplicacao:
          'Assista aos primeiros 2 minutos antes da aula para observar as expressões faciais de cortesia e repita junto com a turma no acolhimento inicial.',
      },
      {
        id: 't4h8M9FX0YA',
        titulo: 'Aprenda Cumprimentos Mais Usados em Libras + Atividade Prática',
        canal: 'Neto Libras',
        url: 'https://www.youtube.com/watch?v=t4h8M9FX0YA',
        dicaAplicacao:
          'Use o trecho de atividade prática em frase para que professores iniciantes conduzam uma rodada em duplas.',
      },
    ],
  },
  {
    id: 'lib-2',
    titulo: 'Apresentação pessoal, nome em datilologia e sinal pessoal',
    categoria: 'Apresentações',
    disciplina: 'Português / Acolhimento',
    etapa: 'Fundamental II',
    nivel: 'Introdutório',
    contexto:
      'Apresentação entre estudantes e professores em início de semestre ou recepção de novos colegas.',
    gramaticaLibras:
      "Em Libras, o 'sinal pessoal' identifica o sujeito na comunidade surda (batizado por pessoas surdas) a partir de características físicas ou traços marcantes. O nome próprio é soletrado em datilologia apenas na primeira apresentação. A estrutura típica é MEU NOME [datilologia] / MEU SINAL [sinal], sem uso de verbo de ligação 'ser'.",
    praticaAula:
      'Discutir o respeito cultural ao sinal pessoal (explicar por que não se cria o próprio sinal isoladamente) e praticar a datilologia pausada e legível na altura do ombro.',
    roteiroProjecao: [
      '1. Datilologia: mantenha a mão firme na altura do ombro, sem pular a cada letra.',
      '2. Estrutura em Libras: EU NOME [soletração] / VOCÊ NOME QUAL? (expressão interrogativa no final).',
      '3. Roda de debate: qual a importância do sinal pessoal na identidade surda?',
    ],
    videos: [
      {
        id: 'nSuysTxvGJA',
        titulo: '01 - Abecedário — Aula de Libras TV INES',
        canal: 'TV INES',
        url: 'https://www.youtube.com/watch?v=nSuysTxvGJA',
        dicaAplicacao:
          'Pause a cada grupo de 5 letras para que a turma observe a posição exata dos dedos e pratique a soletração do próprio nome.',
      },
      {
        id: '_j-gkWhJs7w',
        titulo: 'Curso Básico de Libras — INES',
        canal: 'INES / Acervo Educacional',
        url: 'https://www.youtube.com/watch?v=_j-gkWhJs7w',
        dicaAplicacao:
          'Material de apoio completo para o docente revisar posturas e ritmo de apresentação antes de mediar a dinâmica em sala.',
      },
    ],
  },
  {
    id: 'lib-3',
    titulo: 'Orientação e combinados no ambiente escolar',
    categoria: 'Ambiente Escolar',
    disciplina: 'Convivência / Todas as disciplinas',
    etapa: 'Fundamental I',
    nivel: 'Introdutório',
    contexto:
      'Localização de biblioteca, secretaria, laboratório, refeitório e combinados visuais de sala de aula.',
    gramaticaLibras:
      'Usa fortemente o espaço real ou sub-rogado: aponta-se ou direciona-se o movimento para o lado onde o espaço realmente está na escola (referenciação espacial), combinando substantivos compostos (ex.: SALA + LIVRO para biblioteca).',
    praticaAula:
      'Criar com a turma um mapa visual bilíngue da escola (Português + referência de sinais e direções espaciais).',
    roteiroProjecao: [
      '1. Identifique espaços essenciais: SALA-DE-AULA, BIBLIOTECA, REFEITÓRIO, BANHEIRO.',
      '2. Use a direcionalidade espacial para indicar perto, longe e à direita ou esquerda.',
      '3. Desafio em duplas: guiar um colega até um setor da escola usando apenas referências visuais.',
    ],
    videos: [
      {
        id: 'Y_SiGWPqH9o',
        titulo: 'A Vida em Libras — Educação I',
        canal: 'TV INES',
        url: 'https://www.youtube.com/watch?v=Y_SiGWPqH9o',
        dicaAplicacao:
          'Exiba o episódio em sala para apresentar os sinais dos espaços e objetos escolares, pausando para apontar a direção real de cada ambiente na sua escola.',
      },
    ],
  },
  {
    id: 'lib-4',
    titulo: 'Gêneros textuais, leitura visual e contraste sintático',
    categoria: 'Português',
    disciplina: 'Português',
    etapa: 'Ensino Médio',
    nivel: 'Aprofundamento',
    contexto:
      'Análise de textos narrativos e argumentativos para compreender que Libras (L1 de muitos surdos) e Português escrito (L2) têm ordens sintáticas distintas.',
    gramaticaLibras:
      'Enquanto o Português segue predominantemente a ordem SVO (Sujeito-Verbo-Objeto) com conectivos e flexões verbais por sufixo, a Libras utiliza com frequência topicalização (Tópico-Comentário), verbos direcionais que concordam no espaço e negação marcada por movimento de cabeça simultâneo.',
    praticaAula:
      'Comparar uma notícia curta em português escrito com a organização tópica em Libras (Tempo/Lugar -> Sujeito/Tópico -> Ação/Comentário), evitando o decalque palavra por palavra.',
    roteiroProjecao: [
      '1. Leia o parágrafo base da notícia em Português.',
      '2. Identifique: ONDE? QUANDO? QUEM? O QUE FEZ?',
      '3. Reorganize a cena no espaço visual antes de sinalizar (Tópico primeiro, Comentário depois).',
    ],
    videos: [
      {
        id: 'GLsORSmyqiY',
        titulo: 'A Vida em Libras — Gramática I',
        canal: 'TV INES',
        url: 'https://www.youtube.com/watch?v=GLsORSmyqiY',
        dicaAplicacao:
          'Ideal para docentes de Língua Portuguesa que ainda não dominam Libras: o vídeo explica com exemplos visuais a estrutura gramatical sem tradução literal.',
      },
      {
        id: 'ZDKIGpKWhQQ',
        titulo: 'A Vida em Libras — Gramática II',
        canal: 'TV INES',
        url: 'https://www.youtube.com/watch?v=ZDKIGpKWhQQ',
        dicaAplicacao:
          'Complemente a aula comparando como a construção de frases muda entre Português escrito e Libras.',
      },
    ],
  },
  {
    id: 'lib-5',
    titulo: 'Frações, proporções e uso espacial das mãos',
    categoria: 'Matemática',
    disciplina: 'Matemática',
    etapa: 'Fundamental II',
    nivel: 'Intermediário',
    contexto:
      'Explicação de parte/todo, numerador/denominador e comparação de quantidades em problemas do cotidiano.',
    gramaticaLibras:
      "Em vez de sinalizar números isolados com a palavra 'sobre', utilizam-se a disposição vertical/espacial das duas mãos (mão de apoio indicando o todo e mão dominante indicando as partes) e classificadores de divisão de área (círculo ou barra dividida no espaço).",
    praticaAula:
      'Resolver problemas de divisão de alimentos ou tempo usando o espaço neutro à frente do corpo para representar o inteiro e suas partições.',
    roteiroProjecao: [
      '1. Represente o inteiro (barra ou círculo) no espaço à sua frente.',
      '2. Divida visualmente em partes iguais (denominador) e destaque as partes tomadas (numerador).',
      '3. Compare 1/2 e 1/4 visualmente no espaço antes de registrar no caderno.',
    ],
    videos: [
      {
        id: 'UPp4JeiDJls',
        titulo: 'Fração — Ideias iniciais em Libras (Legendado)',
        canal: 'MathLibras — UFPel',
        url: 'https://www.youtube.com/watch?v=UPp4JeiDJls',
        dicaAplicacao:
          'Videoaula bilíngue com legenda em português e apoio visual de figuras divididas; ótima para o professor projetar e pausar durante a resolução de exercícios.',
      },
      {
        id: '8_cnbg_SUwE',
        titulo: 'A Vida em Libras — Matemática',
        canal: 'TV INES',
        url: 'https://www.youtube.com/watch?v=8_cnbg_SUwE',
        dicaAplicacao:
          'Ajuda o docente a familiarizar-se com sinais das operações matemáticas básicas no cotidiano escolar.',
      },
    ],
  },
  {
    id: 'lib-6',
    titulo: 'Célula, ecossistemas e processos em Ciências',
    categoria: 'Ciências',
    disciplina: 'Ciências',
    etapa: 'Fundamental II',
    nivel: 'Intermediário',
    contexto: 'Aula de Biologia/Ciências sobre funcionamento celular ou cadeia alimentar.',
    gramaticaLibras:
      'Classificadores descritivos permitem mostrar membrana, núcleo e entrada/saída de substâncias simultaneamente — recurso altamente icônico e conceitual da Libras que facilita o raciocínio científico sem depender de tradução literal.',
    praticaAula:
      'Construir modelos visuais com as mãos representando o transporte pela membrana celular e associar ao termo científico escrito no quadro.',
    roteiroProjecao: [
      '1. Observe a imagem da célula e destaque três estruturas: membrana, citoplasma e núcleo.',
      '2. Use classificadores espaciais para representar envolver, entrar e proteger.',
      '3. Conecte a explicação visual ao registro escrito dos conceitos.',
    ],
    videos: [
      {
        id: 'lEXb5bva3eg',
        titulo: 'Biologia — Célula Animal em Libras',
        canal: 'IFSC Câmpus Palhoça Bilíngue',
        url: 'https://www.youtube.com/watch?v=lEXb5bva3eg',
        dicaAplicacao:
          'Use este vídeo bilíngue do IFSC como guia visual em sala: ele apresenta as organelas com sinalização clara e esquemas gráficos.',
      },
      {
        id: '1wAJXgetOzw',
        titulo: 'Em Libras — Biologia: Núcleo e Divisão Celular',
        canal: 'Pré-Vestibular Social Cecierj',
        url: 'https://www.youtube.com/watch?v=1wAJXgetOzw',
        dicaAplicacao:
          'Excelente aprofundamento para turmas do 9º ano e Ensino Médio, facilitando a introdução ao vocabulário científico.',
      },
    ],
  },
  {
    id: 'lib-7',
    titulo: 'Linha do tempo, cidadania e marcos históricos',
    categoria: 'História',
    disciplina: 'História',
    etapa: 'Ensino Médio',
    nivel: 'Intermediário',
    contexto:
      'Estudo de movimentos sociais, conquistas de direitos no Brasil e a história da educação de surdos (como o Congresso de Milão de 1880 e a Lei da Libras de 2002).',
    gramaticaLibras:
      'A marcação temporal em Libras usa a linha imaginária do tempo em relação ao corpo: passado atrás do ombro, presente próximo ao corpo, futuro à frente. Advérbios de tempo costumam aparecer no início da sentença para situar todo o discurso.',
    praticaAula:
      'Inserir os marcos da comunidade surda na linha do tempo da cidadania brasileira, praticando a marcação temporal no início das frases.',
    roteiroProjecao: [
      '1. Linha do tempo corporal: PASSADO (atrás), AGORA (centro), FUTURO (à frente).',
      '2. Marco: 1857 (Fundação do INES) -> 1880 (Congresso de Milão) -> 2002 (Lei 10.436).',
      '3. Debate: por que o reconhecimento linguístico é uma pauta de direitos humanos?',
    ],
    videos: [
      {
        id: 'kcVHHBQh7hM',
        titulo: 'A Vida em Libras — História do Surdo',
        canal: 'TV INES',
        url: 'https://www.youtube.com/watch?v=kcVHHBQh7hM',
        dicaAplicacao:
          'Exiba em sala com legendas ativadas para contextualizar a história do INES e da educação de surdos antes do debate sobre cidadania.',
      },
    ],
  },
  {
    id: 'lib-8',
    titulo: 'Regiões do Brasil, relevo e variação linguística na Libras',
    categoria: 'Geografia',
    disciplina: 'Geografia',
    etapa: 'Fundamental II',
    nivel: 'Intermediário',
    contexto:
      'Estudo das regiões brasileiras articulado à diversidade regional da própria Libras.',
    gramaticaLibras:
      'Assim como o português possui sotaques e regionalismos, a Libras apresenta variação lexical entre estados (ex.: sinais diferentes para cores, alimentos ou meses em SP, RJ, PE, RS, PA), mantendo sua unidade gramatical.',
    praticaAula:
      'Relacionar o mapa das cinco macrorregiões do Brasil à valorização das variações regionais da Libras, combatendo preconceitos linguísticos.',
    roteiroProjecao: [
      '1. Localize no mapa as cinco regiões do Brasil usando pontos de referência espaciais.',
      '2. Entenda o conceito de variação regional: diferente não significa errado.',
      '3. Pesquise sinais locais da sua cidade ou estado com professores e intérpretes da rede.',
    ],
    videos: [
      {
        id: 'a4kRR5QowuQ',
        titulo: 'Aula de Geografia — Território Brasileiro e suas Regiões (Libras/Português)',
        canal: 'Aldemir e Roseane Lima',
        url: 'https://www.youtube.com/watch?v=a4kRR5QowuQ',
        dicaAplicacao:
          'Assista previamente para visualizar como os pontos cardeais e as macrorregiões são situados no espaço em frente ao corpo.',
      },
    ],
  },
  {
    id: 'lib-9',
    titulo: 'Cultura Surda, Arte Visual e Pedagogia Surda',
    categoria: 'Cultura e Identidade Surda',
    disciplina: 'Artes / Filosofia / Sociologia',
    etapa: 'Ensino Médio',
    nivel: 'Aprofundamento',
    contexto:
      'Compreensão da surdez sob a perspectiva socioantropológica (diferença cultural e linguística) em oposição ao modelo clínico-patológico.',
    gramaticaLibras:
      'A literatura e poesia em Libras exploram ritmo visual, simetria das mãos, configuração de mão recorrente (como poesia com uma única configuração) e expressões faciais poéticas — impossíveis de reproduzir em português sinalizado.',
    praticaAula:
      "Analisar o conceito de 'experiência visual' e propor que estudantes observem como a comunicação visual transforma a convivência escolar.",
    roteiroProjecao: [
      '1. Diferença entre visão clínico-patológica (foco na falta) e socioantropológica (identidade e língua).',
      '2. O que é experiência visual na cultura surda?',
      '3. Proposta em grupo: tornar um evento da escola 100% acessível visualmente.',
    ],
    videos: [
      {
        id: 'jyTobbA52qA',
        titulo: 'Poesia em Libras — Comunicação e Comunidade Surda',
        canal: 'Hand Talk',
        url: 'https://www.youtube.com/watch?v=jyTobbA52qA',
        dicaAplicacao:
          'Mesmo sem fluência em Libras, projete a poesia visual para que os estudantes percebam o ritmo corporal, simetria e expressividade artística da língua.',
      },
      {
        id: 'RnjF9VEy7jw',
        titulo: 'A Vida em Libras — Literatura Brasileira',
        canal: 'TV INES',
        url: 'https://www.youtube.com/watch?v=RnjF9VEy7jw',
        dicaAplicacao:
          'Útil para articular literatura, artes visuais e acessibilidade cultural no Ensino Médio.',
      },
    ],
  },
];

export const PLANOS_INICIAIS: LessonPlan[] = [
  {
    id: 'plano-1',
    titulo: 'A Célula como Sistema Visual',
    disciplina: 'Ciências',
    etapa: 'Fundamental II',
    serie: '7º ano',
    tema: 'Organização celular e comunicação científica em Libras',
    objetivos:
      'Compreender as partes básicas da célula (membrana, citoplasma e núcleo) utilizando classificadores espaciais da Libras para representar funções celulares, evitando tradução literal.',
    roteiro:
      'Etapa 1 (10 min): Apresentação visual do esquema celular e exibição do vídeo do IFSC no projetor.\nEtapa 2 (15 min): Demonstração de classificadores de fronteira (membrana) e fluxo de substâncias.\nEtapa 3 (15 min): Duplas explicam a função de uma organela sem usar oralidade, explorando o espaço de sinalização.\nEtapa 4 (10 min): Síntese escrita no caderno conectando os conceitos.',
    recursoId: 'lib-6',
    criadoEm: 'Exemplo do sistema',
    liberadaParaAlunos: true,
    autorizadoPor: 'Modelo inicial',
  },
  {
    id: 'plano-2',
    titulo: 'Cidadania e Marcos da Comunidade Surda no Brasil',
    disciplina: 'História',
    etapa: 'Ensino Médio',
    serie: '2ª série',
    tema: 'Direitos linguísticos, Lei nº 10.436/2002 e linha do tempo espacial',
    objetivos:
      'Analisar a trajetória histórica da educação de surdos no Brasil e praticar a marcação temporal no início da sentença em Libras.',
    roteiro:
      'Etapa 1 (10 min): Situar passado, presente e futuro no eixo temporal corporal.\nEtapa 2 (20 min): Exibição comentada do vídeo "História do Surdo" (TV INES) e leitura dos marcos (1857 INES, 1880 Congresso de Milão, 2002 Lei da Libras).\nEtapa 3 (20 min): Roda de discussão sobre acessibilidade linguística na própria escola.',
    recursoId: 'lib-7',
    criadoEm: 'Exemplo do sistema',
    liberadaParaAlunos: false,
    autorizadoPor: '',
  },
];

export const QUIZZES: QuizQuestion[] = [
  {
    id: 'q1',
    recursoId: 'lib-1',
    atividadeTitulo: BIBLIOTECA_INICIAL[0].titulo,
    etapa: 'Fundamental I',
    disciplina: 'Saudações',
    contextoVideo:
      'Nos vídeos "Libras - Bom dia" (Incluir Tecnologia) e "Saudações e Cumprimentos em Libras" (EducaRecife), observe o contato visual, a abertura da mão em BOM seguida da letra D em DIA e as expressões faciais do cumprimento.',
    pergunta:
      'Ao chegar à escola e iniciar uma conversa em Libras com um colega surdo que está olhando para o caderno, qual combinação de atitude e sinalização é adequada para cumprimentá-lo com "Bom dia, tudo bem?"?',
    dica: 'Lembre-se do primeiro passo antes de mover as mãos e da função das sobrancelhas em perguntas.',
    opcoes: [
      'Gritar o nome do colega e fazer o sinal de BOM-DIA rapidamente enquanto ele ainda olha para baixo.',
      'Entrar no campo visual ou tocar levemente no ombro, fazer BOM-DIA com expressão acolhedora e perguntar TUDO-BEM? usando marcação facial interrogativa.',
      'Soletrar letra por letra B-O-M-D-I-A nas costas do colega para chamar a atenção.',
      'Aguardar o sinal de entrada tocar e apenas acenar de longe sem estabelecer contato visual.',
    ],
    correta: 1,
    explicacao:
      'Como mostrado nas videoaulas de referência, a comunicação em Libras depende do campo visual. Estabelecer contato visual primeiro, sinalizar BOM (mão fechada na boca abrindo para frente) + DIA (letra D) e usar a expressão das sobrancelhas em TUDO-BEM? respeita a gramática da língua.',
    videoApoio: BIBLIOTECA_INICIAL[0].videos[0],
  },
  {
    id: 'q2',
    recursoId: 'lib-2',
    atividadeTitulo: BIBLIOTECA_INICIAL[1].titulo,
    etapa: 'Fundamental II',
    disciplina: 'Apresentações',
    contextoVideo:
      'Na aula "01 - Abecedário — TV INES", veja a posição estável da mão na altura do ombro durante a datilologia e como o nome próprio é apresentado.',
    pergunta:
      'Durante uma atividade de apresentação pessoal em sala, um estudante pergunta como funciona o "sinal pessoal" e o alfabeto manual (datilologia). Qual orientação reflete a prática correta em Libras?',
    dica: 'Pense em quando a datilologia é usada e quem tradicionalmente atribui o sinal pessoal na comunidade surda.',
    opcoes: [
      'Cada aluno ouvinte deve inventar seu próprio sinal pessoal no primeiro dia e soletrar todas as palavras da frase no alfabeto manual.',
      'O nome próprio é soletrado em datilologia pausada na altura do ombro apenas na apresentação, enquanto o sinal pessoal é batizado no convívio com a comunidade surda.',
      'Na Libras, sempre usamos o verbo "ser" sinalizado antes do nome: EU SER JOÃO.',
      'A mão deve pular para cima e para baixo a cada letra do alfabeto para marcar as sílabas.',
    ],
    correta: 1,
    explicacao:
      'Na videoaula da TV INES, a datilologia exige mão firme na altura do ombro para garantir leitura visual clara, sendo usada em nomes próprios ou termos sem sinal. O sinal pessoal faz parte da identidade cultural surda e é atribuído por pessoas surdas.',
    videoApoio: BIBLIOTECA_INICIAL[1].videos[0],
  },
  {
    id: 'q3',
    recursoId: 'lib-3',
    atividadeTitulo: BIBLIOTECA_INICIAL[2].titulo,
    etapa: 'Fundamental I',
    disciplina: 'Ambiente Escolar',
    contextoVideo:
      'Em "A Vida em Libras — Educação I" (TV INES), os sinais de espaços e objetos escolares usam composição e direcionalidade no espaço.',
    pergunta:
      'Para orientar um novo colega até a biblioteca da escola usando Libras de forma clara e visual, qual estratégia linguística é a mais fiel à língua?',
    dica: 'Observe como os sinais compostos e a direção real no espaço ajudam a localizar ambientes.',
    opcoes: [
      'Combinar sinais compostos (como SALA + LIVRO) e apontar ou direcionar o trajeto no espaço real indicando direita, esquerda e distância.',
      'Traduzir palavra por palavra da frase "A biblioteca fica logo ali após a segunda porta à esquerda".',
      'Escrever um bilhete longo sem demonstrar nenhum ponto de referência visual no espaço.',
      'Repetir o sinal de LIVRO várias vezes enquanto aponta apenas para o chão.',
    ],
    correta: 0,
    explicacao:
      'A Libras explora a referenciação espacial real: apontar na direção verdadeira do ambiente e combinar sinais compostos (SALA + LIVRO) torna a orientação imediata e natural, como demonstrado no episódio Educação I da TV INES.',
    videoApoio: BIBLIOTECA_INICIAL[2].videos[0],
  },
  {
    id: 'q4',
    recursoId: 'lib-4',
    atividadeTitulo: BIBLIOTECA_INICIAL[3].titulo,
    etapa: 'Ensino Médio',
    disciplina: 'Português',
    contextoVideo:
      'No episódio "A Vida em Libras — Gramática I" (TV INES), são apresentados os mecanismos gramaticais próprios que diferenciam a Libras do Português.',
    pergunta:
      'Ao trabalhar gêneros textuais comparando Português escrito (L2) e Libras (L1), por que o docente deve evitar o chamado "português sinalizado"?',
    dica: 'Considere a ordem sintática (Tópico-Comentário vs SVO), os conectivos e as expressões não-manuais.',
    opcoes: [
      'Porque a Libras possui estrutura sintática própria — frequentemente Tópico-Comentário, com verbos direcionais e negação simultânea — que perde sentido se copiada na ordem linear do português.',
      'Porque a Libras não permite construir frases complexas nem expressar tempos verbais.',
      'Porque o português sinalizado exige o uso obrigatório das duas mãos para todas as preposições.',
      'Porque os sinais em Libras servem exclusivamente para nomes concretos, sem adjetivos ou verbos.',
    ],
    correta: 0,
    explicacao:
      'Conforme mostrado em "Gramática I" da TV INES, a Libras é uma língua completa com ordem própria, concordância espacial e marcações não-manuais. Decalcá-la palavra por palavra sobre o português compromete a compreensão visual.',
    videoApoio: BIBLIOTECA_INICIAL[3].videos[0],
  },
  {
    id: 'q5',
    recursoId: 'lib-5',
    atividadeTitulo: BIBLIOTECA_INICIAL[4].titulo,
    etapa: 'Fundamental II',
    disciplina: 'Matemática',
    contextoVideo:
      'Na videoaula "Fração — Ideias iniciais em Libras" (MathLibras — UFPel), o conceito de parte e todo é construído visualmente no espaço.',
    pergunta:
      'Ao explicar a fração 1/4 em uma aula de Matemática utilizando os princípios vistos no vídeo do MathLibras, como o conceito fica mais claro em Libras?',
    dica: 'Pense em como as duas mãos e o espaço à frente do corpo representam o inteiro e suas divisões.',
    opcoes: [
      'Sinalizar o número 1, depois soletrar S-O-B-R-E em datilologia e sinalizar o número 4.',
      'Posicionar as mãos no espaço vertical (todo abaixo e parte acima) e usar classificadores dividindo uma barra ou círculo em quatro partes iguais, destacando uma delas.',
      'Escrever apenas a conta no quadro e evitar gestos espaciais para não confundir.',
      'Repetir quatro vezes o sinal de UM com a mão dominante sem referência de inteiro.',
    ],
    correta: 1,
    explicacao:
      'O projeto MathLibras mostra que a matemática em Libras ganha clareza conceitual ao representar o todo (denominador) e a parte tomada (numerador) no espaço tridimensional, sem decalcar a palavra "sobre" do português.',
    videoApoio: BIBLIOTECA_INICIAL[4].videos[0],
  },
  {
    id: 'q6',
    recursoId: 'lib-6',
    atividadeTitulo: BIBLIOTECA_INICIAL[5].titulo,
    etapa: 'Fundamental II',
    disciplina: 'Ciências',
    contextoVideo:
      'No vídeo "Biologia — Célula Animal em Libras" (IFSC Palhoça Bilíngue), observe o uso de esquemas visuais e classificadores para explicar as organelas.',
    pergunta:
      'Durante o plano de aula "A Célula como Sistema Visual", qual recurso da Libras visto no vídeo do IFSC ajuda os estudantes a compreenderem a função da membrana plasmática e do núcleo?',
    dica: 'Lembre-se de como a Libras pode mostrar forma, limite e movimento ao mesmo tempo.',
    opcoes: [
      'Classificadores descritivos simultâneos que representam o contorno envolvente da membrana e a entrada ou saída seletiva de substâncias no espaço.',
      'Substituir todos os nomes científicos por soletração em datilologia rápida sem apoio visual.',
      'Evitar mostrar imagens da célula para que os alunos imaginem apenas pelos termos em português.',
      'Falar mais alto apontando para a lousa enquanto permanece de costas para a turma.',
    ],
    correta: 0,
    explicacao:
      'Como evidencia a videoaula bilíngue do IFSC, classificadores espaciais e simultaneidade permitem visualizar envoltório, proteção e transporte celular de maneira icônica e conceitualmente precisa.',
    videoApoio: BIBLIOTECA_INICIAL[5].videos[0],
  },
  {
    id: 'q7',
    recursoId: 'lib-7',
    atividadeTitulo: BIBLIOTECA_INICIAL[6].titulo,
    etapa: 'Ensino Médio',
    disciplina: 'História',
    contextoVideo:
      'No episódio "A Vida em Libras — História do Surdo" (TV INES), acompanhe a trajetória desde a fundação do INES até as conquistas legais recentes.',
    pergunta:
      'Ao construir a linha do tempo dos direitos linguísticos no Brasil (1857 INES, 1880 Congresso de Milão, 2002 Lei nº 10.436), como a Libras marca o tempo na frase e no espaço?',
    dica: 'Observe a posição do eixo temporal em relação ao corpo do sinalizante e onde o advérbio de tempo costuma aparecer.',
    opcoes: [
      'Usando uma linha imaginária corporal — passado atrás do ombro, presente junto ao corpo, futuro à frente — e situando a marcação temporal no início da sentença.',
      'Conjugando todos os verbos apenas com sufixos no final do sinal, igual ao português.',
      'Fazendo todos os sinais de passado sempre abaixo da linha da cintura.',
      'Ignorando a marcação temporal e deixando que o contexto escrito explique tudo depois.',
    ],
    correta: 0,
    explicacao:
      'A linha do tempo corporal situa todo o discurso visualmente (passado atrás, presente próximo ao corpo, futuro à frente). Colocar o tempo no início da sentença contextualiza os marcos históricos abordados no vídeo da TV INES.',
    videoApoio: BIBLIOTECA_INICIAL[6].videos[0],
  },
  {
    id: 'q8',
    recursoId: 'lib-8',
    atividadeTitulo: BIBLIOTECA_INICIAL[7].titulo,
    etapa: 'Fundamental II',
    disciplina: 'Geografia',
    contextoVideo:
      'Na "Aula de Geografia — Território Brasileiro e suas Regiões", veja como o mapa é situado espacialmente e como sinais podem variar entre regiões.',
    pergunta:
      'Ao estudar as cinco macrorregiões do Brasil, um estudante percebe que o sinal de uma cor ou alimento muda entre estados diferentes. Qual explicação linguística correta o professor deve compartilhar?',
    dica: 'Compare esse fenômeno com os sotaques e regionalismos presentes na língua portuguesa.',
    opcoes: [
      'Apenas o sinal usado na região Sudeste é oficialmente correto e os demais devem ser corrigidos.',
      'Assim como o português possui regionalismos, a Libras tem variação lexical natural entre estados, mantendo unidade gramatical e riqueza cultural.',
      'Se existem dois sinais diferentes para a mesma coisa, significa que a Libras ainda não tem gramática.',
      'A variação regional impede que surdos de estados diferentes se comuniquem.',
    ],
    correta: 1,
    explicacao:
      'A variação regional é característica de toda língua natural viva. Valorizar os sinais locais em Geografia combate o preconceito linguístico e aproxima o conteúdo da realidade da escola.',
    videoApoio: BIBLIOTECA_INICIAL[7].videos[0],
  },
  {
    id: 'q9',
    recursoId: 'lib-9',
    atividadeTitulo: BIBLIOTECA_INICIAL[8].titulo,
    etapa: 'Ensino Médio',
    disciplina: 'Cultura e Identidade Surda',
    contextoVideo:
      'No vídeo "Poesia em Libras — Comunicação e Comunidade Surda" (Hand Talk), observe o ritmo visual, a simetria e as expressões faciais do sinalizante.',
    pergunta:
      'Ao analisar a poesia visual em Libras exibida no vídeo de apoio, qual conclusão expressa corretamente o papel das expressões não-manuais e da experiência visual?',
    dica: 'Observe se as expressões faciais e o ritmo corporal são meros enfeites ou parte da própria estrutura da língua.',
    opcoes: [
      'As expressões faciais e corporais exercem função gramatical e poética central, articulando ritmo visual e sentidos impossíveis de reproduzir em português sinalizado.',
      'Elas servem apenas como mímica complementar para substituir sinais esquecidos.',
      'A poesia em Libras depende exclusivamente da rima sonora das palavras faladas em voz alta.',
      'Na perspectiva socioantropológica, a surdez é tratada apenas como falta auditiva a ser corrigida.',
    ],
    correta: 0,
    explicacao:
      'As expressões não-manuais são um dos cinco parâmetros da Libras e, na arte surda, integram sintaxe, intensidade, perspectiva e ritmo visual — pilares da identidade e cultura surda.',
    videoApoio: BIBLIOTECA_INICIAL[8].videos[0],
  },
];

export const SIGN_PRACTICE_ITEMS: SignPracticeItem[] = [
  {
    id: 'sign-bom-dia',
    sinalNome: 'Bom dia',
    categoria: 'Saudações e Cortesia',
    etapa: 'Fundamental I',
    isSinalComposto: true,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Pinça fechada junto ao queixo/boca abrindo para frente',
        labelCompleta: 'Etapa 1: Sinal de BOM',
        descricao:
          'A mão direita inicia fechada com as pontas dos dedos unidas tocando próximo à boca/queixo (não se usa a letra B) e abre suavemente para frente, com a palma voltada para cima.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Letra D cruzando horizontalmente o peito',
        labelCompleta: 'Etapa 2: Sinal de DIA',
        descricao:
          'Em seguida, a mão assume a configuração da letra D (indicador estendido para cima e demais dedos unidos ao polegar em círculo), iniciando à frente do lado esquerdo do peito e deslizando horizontalmente até o lado direito.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_bom_dia_1796723572451.jpg',
    imagemAlt:
      'Demonstração em 3D do sinal Bom dia em Libras: pinça junto ao queixo/boca abrindo para frente (BOM) seguida da letra D cruzando o peito da esquerda para a direita (DIA).',
    configuracaoMao:
      'Sinal composto: pinça fechada que se abre para frente (BOM) seguida da letra D — indicador estendido para cima e círculo nos demais dedos (DIA).',
    pontoArticulacao: 'Região da boca/queixo (Etapa 1) e frente do peito da esquerda para a direita (Etapa 2).',
    movimento:
      'Sequência em dois tempos fiéis ao vídeo de referência: abertura dos dedos saindo do queixo/boca (BOM) e deslocamento horizontal da letra D cruzando da esquerda do peito até o lado direito (DIA).',
    expressaoNaoManual: 'Sorriso aberto e contato visual direcionado ao interlocutor.',
    contextoUso:
      'Sinal composto clássico (BOM + DIA), conforme demonstrado no vídeo de referência do canal Incluir Tecnologia: atenção para abrir a mão a partir da pinça junto à boca, e não usar a letra B.',
    distratores: ['Desculpa', 'Biblioteca', 'Até amanhã'],
    videoApoio: BIBLIOTECA_INICIAL[0].videos[0],
  },
  {
    id: 'sign-tudo-bem',
    sinalNome: 'Tudo bem?',
    categoria: 'Saudações e Cortesia',
    etapa: 'Fundamental I',
    isSinalComposto: true,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Mão junto à boca abrindo para frente',
        labelCompleta: 'Etapa 1: Sinal de BOM / TUDO',
        descricao:
          'A mão parte com as pontas dos dedos reunidas junto à boca/queixo e abre para frente com a palma voltada para cima.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Polegar para cima + expressão interrogativa',
        labelCompleta: 'Etapa 2: Confirmação com entonação facial',
        descricao:
          'Em seguida, fecha-se a mão com o polegar estendido para cima no espaço neutro à frente do peito, acompanhada de elevação/franzimento de sobrancelhas em tom de pergunta.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_tudo_bem_1796723573827.jpg',
    imagemAlt:
      'Demonstração em 3D de Tudo bem?: abertura da mão junto à boca seguida de polegar levantado na altura do peito com sobrancelhas interrogativas.',
    configuracaoMao:
      'Sequência em dois tempos: pontas unidas abrindo a partir da boca/queixo (BOM) seguidas de punho fechado com o polegar estendido para cima.',
    pontoArticulacao: 'Região da boca/queixo (Etapa 1) e espaço neutro à frente do peito (Etapa 2).',
    movimento:
      'Abertura frontal partindo da boca/queixo seguida de leve movimento afirmativo com o polegar erguido.',
    expressaoNaoManual:
      'Sobrancelhas arqueadas/franzidas quando é pergunta ("Tudo bem?"); sorriso tranquilo e aceno leve quando é resposta ("Tudo bem!").',
    contextoUso:
      'Demonstra à turma como a mesma base manual (BOM + positivo) muda de pergunta para resposta apenas pela expressão facial.',
    distratores: ['Obrigado(a)', 'Por favor', 'Sala de aula'],
    videoApoio: {
      id: 'UvWb6tBUx6w',
      titulo: 'Libras - Tudo bem',
      canal: 'Incluir Tecnologia',
      url: 'https://www.youtube.com/watch?v=UvWb6tBUx6w',
      dicaAplicacao:
        'Referência frame a frame do sinal Tudo bem: abertura diante do queixo/boca (BOM) seguida de punho fechado com polegar positivo na altura do peito.',
    },
  },
  {
    id: 'sign-obrigado',
    sinalNome: 'Obrigado(a)',
    categoria: 'Saudações e Cortesia',
    etapa: 'Fundamental I',
    isSinalComposto: false,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Mão esquerda no peito e direita subindo à testa',
        labelCompleta: 'Etapa 1: Apoio no peito e toque na lateral da testa',
        descricao:
          'A mão esquerda aberta apoia-se diante do centro do peito (polegar para cima) enquanto a mão direita aberta sobe até tocar a lateral da testa com a palma voltada para o rosto.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Mão direita avança da testa mantendo apoio no peito',
        labelCompleta: 'Etapa 2: Direcionamento cordial com duas mãos',
        descricao:
          'Mantendo a mão esquerda sobre o peito, a mão direita desloca-se suavemente da testa para frente e levemente à direita com inclinação cordial de cabeça.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_obrigado_1796723574487.jpg',
    imagemAlt:
      'Demonstração mostrando mão esquerda apoiada no peito e mão direita tocando a testa e avançando para frente.',
    configuracaoMao: 'Ambas as mãos abertas planas com polegar afastado naturalmente.',
    pontoArticulacao: 'Centro do peito (mão esquerda) e testa (mão direita).',
    movimento: 'Mão direita parte da testa para frente mantendo a mão esquerda sobre o peito.',
    expressaoNaoManual: 'Expressão cordial e leve inclinação afirmativa de cabeça.',
    contextoUso:
      'Referência bimanual demonstrada pelo canal Incluir Tecnologia ao agradecer um colega ou professor em sala de aula.',
    distratores: ['Bom dia', 'Escola', 'Ajuda'],
    videoApoio: {
      id: 'HqAhzPbdn8w',
      titulo: 'Libras - Obrigado',
      canal: 'Incluir Tecnologia',
      url: 'https://www.youtube.com/watch?v=HqAhzPbdn8w',
      dicaAplicacao:
        'Observe o uso coordenado das duas mãos: esquerda apoiada no peito e direita partindo da testa para frente.',
    },
  },
  {
    id: 'sign-por-favor',
    sinalNome: 'Por favor',
    categoria: 'Saudações e Cortesia',
    etapa: 'Fundamental I',
    isSinalComposto: false,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Mãos horizontais diante do peito com polegares para cima',
        labelCompleta: 'Etapa 1: Posição horizontal diante do peito',
        descricao:
          'As duas mãos abertas ficam horizontais diante do peito, com as palmas voltadas para o corpo, pontas dos dedos unidas no centro e polegares apontados para cima.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Pequena inclinação cortês com as mãos unidas',
        labelCompleta: 'Etapa 2: Movimento suave de pedido',
        descricao:
          'As pontas dos dedos mantêm-se próximas enquanto as mãos realizam um leve movimento suave junto ao peito acompanhado de expressão polida.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_por_favor_1796723574451.jpg',
    imagemAlt:
      'Demonstração mostrando as duas mãos horizontais diante do peito com palmas para o corpo e polegares levantados.',
    configuracaoMao: 'Ambas as mãos planas horizontais com palmas para dentro e polegares para cima.',
    pontoArticulacao: 'À frente do centro superior do peito.',
    movimento:
      'Leve movimento suave das mãos diante do peito mantendo as pontas dos dedos unidas ao centro.',
    expressaoNaoManual:
      'Expressão serena, educada e de solicitação cortês — sem essa marcação facial, o gesto perde o tom de pedido.',
    contextoUso:
      'Fundamental nos combinados de sala de aula ao pedir um material emprestado ou solicitar licença para passar.',
    distratores: ['Tudo bem?', 'Fração', 'Biblioteca'],
    videoApoio: {
      id: 'nbPUilZ0tcA',
      titulo: 'Libras - Por Favor',
      canal: 'Incluir Tecnologia',
      url: 'https://www.youtube.com/watch?v=nbPUilZ0tcA',
      dicaAplicacao:
        'Repare no alinhamento horizontal das mãos diante do peito com polegares voltados para cima e dorso voltado à câmera.',
    },
  },
  {
    id: 'sign-escola',
    sinalNome: 'Escola / Estudar',
    categoria: 'Ambiente Escolar',
    etapa: 'Fundamental I',
    isSinalComposto: true,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Mãos em ângulo superior (telhado)',
        labelCompleta: 'Etapa 1: Sinal de CASA',
        descricao:
          'As duas mãos planas encostam as pontas dos dedos no alto do peito formando um telhado angular, com os dorsos visíveis para frente.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Palma esquerda para cima recebendo toques da mão direita',
        labelCompleta: 'Etapa 2: Sinal de ESTUDAR',
        descricao:
          'Em seguida, a mão esquerda fica aberta com a palma para cima no espaço neutro enquanto a mão direita realiza leves toques sobre ela.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_escola_1796723574569.jpg',
    imagemAlt:
      'Demonstração em 3D mostrando as duas mãos formando um telhado angular (CASA) seguido dos toques da mão direita sobre a palma esquerda aberta (ESTUDAR).',
    configuracaoMao: 'Sinal composto: mãos em telhado (CASA) + palma esquerda aberta recebendo toques (ESTUDAR).',
    pontoArticulacao: 'Espaço neutro à frente do tronco e ombros.',
    movimento:
      'Composição sequencial em duas partes: primeiro forma-se o telhado de CASA e logo em seguida os toques rítmicos de ESTUDAR.',
    expressaoNaoManual: 'Expressão neutra/atenta de apresentação de conceito.',
    contextoUso:
      'Exemplo clássico de sinal composto em Libras (CASA + ESTUDAR, conforme os vídeos de referência do canal Incluir Tecnologia); observar em 3D ajuda a distinguir a ordem dos dois movimentos.',
    distratores: ['Por favor', 'Bom dia', 'Obrigado(a)'],
    videoApoio: {
      id: 'bNjQVwyxSGk',
      titulo: 'Libras - Estudar (composição com Casa)',
      canal: 'Incluir Tecnologia',
      url: 'https://www.youtube.com/watch?v=bNjQVwyxSGk',
      dicaAplicacao:
        'Base visual da segunda etapa (ESTUDAR): palma esquerda aberta para cima recebendo dois toques suaves da mão direita.',
    },
  },
  {
    id: 'sign-ajuda',
    sinalNome: 'Ajuda / Ajudar',
    categoria: 'Convivência Escolar',
    etapa: 'Fundamental I',
    isSinalComposto: true,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Mão inferior mostra um dedo e a superior apoia-se nele',
        labelCompleta: 'Etapa 1: Apoio no dedo indicador inferior',
        descricao:
          'A mão esquerda fecha os demais dedos deixando apenas o indicador estendido horizontalmente, e a mão direita plana erguida apoia a base sobre esse dedo.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Deslocamento direcional no espaço',
        labelCompleta: 'Etapa 2: Direção do verbo (Eu → Você)',
        descricao:
          'O conjunto das duas mãos avança unido à frente ("eu ajudo você") mantendo a mão direita apoiada sobre o indicador esquerdo.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_ajuda_1796723574940.jpg',
    imagemAlt:
      'Demonstração mostrando a mão direita aberta erguida apoiada sobre o dedo indicador estendido da mão esquerda avançando para frente.',
    configuracaoMao:
      'Mão direita plana vertical (palma para frente) apoiada sobre o indicador estendido da mão esquerda (demais dedos fechados).',
    pontoArticulacao: 'Espaço neutro à frente do peito.',
    movimento:
      'Movimento direcional conjunto em duas fases: apoio sobre o dedo indicador seguido de avanço suave para frente.',
    expressaoNaoManual:
      'Olhar colaborativo; sobrancelhas arqueadas quando usado como pedido ("Pode me ajudar?").',
    contextoUso:
      'Baseado no vídeo "Libras - Ajudar" do canal Incluir Tecnologia: mostra a direcionalidade verbal indicando quem oferece ou recebe ajuda.',
    distratores: ['Tudo bem?', 'Escola', 'Bom dia'],
    videoApoio: {
      id: 'nbWILiYKk5I',
      titulo: 'Libras - Ajudar',
      canal: 'Incluir Tecnologia',
      url: 'https://www.youtube.com/watch?v=nbWILiYKk5I',
      dicaAplicacao:
        'Observe a mão esquerda com apenas o dedo indicador estendido embaixo sustentando a mão direita plana em cima.',
    },
  },
  {
    id: 'sign-boa-tarde',
    sinalNome: 'Boa tarde',
    categoria: 'Saudações e Cortesia',
    etapa: 'Fundamental I',
    isSinalComposto: true,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Pinça fechada junto à boca abrindo para frente',
        labelCompleta: 'Etapa 1: Sinal de BOA',
        descricao:
          'A mão direita inicia em pinça fechada junto à boca/queixo e abre suavemente para frente com a palma para cima.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Mão plana ao lado do rosto avançando em arco suave',
        labelCompleta: 'Etapa 2: Sinal de TARDE',
        descricao:
          'A mão plana com a palma voltada para frente posiciona-se ao lado do rosto/ombro e desce suavemente à frente, remetendo ao pôr do sol.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_bom_dia_1796723572451.jpg',
    imagemAlt:
      'Demonstração em 3D do sinal Boa tarde em Libras: abertura de BOA seguida da mão plana com palma para frente descendo suavemente (TARDE).',
    configuracaoMao:
      'Sinal composto: pinça fechada que abre para frente (BOA) seguida de mão plana com palma para frente descendo suavemente (TARDE).',
    pontoArticulacao: 'Queixo/boca (Etapa 1) e lateral direita do rosto em direção ao espaço neutro (Etapa 2).',
    movimento:
      'Abertura frontal saindo da boca (BOA) seguida de movimento descendente suave à frente (TARDE).',
    expressaoNaoManual: 'Sorriso acolhedor e contato visual direcionado ao interlocutor.',
    contextoUso:
      'Amplia o repertório de acolhida no turno vespertino, contrastando o movimento suave (TARDE) com a letra D horizontal (DIA).',
    distratores: ['Bom dia', 'Boa noite', 'Obrigado(a)'],
    videoApoio: {
      id: 'uREEiexMewk',
      titulo: 'Libras - Boa tarde',
      canal: 'Incluir Tecnologia',
      url: 'https://www.youtube.com/watch?v=uREEiexMewk',
      dicaAplicacao:
        'Referência do canal Incluir Tecnologia: abertura da pinça junto ao queixo/boca (BOA) seguida da mão plana ao lado do rosto descendo suavemente (TARDE).',
    },
  },
  {
    id: 'sign-boa-noite',
    sinalNome: 'Boa noite',
    categoria: 'Saudações e Cortesia',
    etapa: 'Fundamental I',
    isSinalComposto: true,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Pinça fechada junto à boca abrindo para frente',
        labelCompleta: 'Etapa 1: Sinal de BOA',
        descricao:
          'A mão direita parte da pinça fechada junto à boca/queixo e abre para frente com a palma voltada para cima.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Mão direita plana cobrindo por cima da mão esquerda fechada',
        labelCompleta: 'Etapa 2: Sinal de NOITE',
        descricao:
          'A mão esquerda fecha-se em punho diante do peito enquanto a mão direita plana (palma para baixo) desliza por cima dela na diagonal.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_bom_dia_1796723572451.jpg',
    imagemAlt:
      'Demonstração em 3D do sinal Boa noite em Libras: abertura de BOA seguida da mão direita plana cobrindo o punho esquerdo fechado (NOITE).',
    configuracaoMao:
      'Sinal composto: pinça que abre (BOA) + mão esquerda fechada em punho de apoio e mão direita plana com palma para baixo cobrindo por cima (NOITE).',
    pontoArticulacao: 'Queixo/boca (Etapa 1) e espaço neutro à frente do peito (Etapa 2).',
    movimento:
      'Abertura de BOA seguida do deslizamento da mão direita plana por cima do punho esquerdo fechado.',
    expressaoNaoManual: 'Expressão serena e cordial de despedida ou chegada noturna.',
    contextoUso:
      'Essencial para turmas do turno noturno, EJA e despedidas ao fim das atividades.',
    distratores: ['Boa tarde', 'Desculpa', 'Por favor'],
    videoApoio: {
      id: 'rLe5gwZh9oM',
      titulo: 'Libras - Boa noite',
      canal: 'Incluir Tecnologia',
      url: 'https://www.youtube.com/watch?v=rLe5gwZh9oM',
      dicaAplicacao:
        'Referência do canal Incluir Tecnologia: abertura de BOA diante da boca seguida da mão direita plana deslizando por cima do punho esquerdo fechado (NOITE).',
    },
  },
  {
    id: 'sign-desculpa',
    sinalNome: 'Desculpa',
    categoria: 'Saudações e Cortesia',
    etapa: 'Fundamental I',
    isSinalComposto: false,
    etapasMovimento: [
      {
        labelSemSpoiler: 'Etapa 1 de 2 · Mão em configuração Y subindo ao encontro do queixo',
        labelCompleta: 'Etapa 1: Configuração em Y no queixo',
        descricao:
          'A mão assume a configuração da letra Y (polegar e dedo mínimo estendidos; demais dedos fechados) e aproxima-se do queixo com o dorso voltado para frente.',
      },
      {
        labelSemSpoiler: 'Etapa 2 de 2 · Leve toque repetido no queixo com expressão empática',
        labelCompleta: 'Etapa 2: Movimento suave e expressão não-manual',
        descricao:
          'A palma/polegar da mão em Y toca suavemente o queixo com inclinação empática da cabeça e sobrancelhas levemente arqueadas.',
      },
    ],
    imagemUrl: '/src/assets/images/sinal_por_favor_1796723574451.jpg',
    imagemAlt:
      'Demonstração em 3D do sinal Desculpa em Libras: mão em configuração Y tocando suavemente o queixo com expressão empática.',
    configuracaoMao: 'Configuração em Y (polegar e dedo mínimo estendidos; 3 dedos centrais fechados).',
    pontoArticulacao: 'Região do queixo.',
    movimento: 'Pequenos toques ou leve fricção circular junto ao queixo.',
    expressaoNaoManual:
      'Sobrancelhas levemente elevadas/franzidas e leve inclinação da cabeça demonstrando pedido sincero de desculpas.',
    contextoUso:
      'Fundamental na convivência escolar para pedir desculpas após um esbarrão ou equívoco, mostrando o peso gramatical da expressão facial.',
    distratores: ['Por favor', 'Tudo bem?', 'Ajuda / Ajudar'],
    videoApoio: {
      id: 'XuYwAb0u6oY',
      titulo: 'Libras - Desculpa',
      canal: 'Incluir Tecnologia',
      url: 'https://www.youtube.com/watch?v=XuYwAb0u6oY',
      dicaAplicacao:
        'Referência do canal Incluir Tecnologia: mão em configuração Y encostando no queixo com dorso voltado para fora e expressão empática.',
    },
  },
];

export const ESCOLA_INICIAL: SchoolState = {
  info: {
    nome: 'Escola Estadual Modelo Paulo Freire (Exemplo)',
    rede: 'Pública Estadual',
    uf: 'Belo Horizonte / MG',
  },
  turmas: [
    {
      id: 't1',
      nome: '5º Ano A',
      etapa: 'Fundamental I',
      docente: 'Profa. Aline Ferreira',
      disciplina: 'Ciências',
      participacao: '84%',
    },
    {
      id: 't2',
      nome: '7º Ano B',
      etapa: 'Fundamental II',
      docente: 'Prof. Rafael Mendes',
      disciplina: 'Matemática',
      participacao: '76%',
    },
    {
      id: 't3',
      nome: '2ª Série A',
      etapa: 'Ensino Médio',
      docente: 'Profa. Juliana Matos',
      disciplina: 'História',
      participacao: '74%',
    },
  ],
};

export function createInitialState(): AppState {
  return {
    role: 'visitante',
    profConta: {
      nome: 'Docente Visitante (Demo)',
      escola: 'Rede Escolar Brasileira',
      area: 'Multidisciplinar',
    },
    planos: PLANOS_INICIAIS,
    escola: ESCOLA_INICIAL,
    quizIndex: 0,
    customLibraryVideos: {},
  };
}
