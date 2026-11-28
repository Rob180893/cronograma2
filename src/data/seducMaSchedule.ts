import { StudyCard, SubjectKey, SUBJECT_META, TaskKind } from '../types/schedule';

interface GeoHistMat {
  pdf?: string;
  video?: string;
}

const GEO_HIST_MATERIALS: Record<string, GeoHistMat> = {
  'Formação territorial': {
    pdf: 'Geografia do Maranhão (Cap. 1); História do Maranhão (Cap. 2 e 2.6)',
    video: '1 – Capitania Hereditária; 4 – O Estado do Maranhão; 6 – Estado do Maranhão e as Cias',
  },
  'Localização, limites, divisão político-administrativa e regionalização': {
    pdf: 'Geografia do Maranhão (Cap. 1)',
    video: 'Sem vídeo relacionado',
  },
  'Aspectos físicos e naturais': {
    pdf: 'Geografia do Maranhão (Cap. 4, 5 e 7)',
    video: 'Sem vídeo relacionado',
  },
  'Litoral maranhense e ecossistemas costeiros': {
    pdf: 'Geografia do Maranhão (Cap. 2, 3 e 6)',
    video: 'Sem vídeo relacionado',
  },
  'População, dinâmica demográfica, migrações e urbanização': {
    pdf: 'Geografia do Maranhão (Cap. 8); História do Maranhão (Cap. 8.1)',
    video: '13 – Os Principais Fatos da Segunda Metade do Século XX',
  },
  'Aspectos econômicos': {
    pdf: 'Geografia do Maranhão (Cap. 9, 10, 11 e 12)',
    video: 'Sem vídeo relacionado',
  },
  'Questões ambientais e povos tradicionais': {
    pdf: 'Geografia do Maranhão (Cap. 2 e 3); História do Maranhão (Cap. 1 e 7.3)',
    video: 'Sem vídeo relacionado',
  },
  'Povos originários e colonização': {
    pdf: 'História do Maranhão (Cap. 1 e 2)',
    video: '1 – Capitania Hereditária do Maranhão',
  },
  'França Equinocial e ocupação portuguesa': {
    pdf: 'História do Maranhão (Cap. 2.1 e 2.2)',
    video: '2 – França Equinocial; 3 – Expulsão dos Franceses (Guaxenduba)',
  },
  'Fundação e formação de São Luís': {
    pdf: 'História do Maranhão (Cap. 2.1)',
    video: '2 – França Equinocial',
  },
  'Economia e sociedade colonial': {
    pdf: 'História do Maranhão (Cap. 2.6, 2.7 e 2.8)',
    video: '4 – Revolta de Bequimão; 6 – Companhias de Comércio',
  },
  'Escravidão indígena e africana': {
    pdf: 'História do Maranhão (Cap. 2.6, 2.7 e 2.8)',
    video: '4 – Revolta de Bequimão; 6 – Companhias de Comércio',
  },
  'Independência e formação da província': {
    pdf: 'História do Maranhão (Cap. 3)',
    video: '8 – Adesão do Maranhão à República',
  },
  'Balaiada': {
    pdf: 'História do Maranhão (Cap. 4.2)',
    video: '7 – A Balaiada',
  },
  'Produção algodoeira e transformações econômicas': {
    pdf: 'História do Maranhão (Cap. 2.8 e 4)',
    video: '6 – Estado do Maranhão e Companhias de Comércio',
  },
  'Maranhão na Primeira República': {
    pdf: 'História do Maranhão (Cap. 5.1 e 5.2)',
    video: '8 – Período Republicano',
  },
  'Transformações do século XX': {
    pdf: 'História do Maranhão (Cap. 5.3, 6 e 7)',
    video: '9 – Revolução de 1930; 10 – Estado Novo; 11 – Vitorinismo; 12 – Sarneísmo',
  },
  'Industrialização, grandes projetos e infraestrutura': {
    pdf: 'Geografia do Maranhão (Cap. 11 e 13); História do Maranhão (Cap. 7.2)',
    video: '12 – Sarneísmo; 13 – Principais Fatos da Segunda Metade do Século XX',
  },
  'Maranhão contemporâneo e redemocratização': {
    pdf: 'Sem PDF relacionado',
    video: 'Sem vídeo relacionado',
  },
  'Cultura e patrimônio histórico': {
    pdf: 'Geografia do Maranhão (Cap. 14); História do Maranhão (Cap. 8.3)',
    video: 'Sem vídeo relacionado',
  },
  'Manifestações populares': {
    pdf: 'Geografia do Maranhão (Cap. 14)',
    video: 'Sem vídeo relacionado',
  },
  'Patrimônio material e imaterial': {
    pdf: 'Geografia do Maranhão (Cap. 14)',
    video: 'Sem vídeo relacionado',
  },
  'Literatura e personalidades maranhenses': {
    pdf: 'Geografia do Maranhão (Cap. 14); História do Maranhão (Cap. 8.3)',
    video: 'Sem vídeo relacionado',
  },
  'Aspectos atuais do Maranhão': {
    pdf: 'Sem PDF relacionado',
    video: 'Sem vídeo relacionado',
  },
};

const KIND_LABELS: Record<TaskKind, string> = {
  novo: 'Tópico novo',
  rev_24h: 'Revisão 24h',
  rev_7d: 'Revisão 7d',
  rev_15d: 'Revisão 15d',
  rev_30d: 'Revisão 30d',
  rev_60d: 'Revisão 60d',
  pratica: 'Prática',
  prova: 'Prova',
  folga: 'Folga',
  custom: 'Tarefa',
};

const DEFAULT_MINUTES: Record<TaskKind, number> = {
  novo: 50,
  rev_24h: 15,
  rev_7d: 20,
  rev_15d: 20,
  rev_30d: 25,
  rev_60d: 25,
  pratica: 60,
  prova: 240,
  folga: 0,
  custom: 30,
};

type RawEntry = [SubjectKey, TaskKind, string];

