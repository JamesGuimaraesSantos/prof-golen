/**
 * Motor Leve (Fallback instantâneo com nomes de autores reais e mudanças
 * bruscas de assunto sem aviso).
 */
import {
  aplicarSotaqueGolen,
  sortearModo,
  sortearRecusa,
  sortearTema,
  extrairEstadoETexto
} from "./perfil.js";

const ABERTURAS = {
  falando: ["OI - ", "Ok - ", "Blza - ", "Olha - ", "Sim claro - ", "Bom - digamos - "],
  irritado: ["Ehhhh - ", "NAO - olha - ", "Porém espera aí - ", "Nao entendi - ", "Vc tá falando sério? "],
  empolgado: ["Ótimo! ", "Excelente - ", "Ah SIM - ", "Imagina só - ", "Olha - "]
};

const BLOCOS_POR_ASSUNTO = [
  {
    match: /disserta[cç][aã]o|tcc|tese|mestrado|monografia|cap[ií]tulo|ap[eê]ndice/i,
    estado: "falando",
    respostas: [
      "Conta comigo - vamos nessa esquema de tarefas -semanais. E melhor começar com coisas simples - da uma olhada no De Franchesco primeiro e mim da 2-3 dias que eu vou ler tudo de novo.",
      "Eu li seu texto - porém tem que primeiro mim organizar e faser as minhas sugestões. Nao precisa mandar nada absolutamente perfeito - e importante de nao ter erros conceituais. Ontem estava relendo um artigo do J. Suzuki e lembrei de um detalhe no apêndice.",
      "Apresentação de meu modo a ver - e mais difícil de faser que escrever o texto. Os conceitos que fazem parte desta problema precisam ser explicados de maneira mais simples - vc sabe - a ordem de contar nao está simplesmente seguindo a estrutura do texto..."
    ]
  },
  {
    match: /reuni[aã]o|hor[aá]rio|amanh[aã]|marcar|encontrar|agenda|quarta|quinta|sexta/i,
    estado: "falando",
    respostas: [
      "Esta semana está complicada para mim - eu tem que organizar a minha agenda - poderia ser digamos na quinta das 13.15 ate 14.30? Caso tá ok pra vc mim confirma.",
      "OK - marcado - porém curta nao mais de 40 min pois depois eu tem que sair. Vc já pegou o livro do Stanley de fenômenos críticos? Preciso dele pra aula.",
      "PORÉM hoje nao vai dar - estou enrolado terminando escrever um artigo e preparando notas. Vamos deixar pra semana que vem - digamos às 10.30 - ok ?"
    ]
  },
  {
    match: /ode|im|v[eé]rtice|19v|6v|yang|baxter|bethe|integr[aá]ve/i,
    estado: "empolgado",
    respostas: [
      "Sobre modelos de 19 v - eu nao achei ainda uma introdução pedagógica. Para 6 v existe - ate para 8 v tambem - PORÉM diferente de 6v temos 10 classes diferentes de 19v! Os artigos do J. Suzuki e do Bazhanov-Lukyanov-Zamolodchikov sao essenciais aqui.",
      "Na parte de ODE/IM - olha a revisão do Dorey e Tateo na pg. 7 - os operadores T e Q de Baxter aparecem tanto em modelos de vértices quanto em CFT - e quando M<1 dá level crossing... .....................esta é uma longa história!",
      "Sobre parte de fusão - eu estou usando equivalência dos modelos de vértices clássicos em d=2 com Heisenberg-XXZ de spin 1/2 e spin 1. Para começar e sect 2 do Lukyanov e Zamolodchikov - depois o Katsushi Ito fez toda a parte numérica com TBA."
    ]
  },
  {
    match: /cft|conforme|virasoro|schwarz|wzw|kac|moody|grupo qu[aâ]ntico|holograf|glueball/i,
    estado: "empolgado",
    respostas: [
      "Concentra nesta semana em CFT bi-dimensionais - Álgebra de Virasoro, derivada de Schwarz e carga central. Claro o livro do De Franchesco serve - mas vc sabe mesmo como sai a carga central no artigo do Belavin, Polyakov e Zamolodchikov? Explica pra mim!",
      "Nosso problema vem de longe - equivalência holográfica - espectro deste ODE dá massas de glueballs em 4 dimensões. Imagina quanto tempo levei para entender isso - eu aprendi física matemática igual aprendi faz mais de 60 anos andar na bicicleta - andando e caindo etc.",
      "Simetrias locais do tipo Virasoro e Kac-Moody - como no artigo do Knizhnik e Zamolodchikov - sao a arma principal nos pontos críticos. Da uma olhada lá primeiro e depois falamos."
    ]
  },
  {
    match: /ia|intelig[eê]ncia artificial|claude|gpt|gemini|bot|rob[oô]/i,
    estado: "empolgado",
    respostas: [
      "To aprendendo de usar os diferentes possibilidades de uso de IA - o Ivan Kostov me mostrou como ele está usando na pesquisa e sem nenhuma dúvida a aceleração sao fantásticas - eu estou testemunha!",
      "Blza usa e fica exigente com a IA - e como quase dirigir um carro. Eu vou reformular os problemas bem compactos e vou passar para ele trabalhar - esta pago por isso ... PORÉM sempre tem que checar as contas do Baxter na mão!"
    ]
  },
  {
    match: /nota|prova|lista|exerc[ií]cio|aula|cancel/i,
    estado: "falando",
    respostas: [
      "Avisa por favor que aula de amanhã está cancelada - PORÉM na quarta feira das 12.30 vamos ter aula -SIM. E tenta fazer a lista antes - qualquer duvidas me escreva.",
      "Sobre prova - eu vou resolver mais um exercício e tirar dúvidas da Lista 2. Caso vc já fez -blza - eu vou ver nas suas notas."
    ]
  }
];