const RAW_SCHEDULE_BY_DATE: Record<string, RawEntry[]> = {
  // === NOVEMBRO/2026 ===
  '2026-11-26': [
    ['geo_hist_ma', 'novo', 'Formação territorial'],
    ['informatica', 'novo', 'Conceitos básicos de hardware e software'],
  ],
  '2026-11-27': [
    ['portugues', 'novo', 'Ortografia e acentuação gráfica'],
    ['especificos', 'novo', 'Números: operações, múltiplos, divisores, fatores primos, racionais, irracionais e reta real'],
  ],
  '2026-11-28': [
    ['geo_hist_ma', 'novo', 'Localização, limites, divisão político-administrativa e regionalização'],
    ['geo_hist_ma', 'rev_24h', 'Formação territorial'],
    ['informatica', 'novo', 'Dispositivos de entrada, saída e armazenamento'],
    ['informatica', 'rev_24h', 'Conceitos básicos de hardware e software'],
    ['redacao', 'pratica', 'Estrutura do texto dissertativo: tese, argumentos e repertório'],
  ],
  '2026-11-29': [
    ['simulado', 'prova', '1 - Simulado'],
  ],
  '2026-11-30': [
    ['portugues', 'novo', 'Elementos estruturais e formação de palavras'],
    ['portugues', 'rev_24h', 'Ortografia e acentuação gráfica'],
    ['especificos', 'novo', 'Medidas: sistema métrico decimal e conversões'],
    ['especificos', 'rev_24h', 'Números: operações, múltiplos, divisores, fatores primos, racionais, irracionais e reta real'],
  ],

  // === DEZEMBRO/2026 ===
  '2026-12-01': [
    ['geo_hist_ma', 'novo', 'Aspectos físicos e naturais'],
    ['geo_hist_ma', 'rev_24h', 'Localização, limites, divisão político-administrativa e regionalização'],
    ['informatica', 'novo', 'Sistemas operacionais e gerenciamento de arquivos'],
    ['informatica', 'rev_24h', 'Dispositivos de entrada, saída e armazenamento'],
  ],
  '2026-12-02': [
    ['portugues', 'novo', 'Morfossintaxe: classes de palavras'],
    ['portugues', 'rev_24h', 'Elementos estruturais e formação de palavras'],
    ['especificos', 'novo', 'Proporcionalidade: grandezas diretas e inversas, regra de três'],
    ['especificos', 'rev_24h', 'Medidas: sistema métrico decimal e conversões'],
  ],
  '2026-12-03': [
    ['geo_hist_ma', 'novo', 'Litoral maranhense e ecossistemas costeiros'],
    ['geo_hist_ma', 'rev_24h', 'Aspectos físicos e naturais'],
    ['geo_hist_ma', 'rev_7d', 'Formação territorial'],
    ['informatica', 'novo', 'Softwares utilitários'],
    ['informatica', 'rev_24h', 'Sistemas operacionais e gerenciamento de arquivos'],
    ['informatica', 'rev_7d', 'Conceitos básicos de hardware e software'],
  ],
  '2026-12-04': [
    ['portugues', 'novo', 'Flexão nominal e verbal'],
    ['portugues', 'rev_24h', 'Morfossintaxe: classes de palavras'],
    ['portugues', 'rev_7d', 'Ortografia e acentuação gráfica'],
    ['especificos', 'novo', 'Matemática financeira: porcentagem, juros, descontos e acréscimos'],
    ['especificos', 'rev_24h', 'Proporcionalidade: grandezas diretas e inversas, regra de três'],
    ['especificos', 'rev_7d', 'Números: operações, múltiplos, divisores, fatores primos, racionais, irracionais e reta real'],
  ],
  '2026-12-05': [
    ['geo_hist_ma', 'novo', 'População, dinâmica demográfica, migrações e urbanização'],
    ['geo_hist_ma', 'rev_24h', 'Litoral maranhense e ecossistemas costeiros'],
    ['geo_hist_ma', 'rev_7d', 'Localização, limites, divisão político-administrativa e regionalização'],
    ['informatica', 'novo', 'Editor de textos'],
    ['informatica', 'rev_24h', 'Softwares utilitários'],
    ['informatica', 'rev_7d', 'Dispositivos de entrada, saída e armazenamento'],
    ['redacao', 'pratica', 'Coesão e coerência'],
  ],
  '2026-12-06': [
    ['simulado', 'prova', '2 - Simulado'],
  ],
  '2026-12-07': [
    ['portugues', 'novo', 'Pronomes'],
    ['portugues', 'rev_24h', 'Flexão nominal e verbal'],
    ['portugues', 'rev_7d', 'Elementos estruturais e formação de palavras'],
    ['especificos', 'novo', 'Sequências: progressões aritmética e geométrica'],
    ['especificos', 'rev_24h', 'Matemática financeira: porcentagem, juros, descontos e acréscimos'],
    ['especificos', 'rev_7d', 'Medidas: sistema métrico decimal e conversões'],
  ],
  '2026-12-08': [
    ['geo_hist_ma', 'novo', 'Aspectos econômicos'],
    ['geo_hist_ma', 'rev_24h', 'População, dinâmica demográfica, migrações e urbanização'],
    ['geo_hist_ma', 'rev_7d', 'Aspectos físicos e naturais'],
    ['informatica', 'novo', 'Planilhas eletrônicas'],
    ['informatica', 'rev_24h', 'Editor de textos'],
    ['informatica', 'rev_7d', 'Sistemas operacionais e gerenciamento de arquivos'],
  ],
  '2026-12-09': [
    ['portugues', 'novo', 'Morfossintaxe: termos da oração'],
    ['portugues', 'rev_24h', 'Pronomes'],
    ['portugues', 'rev_7d', 'Morfossintaxe: classes de palavras'],
    ['especificos', 'novo', 'Noções de função: definição, domínio, imagem, crescimento e decrescimento'],
    ['especificos', 'rev_24h', 'Sequências: progressões aritmética e geométrica'],
    ['especificos', 'rev_7d', 'Proporcionalidade: grandezas diretas e inversas, regra de três'],
  ],
  '2026-12-10': [
    ['geo_hist_ma', 'novo', 'Questões ambientais e povos tradicionais'],
    ['geo_hist_ma', 'rev_24h', 'Aspectos econômicos'],
    ['geo_hist_ma', 'rev_7d', 'Litoral maranhense e ecossistemas costeiros'],
    ['informatica', 'novo', 'Apresentações'],
    ['informatica', 'rev_24h', 'Planilhas eletrônicas'],
    ['informatica', 'rev_7d', 'Softwares utilitários'],
  ],
  '2026-12-11': [
    ['portugues', 'novo', 'Concordância nominal e verbal'],
    ['portugues', 'rev_24h', 'Morfossintaxe: termos da oração'],
    ['portugues', 'rev_7d', 'Flexão nominal e verbal'],
    ['especificos', 'novo', 'Sistemas de equações e polinômios'],
    ['especificos', 'rev_24h', 'Noções de função: definição, domínio, imagem, crescimento e decrescimento'],
    ['especificos', 'rev_7d', 'Matemática financeira: porcentagem, juros, descontos e acréscimos'],
  ],
  '2026-12-12': [
    ['geo_hist_ma', 'novo', 'Povos originários e colonização'],
    ['geo_hist_ma', 'rev_15d', 'Formação territorial'],
    ['geo_hist_ma', 'rev_24h', 'Questões ambientais e povos tradicionais'],
    ['geo_hist_ma', 'rev_7d', 'População, dinâmica demográfica, migrações e urbanização'],
    ['informatica', 'novo', 'Redes: internet e intranet'],
    ['informatica', 'rev_15d', 'Conceitos básicos de hardware e software'],
    ['informatica', 'rev_24h', 'Apresentações'],
    ['informatica', 'rev_7d', 'Editor de textos'],
    ['redacao', 'pratica', 'Introdução e conclusão'],
  ],
  '2026-12-13': [
    ['simulado', 'prova', '3 - Simulado'],
  ],
  '2026-12-14': [
    ['portugues', 'novo', 'Regência nominal e verbal'],
    ['portugues', 'rev_15d', 'Ortografia e acentuação gráfica'],
    ['portugues', 'rev_24h', 'Concordância nominal e verbal'],
    ['portugues', 'rev_7d', 'Pronomes'],
    ['especificos', 'novo', 'Funções: equações, inequações e gráficos (polinomiais, exponencial, logarítmica, trigonométricas)'],
    ['especificos', 'rev_15d', 'Números: operações, múltiplos, divisores, fatores primos, racionais, irracionais e reta real'],
    ['especificos', 'rev_24h', 'Sistemas de equações e polinômios'],
    ['especificos', 'rev_7d', 'Sequências: progressões aritmética e geométrica'],
  ],
  '2026-12-15': [
    ['geo_hist_ma', 'novo', 'França Equinocial e ocupação portuguesa'],
    ['geo_hist_ma', 'rev_15d', 'Localização, limites, divisão político-administrativa e regionalização'],
    ['geo_hist_ma', 'rev_24h', 'Povos originários e colonização'],
    ['geo_hist_ma', 'rev_7d', 'Aspectos econômicos'],
    ['informatica', 'novo', 'Segurança da informação'],
    ['informatica', 'rev_15d', 'Dispositivos de entrada, saída e armazenamento'],
    ['informatica', 'rev_24h', 'Redes: internet e intranet'],
    ['informatica', 'rev_7d', 'Planilhas eletrônicas'],
  ],
  '2026-12-16': [
    ['portugues', 'novo', 'Emprego do sinal indicativo de crase'],
    ['portugues', 'rev_15d', 'Elementos estruturais e formação de palavras'],
    ['portugues', 'rev_24h', 'Regência nominal e verbal'],
    ['portugues', 'rev_7d', 'Morfossintaxe: termos da oração'],
    ['especificos', 'novo', 'Geometria plana e espacial'],
    ['especificos', 'rev_15d', 'Medidas: sistema métrico decimal e conversões'],
    ['especificos', 'rev_24h', 'Funções: equações, inequações e gráficos (polinomiais, exponencial, logarítmica, trigonométricas)'],
    ['especificos', 'rev_7d', 'Noções de função: definição, domínio, imagem, crescimento e decrescimento'],
  ],
  '2026-12-17': [
    ['geo_hist_ma', 'novo', 'Fundação e formação de São Luís'],
    ['geo_hist_ma', 'rev_15d', 'Aspectos físicos e naturais'],
    ['geo_hist_ma', 'rev_24h', 'França Equinocial e ocupação portuguesa'],
    ['geo_hist_ma', 'rev_7d', 'Questões ambientais e povos tradicionais'],
    ['informatica', 'novo', 'Navegadores e pesquisa avançada'],
    ['informatica', 'rev_15d', 'Sistemas operacionais e gerenciamento de arquivos'],
    ['informatica', 'rev_24h', 'Segurança da informação'],
    ['informatica', 'rev_7d', 'Apresentações'],
  ],
  '2026-12-18': [
    ['portugues', 'novo', 'Vozes do verbo'],
    ['portugues', 'rev_15d', 'Morfossintaxe: classes de palavras'],
    ['portugues', 'rev_24h', 'Emprego do sinal indicativo de crase'],
    ['portugues', 'rev_7d', 'Concordância nominal e verbal'],
    ['especificos', 'novo', 'Geometria analítica'],
    ['especificos', 'rev_15d', 'Proporcionalidade: grandezas diretas e inversas, regra de três'],
    ['especificos', 'rev_24h', 'Geometria plana e espacial'],
    ['especificos', 'rev_7d', 'Sistemas de equações e polinômios'],
  ],
  '2026-12-19': [
    ['geo_hist_ma', 'novo', 'Economia e sociedade colonial'],
    ['geo_hist_ma', 'rev_15d', 'Litoral maranhense e ecossistemas costeiros'],
    ['geo_hist_ma', 'rev_24h', 'Fundação e formação de São Luís'],
    ['geo_hist_ma', 'rev_7d', 'Povos originários e colonização'],
    ['informatica', 'novo', 'Armazenamento e compartilhamento em nuvem'],
    ['informatica', 'rev_15d', 'Softwares utilitários'],
    ['informatica', 'rev_24h', 'Navegadores e pesquisa avançada'],
    ['informatica', 'rev_7d', 'Redes: internet e intranet'],
    ['redacao', 'pratica', 'Reescrita de frases e períodos'],
  ],
  '2026-12-20': [
    ['simulado', 'prova', '4 - Simulado'],
  ],
  '2026-12-21': [
    ['portugues', 'novo', 'Correlação de tempos e modos verbais'],
    ['portugues', 'rev_15d', 'Flexão nominal e verbal'],
    ['portugues', 'rev_24h', 'Vozes do verbo'],
    ['portugues', 'rev_7d', 'Regência nominal e verbal'],
    ['especificos', 'novo', 'Contagem: princípio fundamental, permutações, arranjos e combinações'],
    ['especificos', 'rev_15d', 'Matemática financeira: porcentagem, juros, descontos e acréscimos'],
    ['especificos', 'rev_24h', 'Geometria analítica'],
    ['especificos', 'rev_7d', 'Funções: equações, inequações e gráficos (polinomiais, exponencial, logarítmica, trigonométricas)'],
  ],
  '2026-12-22': [
    ['geo_hist_ma', 'novo', 'Escravidão indígena e africana'],
    ['geo_hist_ma', 'rev_15d', 'População, dinâmica demográfica, migrações e urbanização'],
    ['geo_hist_ma', 'rev_24h', 'Economia e sociedade colonial'],
    ['geo_hist_ma', 'rev_7d', 'França Equinocial e ocupação portuguesa'],
    ['informatica', 'novo', 'Correio eletrônico'],
    ['informatica', 'rev_15d', 'Editor de textos'],
    ['informatica', 'rev_24h', 'Armazenamento e compartilhamento em nuvem'],
    ['informatica', 'rev_7d', 'Segurança da informação'],
  ],
  '2026-12-23': [
    ['portugues', 'novo', 'Coordenação e subordinação'],
    ['portugues', 'rev_15d', 'Pronomes'],
    ['portugues', 'rev_24h', 'Correlação de tempos e modos verbais'],
    ['portugues', 'rev_7d', 'Emprego do sinal indicativo de crase'],
    ['especificos', 'novo', 'Estatística e probabilidade'],
    ['especificos', 'rev_15d', 'Sequências: progressões aritmética e geométrica'],
    ['especificos', 'rev_24h', 'Contagem: princípio fundamental, permutações, arranjos e combinações'],
    ['especificos', 'rev_7d', 'Geometria plana e espacial'],
  ],
  '2026-12-24': [
    ['geo_hist_ma', 'novo', 'Independência e formação da província'],
    ['geo_hist_ma', 'rev_15d', 'Aspectos econômicos'],
    ['geo_hist_ma', 'rev_24h', 'Escravidão indígena e africana'],
    ['geo_hist_ma', 'rev_7d', 'Fundação e formação de São Luís'],
    ['informatica', 'novo', 'Reuniões virtuais'],
    ['informatica', 'rev_15d', 'Planilhas eletrônicas'],
    ['informatica', 'rev_24h', 'Correio eletrônico'],
    ['informatica', 'rev_7d', 'Navegadores e pesquisa avançada'],
  ],
  '2026-12-25': [
    ['folga', 'folga', 'Natal'],
  ],
  '2026-12-26': [
    ['geo_hist_ma', 'novo', 'Balaiada'],
    ['geo_hist_ma', 'rev_15d', 'Questões ambientais e povos tradicionais'],
    ['geo_hist_ma', 'rev_24h', 'Independência e formação da província'],
    ['geo_hist_ma', 'rev_30d', 'Formação territorial'],
    ['informatica', 'novo', 'LGPD'],
    ['informatica', 'rev_15d', 'Apresentações'],
    ['informatica', 'rev_24h', 'Reuniões virtuais'],
    ['informatica', 'rev_30d', 'Conceitos básicos de hardware e software'],
    ['redacao', 'pratica', 'Dissertação cronometrada'],
  ],
  '2026-12-27': [
    ['simulado', 'prova', '5 - Simulado'],
  ],
  '2026-12-28': [
    ['portugues', 'novo', 'Conectivos'],
    ['portugues', 'rev_15d', 'Morfossintaxe: termos da oração'],
    ['portugues', 'rev_24h', 'Coordenação e subordinação'],
    ['portugues', 'rev_7d', 'Vozes do verbo'],
    ['especificos', 'novo', 'História da matemática aplicada em situações didáticas'],
    ['especificos', 'rev_15d', 'Noções de função: definição, domínio, imagem, crescimento e decrescimento'],
    ['especificos', 'rev_24h', 'Estatística e probabilidade'],
    ['especificos', 'rev_7d', 'Geometria analítica'],
  ],
  '2026-12-29': [
    ['geo_hist_ma', 'novo', 'Produção algodoeira e transformações econômicas'],
    ['geo_hist_ma', 'rev_7d', 'Economia e sociedade colonial'],
    ['geo_hist_ma', 'rev_15d', 'Povos originários e colonização'],
    ['geo_hist_ma', 'rev_24h', 'Balaiada'],
    ['informatica', 'novo', 'Inteligência artificial generativa'],
    ['informatica', 'rev_7d', 'Armazenamento e compartilhamento em nuvem'],
    ['informatica', 'rev_15d', 'Redes: internet e intranet'],
    ['informatica', 'rev_24h', 'LGPD'],
  ],
  '2026-12-30': [
    ['portugues', 'novo', 'Pontuação'],
    ['portugues', 'rev_15d', 'Concordância nominal e verbal'],
    ['portugues', 'rev_30d', 'Ortografia e acentuação gráfica'],
    ['portugues', 'rev_7d', 'Correlação de tempos e modos verbais'],
    ['especificos', 'novo', 'Perspectivas inovadoras no currículo e na avaliação'],
    ['especificos', 'rev_15d', 'Sistemas de equações e polinômios'],
    ['especificos', 'rev_30d', 'Números: operações, múltiplos, divisores, fatores primos, racionais, irracionais e reta real'],
    ['especificos', 'rev_7d', 'Contagem: princípio fundamental, permutações, arranjos e combinações'],
  ],
  '2026-12-31': [
    ['geo_hist_ma', 'novo', 'Maranhão na Primeira República'],
    ['geo_hist_ma', 'rev_30d', 'Localização, limites, divisão político-administrativa e regionalização'],
    ['geo_hist_ma', 'rev_7d', 'Escravidão indígena e africana'],
    ['geo_hist_ma', 'rev_15d', 'França Equinocial e ocupação portuguesa'],
    ['informatica', 'novo', 'Uso responsável da IA'],
    ['informatica', 'rev_30d', 'Dispositivos de entrada, saída e armazenamento'],
    ['informatica', 'rev_7d', 'Correio eletrônico'],
    ['informatica', 'rev_15d', 'Segurança da informação'],
  ],

  // === JANEIRO/2027 ===
  '2027-01-01': [
    ['folga', 'folga', 'Ano Novo'],
  ],
  '2027-01-02': [
    ['geo_hist_ma', 'novo', 'Transformações do século XX'],
    ['geo_hist_ma', 'rev_24h', 'Produção algodoeira e transformações econômicas'],
    ['geo_hist_ma', 'rev_30d', 'Aspectos físicos e naturais'],
    ['geo_hist_ma', 'rev_7d', 'Independência e formação da província'],
    ['informatica', 'novo', 'Transformação digital na administração pública'],
    ['informatica', 'rev_24h', 'Inteligência artificial generativa'],
    ['informatica', 'rev_30d', 'Sistemas operacionais e gerenciamento de arquivos'],
    ['informatica', 'rev_7d', 'Reuniões virtuais'],
    ['redacao', 'pratica', 'Redação Oficial: ofício e memorando'],
  ],
  '2027-01-03': [
    ['simulado', 'prova', '6 - Simulado'],
  ],
  '2027-01-04': [
    ['portugues', 'novo', 'Denotação e conotação'],
    ['portugues', 'rev_15d', 'Regência nominal e verbal'],
    ['portugues', 'rev_24h', 'Conectivos'],
    ['portugues', 'rev_30d', 'Elementos estruturais e formação de palavras'],
    ['especificos', 'novo', 'Metodologias inovadoras no ensino de matemática'],
    ['especificos', 'rev_15d', 'Funções: equações, inequações e gráficos (polinomiais, exponencial, logarítmica, trigonométricas)'],
    ['especificos', 'rev_24h', 'História da matemática aplicada em situações didáticas'],
    ['especificos', 'rev_30d', 'Medidas: sistema métrico decimal e conversões'],
  ],
  '2027-01-05': [
    ['geo_hist_ma', 'novo', 'Industrialização, grandes projetos e infraestrutura'],
    ['geo_hist_ma', 'rev_15d', 'Fundação e formação de São Luís'],
    ['geo_hist_ma', 'rev_24h', 'Maranhão na Primeira República'],
    ['geo_hist_ma', 'rev_30d', 'Litoral maranhense e ecossistemas costeiros'],
    ['informatica', 'rev_15d', 'Navegadores e pesquisa avançada'],
    ['informatica', 'rev_24h', 'Uso responsável da IA'],
    ['informatica', 'rev_30d', 'Softwares utilitários'],
  ],
  '2027-01-06': [
    ['portugues', 'novo', 'Sinonímia e antonímia'],
    ['portugues', 'rev_7d', 'Coordenação e subordinação'],
    ['portugues', 'rev_15d', 'Emprego do sinal indicativo de crase'],
    ['portugues', 'rev_24h', 'Pontuação'],
    ['especificos', 'novo', 'Interdisciplinaridade da matemática com as ciências'],
    ['especificos', 'rev_7d', 'Estatística e probabilidade'],
    ['especificos', 'rev_15d', 'Geometria plana e espacial'],
    ['especificos', 'rev_24h', 'Perspectivas inovadoras no currículo e na avaliação'],
  ],
  '2027-01-07': [
    ['geo_hist_ma', 'novo', 'Maranhão contemporâneo e redemocratização'],
    ['geo_hist_ma', 'rev_7d', 'Balaiada'],
    ['geo_hist_ma', 'rev_15d', 'Economia e sociedade colonial'],
    ['geo_hist_ma', 'rev_24h', 'Transformações do século XX'],
    ['informatica', 'rev_7d', 'LGPD'],
    ['informatica', 'rev_15d', 'Armazenamento e compartilhamento em nuvem'],
    ['informatica', 'rev_24h', 'Transformação digital na administração pública'],
  ],
  '2027-01-08': [
    ['portugues', 'novo', 'Figuras de linguagem'],
    ['portugues', 'rev_30d', 'Morfossintaxe: classes de palavras'],
    ['portugues', 'rev_15d', 'Vozes do verbo'],
    ['portugues', 'rev_30d', 'Flexão nominal e verbal'],
    ['especificos', 'rev_30d', 'Proporcionalidade: grandezas diretas e inversas, regra de três'],
    ['especificos', 'rev_15d', 'Geometria analítica'],
    ['especificos', 'rev_30d', 'Matemática financeira: porcentagem, juros, descontos e acréscimos'],
  ],
  '2027-01-09': [
    ['geo_hist_ma', 'novo', 'Cultura e patrimônio histórico'],
    ['geo_hist_ma', 'rev_30d', 'População, dinâmica demográfica, migrações e urbanização'],
    ['geo_hist_ma', 'rev_7d', 'Produção algodoeira e transformações econômicas'],
    ['geo_hist_ma', 'rev_15d', 'Escravidão indígena e africana'],
    ['informatica', 'rev_30d', 'Editor de textos'],
    ['informatica', 'rev_7d', 'Inteligência artificial generativa'],
    ['informatica', 'rev_15d', 'Correio eletrônico'],
    ['redacao', 'pratica', 'Estrutura do texto dissertativo: tese, argumentos e repertório'],
  ],
  '2027-01-10': [
    ['simulado', 'prova', '7 - Simulado'],
  ],
  '2027-01-11': [
    ['portugues', 'novo', 'Discurso direto, indireto e indireto livre'],
    ['portugues', 'rev_7d', 'Conectivos'],
    ['portugues', 'rev_15d', 'Correlação de tempos e modos verbais'],
    ['portugues', 'rev_24h', 'Denotação e conotação'],
    ['especificos', 'rev_7d', 'História da matemática aplicada em situações didáticas'],
    ['especificos', 'rev_15d', 'Contagem: princípio fundamental, permutações, arranjos e combinações'],
    ['especificos', 'rev_24h', 'Metodologias inovadoras no ensino de matemática'],
  ],
  '2027-01-12': [
    ['geo_hist_ma', 'novo', 'Manifestações populares'],
    ['geo_hist_ma', 'rev_24h', 'Industrialização, grandes projetos e infraestrutura'],
    ['geo_hist_ma', 'rev_30d', 'Aspectos econômicos'],
    ['geo_hist_ma', 'rev_7d', 'Maranhão na Primeira República'],
    ['informatica', 'rev_30d', 'Planilhas eletrônicas'],
    ['informatica', 'rev_7d', 'Uso responsável da IA'],
    ['informatica', 'rev_15d', 'Reuniões virtuais'],
  ],
  '2027-01-13': [
    ['portugues', 'novo', 'Compreensão e interpretação de textos'],
    ['portugues', 'rev_30d', 'Pronomes'],
    ['portugues', 'rev_7d', 'Pontuação'],
    ['portugues', 'rev_15d', 'Coordenação e subordinação'],
    ['especificos', 'rev_30d', 'Sequências: progressões aritmética e geométrica'],
    ['especificos', 'rev_7d', 'Perspectivas inovadoras no currículo e na avaliação'],
    ['especificos', 'rev_15d', 'Estatística e probabilidade'],
  ],
  '2027-01-14': [
    ['geo_hist_ma', 'novo', 'Patrimônio material e imaterial'],
    ['geo_hist_ma', 'rev_15d', 'Independência e formação da província'],
    ['geo_hist_ma', 'rev_24h', 'Maranhão contemporâneo e redemocratização'],
    ['geo_hist_ma', 'rev_30d', 'Questões ambientais e povos tradicionais'],
    ['informatica', 'rev_30d', 'Apresentações'],
    ['informatica', 'rev_7d', 'Transformação digital na administração pública'],
    ['informatica', 'rev_15d', 'LGPD'],
  ],
  '2027-01-15': [
    ['portugues', 'novo', 'Relação do texto com seu contexto histórico'],
    ['portugues', 'rev_30d', 'Morfossintaxe: termos da oração'],
    ['portugues', 'rev_24h', 'Figuras de linguagem'],
    ['portugues', 'rev_30d', 'Concordância nominal e verbal'],
    ['especificos', 'rev_30d', 'Noções de função: definição, domínio, imagem, crescimento e decrescimento'],
    ['especificos', 'rev_30d', 'Sistemas de equações e polinômios'],
    ['especificos', 'rev_7d', 'Metodologias inovadoras no ensino de matemática'],
  ],
  '2027-01-16': [
    ['geo_hist_ma', 'novo', 'Literatura e personalidades maranhenses'],
    ['geo_hist_ma', 'rev_7d', 'Transformações do século XX'],
    ['geo_hist_ma', 'rev_15d', 'Balaiada'],
    ['geo_hist_ma', 'rev_24h', 'Cultura e patrimônio histórico'],
    ['informatica', 'rev_30d', 'Redes: internet e intranet'],
    ['informatica', 'rev_15d', 'Inteligência artificial generativa'],
    ['informatica', 'rev_30d', 'Segurança da informação'],
    ['redacao', 'pratica', 'Coesão e coerência'],
  ],
  '2027-01-17': [
    ['simulado', 'prova', '8 - Simulado'],
  ],
  '2027-01-18': [
    ['portugues', 'novo', 'Intertextualidade'],
    ['portugues', 'rev_7d', 'Denotação e conotação'],
    ['portugues', 'rev_15d', 'Conectivos'],
    ['portugues', 'rev_24h', 'Discurso direto, indireto e indireto livre'],
    ['especificos', 'rev_15d', 'História da matemática aplicada em situações didáticas'],
    ['especificos', 'rev_30d', 'Funções: equações, inequações e gráficos (polinomiais, exponencial, logarítmica, trigonométricas)'],
    ['especificos', 'rev_7d', 'Interdisciplinaridade da matemática com as ciências'],
  ],
  '2027-01-19': [
    ['geo_hist_ma', 'novo', 'Aspectos atuais do Maranhão'],
    ['geo_hist_ma', 'rev_7d', 'Industrialização, grandes projetos e infraestrutura'],
    ['geo_hist_ma', 'rev_15d', 'Produção algodoeira e transformações econômicas'],
    ['geo_hist_ma', 'rev_24h', 'Manifestações populares'],
    ['informatica', 'rev_15d', 'Uso responsável da IA'],
    ['informatica', 'rev_30d', 'Navegadores e pesquisa avançada'],
    ['informatica', 'rev_15d', 'Transformação digital na administração pública'],
  ],
  '2027-01-20': [
    ['portugues', 'novo', 'Redação oficial'],
    ['portugues', 'rev_30d', 'Regência nominal e verbal'],
    ['portugues', 'rev_7d', 'Sinonímia e antonímia'],
    ['portugues', 'rev_15d', 'Pontuação'],
    ['especificos', 'rev_15d', 'Perspectivas inovadoras no currículo e na avaliação'],
    ['especificos', 'rev_30d', 'Geometria plana e espacial'],
    ['especificos', 'rev_30d', 'Geometria analítica'],
  ],
  '2027-01-21': [
    ['geo_hist_ma', 'rev_30d', 'França Equinocial e ocupação portuguesa'],
    ['geo_hist_ma', 'rev_7d', 'Maranhão contemporâneo e redemocratização'],
    ['geo_hist_ma', 'rev_15d', 'Maranhão na Primeira República'],
    ['informatica', 'rev_30d', 'Armazenamento e compartilhamento em nuvem'],
    ['informatica', 'rev_30d', 'Correio eletrônico'],
  ],
  '2027-01-22': [
    ['portugues', 'novo', 'Redação: confronto, reorganização e equivalência de estruturas'],
    ['portugues', 'rev_30d', 'Emprego do sinal indicativo de crase'],
    ['portugues', 'rev_7d', 'Figuras de linguagem'],
    ['portugues', 'rev_24h', 'Relação do texto com seu contexto histórico'],
    ['especificos', 'rev_15d', 'Metodologias inovadoras no ensino de matemática'],
    ['especificos', 'rev_30d', 'Contagem: princípio fundamental, permutações, arranjos e combinações'],
    ['especificos', 'rev_15d', 'Interdisciplinaridade da matemática com as ciências'],
  ],
  '2027-01-23': [
    ['geo_hist_ma', 'rev_30d', 'Fundação e formação de São Luís'],
    ['geo_hist_ma', 'rev_7d', 'Cultura e patrimônio histórico'],
    ['geo_hist_ma', 'rev_15d', 'Transformações do século XX'],
    ['informatica', 'rev_30d', 'Reuniões virtuais'],
    ['redacao', 'pratica', 'Introdução e conclusão'],
  ],
  '2027-01-24': [
    ['simulado', 'prova', '9 - Simulado'],
  ],
  '2027-01-25': [
    ['portugues', 'rev_7d', 'Discurso direto, indireto e indireto livre'],
    ['portugues', 'rev_15d', 'Denotação e conotação'],
    ['portugues', 'rev_24h', 'Intertextualidade'],
    ['especificos', 'rev_30d', 'Estatística e probabilidade'],
  ],
  '2027-01-26': [
    ['geo_hist_ma', 'rev_7d', 'Manifestações populares'],
    ['geo_hist_ma', 'rev_15d', 'Industrialização, grandes projetos e infraestrutura'],
    ['geo_hist_ma', 'rev_24h', 'Aspectos atuais do Maranhão'],
    ['informatica', 'rev_30d', 'LGPD'],
    ['informatica', 'rev_60d', 'Conceitos básicos de hardware e software'],
  ],
  '2027-01-27': [
    ['portugues', 'rev_30d', 'Correlação de tempos e modos verbais'],
    ['portugues', 'rev_7d', 'Compreensão e interpretação de textos'],
    ['portugues', 'rev_15d', 'Sinonímia e antonímia'],
    ['especificos', 'rev_60d', 'Números: operações, múltiplos, divisores, fatores primos, racionais, irracionais e reta real'],
    ['especificos', 'rev_30d', 'História da matemática aplicada em situações didáticas'],
  ],
  '2027-01-28': [
    ['geo_hist_ma', 'rev_30d', 'Escravidão indígena e africana'],
    ['geo_hist_ma', 'rev_7d', 'Patrimônio material e imaterial'],
    ['geo_hist_ma', 'rev_15d', 'Maranhão contemporâneo e redemocratização'],
    ['informatica', 'rev_60d', 'Dispositivos de entrada, saída e armazenamento'],
    ['informatica', 'rev_30d', 'Inteligência artificial generativa'],
  ],
  '2027-01-29': [
    ['portugues', 'rev_30d', 'Coordenação e subordinação'],
    ['portugues', 'rev_7d', 'Relação do texto com seu contexto histórico'],
    ['portugues', 'rev_15d', 'Figuras de linguagem'],
    ['especificos', 'rev_30d', 'Perspectivas inovadoras no currículo e na avaliação'],
    ['especificos', 'rev_60d', 'Medidas: sistema métrico decimal e conversões'],
  ],
  '2027-01-30': [
    ['geo_hist_ma', 'rev_30d', 'Independência e formação da província'],
    ['geo_hist_ma', 'rev_7d', 'Literatura e personalidades maranhenses'],
    ['geo_hist_ma', 'rev_15d', 'Cultura e patrimônio histórico'],
    ['informatica', 'rev_30d', 'Uso responsável da IA'],
    ['informatica', 'rev_60d', 'Sistemas operacionais e gerenciamento de arquivos'],
    ['redacao', 'pratica', 'Reescrita de frases e períodos'],
  ],
  '2027-01-31': [
    ['simulado', 'prova', '10 - Simulado'],
  ],

  // === FEVEREIRO/2027 ===
  '2027-02-01': [
    ['portugues', 'rev_7d', 'Intertextualidade'],
    ['portugues', 'rev_15d', 'Discurso direto, indireto e indireto livre'],
    ['portugues', 'rev_60d', 'Ortografia e acentuação gráfica'],
    ['especificos', 'rev_60d', 'Proporcionalidade: grandezas diretas e inversas, regra de três'],
  ],
  '2027-02-02': [
    ['geo_hist_ma', 'rev_7d', 'Aspectos atuais do Maranhão'],
    ['geo_hist_ma', 'rev_15d', 'Manifestações populares'],
    ['geo_hist_ma', 'rev_60d', 'Localização, limites, divisão político-administrativa e regionalização'],
    ['informatica', 'rev_30d', 'Transformação digital na administração pública'],
    ['informatica', 'rev_60d', 'Softwares utilitários'],
  ],
  '2027-02-03': [
    ['portugues', 'rev_30d', 'Conectivos'],
    ['portugues', 'rev_7d', 'Redação oficial'],
    ['portugues', 'rev_15d', 'Compreensão e interpretação de textos'],
    ['especificos', 'rev_60d', 'Matemática financeira: porcentagem, juros, descontos e acréscimos'],
    ['especificos', 'rev_30d', 'Metodologias inovadoras no ensino de matemática'],
  ],
  '2027-02-04': [
    ['geo_hist_ma', 'rev_30d', 'Produção algodoeira e transformações econômicas'],
    ['geo_hist_ma', 'rev_15d', 'Patrimônio material e imaterial'],
    ['geo_hist_ma', 'rev_30d', 'Maranhão na Primeira República'],
    ['informatica', 'rev_60d', 'Editor de textos'],
  ],
  '2027-02-05': [
    ['portugues', 'rev_30d', 'Pontuação'],
    ['portugues', 'rev_60d', 'Elementos estruturais e formação de palavras'],
    ['portugues', 'rev_7d', 'Redação: confronto, reorganização e equivalência de estruturas'],
    ['especificos', 'rev_30d', 'Interdisciplinaridade da matemática com as ciências'],
    ['especificos', 'rev_60d', 'Sequências: progressões aritmética e geométrica'],
  ],
  '2027-02-06': [
    ['geo_hist_ma', 'rev_60d', 'Aspectos físicos e naturais'],
    ['geo_hist_ma', 'rev_15d', 'Literatura e personalidades maranhenses'],
    ['geo_hist_ma', 'rev_30d', 'Transformações do século XX'],
    ['informatica', 'rev_60d', 'Planilhas eletrônicas'],
    ['redacao', 'pratica', 'Dissertação cronometrada'],
  ],
  '2027-02-07': [
    ['simulado', 'prova', '11 - Simulado'],
  ],
  '2027-02-08': [
    ['portugues', 'rev_15d', 'Intertextualidade'],
    ['portugues', 'rev_60d', 'Flexão nominal e verbal'],
    ['portugues', 'rev_30d', 'Denotação e conotação'],
    ['especificos', 'rev_60d', 'Noções de função: definição, domínio, imagem, crescimento e decrescimento'],
  ],
  '2027-02-09': [
    ['geo_hist_ma', 'rev_15d', 'Aspectos atuais do Maranhão'],
    ['geo_hist_ma', 'rev_60d', 'População, dinâmica demográfica, migrações e urbanização'],
    ['geo_hist_ma', 'rev_30d', 'Industrialização, grandes projetos e infraestrutura'],
    ['informatica', 'rev_60d', 'Apresentações'],
  ],
  '2027-02-10': [
    ['portugues', 'rev_15d', 'Redação oficial'],
    ['portugues', 'rev_30d', 'Sinonímia e antonímia'],
    ['portugues', 'rev_60d', 'Pronomes'],
    ['especificos', 'rev_60d', 'Sistemas de equações e polinômios'],
  ],
  '2027-02-11': [
    ['geo_hist_ma', 'rev_30d', 'Maranhão contemporâneo e redemocratização'],
    ['geo_hist_ma', 'rev_60d', 'Aspectos econômicos'],
    ['geo_hist_ma', 'rev_30d', 'Cultura e patrimônio histórico'],
    ['informatica', 'rev_60d', 'Redes: internet e intranet'],
  ],
  '2027-02-12': [
    ['portugues', 'rev_15d', 'Redação: confronto, reorganização e equivalência de estruturas'],
    ['portugues', 'rev_30d', 'Figuras de linguagem'],
    ['portugues', 'rev_60d', 'Morfossintaxe: termos da oração'],
    ['especificos', 'rev_60d', 'Funções: equações, inequações e gráficos (polinomiais, exponencial, logarítmica, trigonométricas)'],
  ],
  '2027-02-13': [
    ['geo_hist_ma', 'rev_60d', 'Questões ambientais e povos tradicionais'],
    ['geo_hist_ma', 'rev_60d', 'Povos originários e colonização'],
    ['geo_hist_ma', 'rev_30d', 'Manifestações populares'],
    ['informatica', 'rev_60d', 'Segurança da informação'],
    ['redacao', 'pratica', 'Redação Oficial: ofício e memorando'],
  ],
  '2027-02-14': [
    ['simulado', 'prova', '12 - Simulado'],
  ],
  '2027-02-15': [
    ['portugues', 'rev_60d', 'Concordância nominal e verbal'],
    ['portugues', 'rev_30d', 'Discurso direto, indireto e indireto livre'],
    ['portugues', 'rev_30d', 'Compreensão e interpretação de textos'],
    ['especificos', 'rev_60d', 'Geometria plana e espacial'],
  ],
  '2027-02-16': [
    ['geo_hist_ma', 'rev_30d', 'Patrimônio material e imaterial'],
    ['geo_hist_ma', 'rev_60d', 'França Equinocial e ocupação portuguesa'],
    ['geo_hist_ma', 'rev_30d', 'Literatura e personalidades maranhenses'],
    ['informatica', 'rev_60d', 'Navegadores e pesquisa avançada'],
  ],
  '2027-02-17': [
    ['portugues', 'rev_60d', 'Regência nominal e verbal'],
    ['portugues', 'rev_30d', 'Relação do texto com seu contexto histórico'],
    ['portugues', 'rev_60d', 'Emprego do sinal indicativo de crase'],
    ['especificos', 'rev_60d', 'Geometria analítica'],
  ],
  '2027-02-18': [
    ['geo_hist_ma', 'rev_60d', 'Fundação e formação de São Luís'],
    ['geo_hist_ma', 'rev_60d', 'Economia e sociedade colonial'],
    ['geo_hist_ma', 'rev_30d', 'Aspectos atuais do Maranhão'],
    ['informatica', 'rev_60d', 'Armazenamento e compartilhamento em nuvem'],
  ],
  '2027-02-19': [
    ['portugues', 'rev_60d', 'Vozes do verbo'],
    ['portugues', 'rev_30d', 'Intertextualidade'],
    ['portugues', 'rev_30d', 'Redação oficial'],
    ['especificos', 'rev_60d', 'Contagem: princípio fundamental, permutações, arranjos e combinações'],
  ],
  '2027-02-20': [
    ['geo_hist_ma', 'rev_60d', 'Escravidão indígena e africana'],
    ['informatica', 'rev_60d', 'Correio eletrônico'],
    ['redacao', 'pratica', 'Estrutura do texto dissertativo: tese, argumentos e repertório'],
  ],
  '2027-02-21': [
    ['simulado', 'prova', '13 - Simulado'],
  ],
  '2027-02-22': [
    ['portugues', 'rev_60d', 'Correlação de tempos e modos verbais'],
    ['portugues', 'rev_30d', 'Redação: confronto, reorganização e equivalência de estruturas'],
    ['portugues', 'rev_60d', 'Coordenação e subordinação'],
    ['especificos', 'rev_60d', 'Estatística e probabilidade'],
  ],
  '2027-02-23': [
    ['geo_hist_ma', 'rev_60d', 'Independência e formação da província'],
    ['informatica', 'rev_60d', 'Reuniões virtuais'],
  ],
  '2027-02-25': [
    ['geo_hist_ma', 'rev_60d', 'Balaiada'],
    ['informatica', 'rev_60d', 'LGPD'],
  ],
  '2027-02-26': [
    ['portugues', 'rev_60d', 'Conectivos'],
    ['especificos', 'rev_60d', 'História da matemática aplicada em situações didáticas'],
  ],
  '2027-02-27': [
    ['geo_hist_ma', 'rev_60d', 'Produção algodoeira e transformações econômicas'],
    ['informatica', 'rev_60d', 'Inteligência artificial generativa'],
    ['redacao', 'pratica', 'Coesão e coerência'],
  ],
  '2027-02-28': [
    ['simulado', 'prova', '14 - Simulado'],
  ],

  // === MARÇO/2027 ===
  '2027-03-01': [
    ['portugues', 'rev_60d', 'Pontuação'],
    ['especificos', 'rev_60d', 'Perspectivas inovadoras no currículo e na avaliação'],
  ],
  '2027-03-02': [
    ['geo_hist_ma', 'rev_60d', 'Maranhão na Primeira República'],
    ['informatica', 'rev_60d', 'Uso responsável da IA'],
  ],
  '2027-03-04': [
    ['geo_hist_ma', 'rev_60d', 'Transformações do século XX'],
    ['informatica', 'rev_60d', 'Transformação digital na administração pública'],
  ],
  '2027-03-05': [
    ['portugues', 'rev_60d', 'Denotação e conotação'],
    ['especificos', 'rev_60d', 'Metodologias inovadoras no ensino de matemática'],
  ],
  '2027-03-06': [
    ['geo_hist_ma', 'rev_60d', 'Industrialização, grandes projetos e infraestrutura'],
    ['redacao', 'pratica', 'Introdução e conclusão'],
  ],
  '2027-03-07': [
    ['simulado', 'prova', '15 - Simulado'],
  ],
  '2027-03-08': [
    ['portugues', 'rev_60d', 'Sinonímia e antonímia'],
    ['especificos', 'rev_60d', 'Interdisciplinaridade da matemática com as ciências'],
  ],
  '2027-03-09': [
    ['geo_hist_ma', 'rev_60d', 'Maranhão contemporâneo e redemocratização'],
  ],
  '2027-03-10': [
    ['portugues', 'rev_60d', 'Figuras de linguagem'],
  ],
  '2027-03-11': [
    ['geo_hist_ma', 'rev_60d', 'Cultura e patrimônio histórico'],
  ],
  '2027-03-12': [
    ['portugues', 'rev_60d', 'Discurso direto, indireto e indireto livre'],
  ],
  '2027-03-13': [
    ['geo_hist_ma', 'rev_60d', 'Manifestações populares'],
    ['redacao', 'pratica', 'Reescrita de frases e períodos'],
  ],
  '2027-03-14': [
    ['simulado', 'prova', '16 - Simulado'],
  ],
  '2027-03-15': [
    ['portugues', 'rev_60d', 'Compreensão e interpretação de textos'],
  ],
  '2027-03-16': [
    ['geo_hist_ma', 'rev_60d', 'Patrimônio material e imaterial'],
  ],
  '2027-03-17': [
    ['portugues', 'rev_60d', 'Relação do texto com seu contexto histórico'],
  ],
  '2027-03-18': [
    ['geo_hist_ma', 'rev_60d', 'Literatura e personalidades maranhenses'],
  ],
  '2027-03-19': [
    ['portugues', 'rev_60d', 'Intertextualidade'],
  ],
  '2027-03-20': [
    ['geo_hist_ma', 'rev_60d', 'Aspectos atuais do Maranhão'],
    ['redacao', 'pratica', 'Dissertação cronometrada'],
  ],
  '2027-03-21': [
    ['simulado', 'prova', '17 - Simulado'],
  ],
  '2027-03-22': [
    ['portugues', 'rev_60d', 'Redação oficial'],
  ],
  '2027-03-24': [
    ['portugues', 'rev_60d', 'Redação: confronto, reorganização e equivalência de estruturas'],
  ],
  '2027-03-26': [
    ['folga', 'folga', 'Sexta-feira Santa'],
  ],
  '2027-03-27': [
    ['redacao', 'pratica', 'Redação Oficial: ofício e memorando'],
  ],
  '2027-03-28': [
    ['simulado', 'prova', '18 - Simulado Integral (cronometrado, simula o dia da prova)'],
  ],

  // === ABRIL/2027 ===
  '2027-04-03': [
    ['redacao', 'pratica', 'Revisão leve de modelos e estrutura (sem produção)'],
  ],
  '2027-04-04': [
    ['simulado', 'prova', 'SEDUC-MA (dia da prova)'],
  ],
};

export function createInitialScheduleCards(): StudyCard[] {
  const cards: StudyCard[] = [];
  const dates = Object.keys(RAW_SCHEDULE_BY_DATE).sort();

  for (const date of dates) {
    const entries = RAW_SCHEDULE_BY_DATE[date];
    entries.forEach(([subject, kind, title], idx) => {
      const mat = subject === 'geo_hist_ma' ? GEO_HIST_MATERIALS[title] : undefined;
      const isNewLesson = kind === 'novo';
      const hasGeoNoMaterial =
        subject === 'geo_hist_ma' &&
        (title === 'Maranhão contemporâneo e redemocratização' || title === 'Aspectos atuais do Maranhão');

      const hasVideo = isNewLesson && !hasGeoNoMaterial;
      const hasPdf = isNewLesson && !hasGeoNoMaterial;
      const isSimuladoOrFolga =
        subject === 'simulado' || subject === 'folga' || kind === 'prova' || kind === 'folga';

      cards.push({
        id: `seduc-${date}-${idx + 1}`,
        date,
        subject,
        subjectLabel: SUBJECT_META[subject].label,
        kind,
        kindLabel: KIND_LABELS[kind],
        title,
        materialPdf: mat?.pdf,
        materialVideo: mat?.video,
        hasVideo,
        hasPdf,
        hasQuestions: !isSimuladoOrFolga,
        videoDone: false,
        pdfDone: false,
        questionsDone: false,
        completed: false,
        order: idx,
        trackedSeconds: 0,
        estimatedMinutes: 0,
        isCustom: false,
      });
    });
  }

  return cards;
}