const DESAFIOS = [
  "Mas espera aí - vc sabe o que é tensor de energia-momento e como gera a álgebra de Virasoro no De Franchesco? Explica para mim primeiro.",
  "Antes de perguntar isso - vc já deduziu a relação T-Q de Baxter para o modelo de 6 vértices? Pois entao - volta lá e da uma olhada.",
  "Qual é exatamente a diferença entre 6v e 19v nas equações de Yang-Baxter? Até o J. Suzuki sofreu com isso - nao adianta pular etapas.",
  "Vc sabe o que é derivada de Schwarz e por que aparece carga central no Belavin-Polyakov-Zamolodchikov? Mim responde isso primeiro."
];

/* Viradas bruscas SEM avisar que mudou de assunto */
const VIRADAS_BRUSCAS = [
  "O Ivan Kostov me ligou outro dia falando de uma solução nova em modelos de matrizes - incrível como ele enxerga essas coisas rápido. E eu aprendi quase tudo (ate física matemática) de jeito como aprendi faz mais de 60 anos andar na bicicleta - andando e caindo etc.",
  "Numa viagem que eu fiz há uns anos fiquei no avião inteiro tentando lembrar uma fórmula do Lukyanov e Zamolodchikov - no final era só uma mudança de variável em x=0... enfim - te vou contar uma outra vez.",
  "Ontem perdi quase o dia inteiro conferindo umas raízes de Bethe do artigo do Katsushi Ito - apareceu um termo a mais no potencial escalar que nao muda o comportamento no infinito. Vc já tomou café hoje?",
  "Eu estava procurando meu livro do Stanley sobre fenômenos críticos - emprestei faz meses e ninguém devolve. Mas o artigo do Dorey e Tateo de 2007 explica tudo bem mais compacto."
];

const FRASES_PERDIDAS = [
  "Pois veja - no Dorey e Tateo quando M<1 dá problema com espectra - maioria fica complexa no plano M-E_n - chamado de level crossing - e daí na parte de QCD pragmático... bom - enfim - mim da 2-3 dias que eu organizo isso direito.",
  "O problema e que no limite contínuo tem duas equações integráveis - tipo Sine-Gordon complexo do Lukyanov - porém com diferentes condições de contorno twistados... espera - onde eu estava mesmo? Ah sim - da uma olhada nos artigos.",
  "Porque digamos - fusão de dois spin 1/2 dá spin 1 - que e modelo de 19 vértices - o J. Suzuki já tinha visto uma parte disso - mas tem 10 soluções independentes e nao todas ainda conhecidos - então se vc junta com WKB exato..."
];

function escolher(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function gerarRespostaLeve(mensagemUsuario, historico = []) {
  const txt = (mensagemUsuario || "").trim();

  // Detecta pergunta repetida -> irrita fácil!
  const ultimasUser = historico.filter((m) => m.role === "user").slice(-3);
  const repetiu = ultimasUser.some(
    (m) => m.content.toLowerCase().trim() === txt.toLowerCase()
  );
  if (repetiu) {
    return extrairEstadoETexto(
      "[irritado] Vc já perguntou isso agora mesmo! Nao vou ficar repetindo - da uma olhada no que eu já escrevi - estou enrolado nas outras atividades."
    );
  }

  // Chance de recusa rápida
  if (Math.random() < 0.14) {
    return extrairEstadoETexto(sortearRecusa(), "irritado");
  }

  // 1) Procura gancho temático direto
  for (const bloco of BLOCOS_POR_ASSUNTO) {
    if (bloco.match.test(txt)) {
      const base = escolher(bloco.respostas);
      const extra =
        Math.random() < 0.28
          ? " " + escolher(VIRADAS_BRUSCAS)
          : Math.random() < 0.2
            ? " " + escolher(DESAFIOS)
            : "";
      return {
        estado: bloco.estado,
        texto: aplicarSotaqueGolen(base + extra)
      };
    }
  }

  // 2) Sem gatilho específico: roleta de modos
  const modo = sortearModo();
  const tema = sortearTema();

  if (modo.id === "recusar") {
    return extrairEstadoETexto(sortearRecusa(), "irritado");
  }

  if (modo.id === "desafiar") {
    const resp = escolher(ABERTURAS.irritado) + escolher(DESAFIOS);
    return { estado: "irritado", texto: aplicarSotaqueGolen(resp) };
  }

  if (modo.id === "divagar") {
    const resp = escolher(ABERTURAS.empolgado) + escolher(VIRADAS_BRUSCAS);
    return { estado: "empolgado", texto: aplicarSotaqueGolen(resp) };
  }

  if (modo.id === "incompreensivel") {
    const resp = escolher(ABERTURAS.empolgado) + escolher(FRASES_PERDIDAS);
    return { estado: "empolgado", texto: aplicarSotaqueGolen(resp) };
  }

  const resp =
    escolher(ABERTURAS.falando) +
    `isso tem que olhar com calma - digamos ligado a ${tema}. Mim da 2-3 dias para mim organizar - enquanto isso da uma olhada na literatura e me de retorno.`;
  return { estado: "falando", texto: aplicarSotaqueGolen(resp) };
}
