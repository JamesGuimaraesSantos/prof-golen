/**
 * Aplicação principal — Bot do Prof. Golen (100% IA via WebLLM)
 */
import {
  NOME_PERSONAGEM,
  aplicarSotaqueGolen,
  ehMensagemCurta,
  gerarSaudacaoInicial,
  identificarInterlocutor,
  sortearBronca,
  sortearContinuacao
} from "./perfil.js";
import { WebLLMEngine } from "./webllm-engine.js";
import { Personagem } from "./personagem.js";
import { Som } from "./som.js";

const STORAGE_NOME_KEY = "profgolen_nome";

const els = {
  chatLog: document.getElementById("chat-log"),
  chatEmpty: document.getElementById("chat-empty"),
  chatEmptyTitle: document.getElementById("chat-empty-title"),
  chatEmptyHint: document.getElementById("chat-empty-hint"),
  nameForm: document.getElementById("name-form"),
  nameInput: document.getElementById("name-input"),
  btnUserBadge: document.getElementById("btn-user-badge"),
  userBadgeName: document.getElementById("user-badge-name"),
  btnExportChat: document.getElementById("btn-export-chat"),
  btnClearChat: document.getElementById("btn-clear-chat"),
  btnSound: document.getElementById("btn-sound"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  chatSend: document.getElementById("chat-send"),
  quickPrompts: document.getElementById("quick-prompts"),
  characterPanel: document.getElementById("character-panel"),
  speechBubble: document.getElementById("speech-bubble"),
  speechText: document.getElementById("speech-text"),
  questionTimer: document.getElementById("question-timer"),
  timerLabel: document.getElementById("timer-label"),
  timerBarFill: document.getElementById("timer-bar-fill"),
  characterStage: document.getElementById("character-stage"),
  characterImg: document.getElementById("character-img"),
  statePill: document.getElementById("state-pill"),
  modelSelect: document.getElementById("model-select"),
  btnLoadLlm: document.getElementById("btn-load-llm"),
  progressBanner: document.getElementById("progress-banner"),
  progressLabel: document.getElementById("progress-label"),
  progressPct: document.getElementById("progress-pct"),
  progressFill: document.getElementById("progress-fill"),
  progressHint: document.getElementById("progress-hint")
};

const personagem = new Personagem(
  els.characterStage,
  els.characterImg,
  els.characterPanel,
  els.statePill,
  els.speechBubble
);

const llm = new WebLLMEngine();
const som = new Som();
const historico = [];
const registroConversa = [];

let nomeUsuario = "";
let saudacaoEnviada = false;

try {
  const salvo = window.localStorage.getItem(STORAGE_NOME_KEY);
  if (salvo && els.nameInput) {
    els.nameInput.value = salvo;
  }
} catch {
  // ignora indisponibilidade de localStorage
}

function nomeAutorUsuario() {
  return nomeUsuario || "Você";
}

function atualizarBadgeUsuario() {
  if (!els.btnUserBadge || !els.userBadgeName) return;
  if (nomeUsuario) {
    els.userBadgeName.textContent = nomeUsuario;
    els.btnUserBadge.hidden = false;
  } else {
    els.btnUserBadge.hidden = true;
  }
}

async function darBoasVindasPersonalizadas() {
  if (saudacaoEnviada || !llm.ready || !nomeUsuario) return;
  saudacaoEnviada = true;
  const pessoa = identificarInterlocutor(nomeUsuario);
  const saudacao = aplicarSotaqueGolen(gerarSaudacaoInicial(nomeUsuario));
  const estadoInicial =
    pessoa?.id === "wallace"
      ? "irritado"
      : ["mateus", "ulysses", "andre", "luchini", "georgia"].includes(pessoa?.id)
        ? "empolgado"
        : "falando";
  historico.push({ role: "assistant", content: saudacao });
  registrarMensagem(
    NOME_PERSONAGEM,
    "assistant",
    saudacao,
    `saudacao-inicial · ${pessoa?.id || "visitante"}`
  );
  adicionarMensagemChat(NOME_PERSONAGEM, saudacao, "bot");
  await escreverNoBalao(saudacao, estadoInicial);
  els.chatInput.focus();
}

function sincronizarEstadoChat() {
  if (llm.ready && nomeUsuario) {
    if (els.chatEmpty) els.chatEmpty.hidden = true;
    definirChatTravado(false, `Escreva para o Prof. Golen, ${nomeUsuario}...`);
    darBoasVindasPersonalizadas();
    return;
  }

  if (llm.ready && !nomeUsuario) {
    definirChatTravado(true, "Digite seu nome acima para liberar o chat...");
    if (els.chatEmpty) els.chatEmpty.hidden = false;
    if (els.nameForm) els.nameForm.hidden = false;
    if (els.chatEmptyTitle) {
      els.chatEmptyTitle.textContent = "Prof. Golen acordou! Digite seu nome para liberar o chat:";
    }
    els.nameInput?.focus();
    return;
  }

  if (!llm.ready && nomeUsuario) {
    definirChatTravado(true, "Carregue o modelo lá em cima para conversar...");
    if (els.chatEmpty) els.chatEmpty.hidden = false;
    if (els.nameForm) els.nameForm.hidden = true;
    if (els.chatEmptyTitle) {
      els.chatEmptyTitle.textContent = `Olá, ${nomeUsuario}! Clique em "Acordar Prof. Golen" lá em cima para começar.`;
    }
    return;
  }

  definirChatTravado(true, "Digite seu nome acima e acorde o Prof. Golen...");
  if (els.chatEmpty) els.chatEmpty.hidden = false;
  if (els.nameForm) els.nameForm.hidden = false;
  if (els.chatEmptyTitle) {
    els.chatEmptyTitle.textContent = "Quem vai conversar com o Prof. Golen?";
  }
}

els.nameForm?.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const digitado = (els.nameInput?.value || "").trim();
  if (!digitado) return;
  nomeUsuario = digitado;
  try {
    window.localStorage.setItem(STORAGE_NOME_KEY, nomeUsuario);
  } catch {
    // ignora
  }
  atualizarBadgeUsuario();
  sincronizarEstadoChat();
});

els.btnUserBadge?.addEventListener("click", () => {
  if (ocupado) return;
  cancelarBronca();
  cancelarContinuacao();
  historico.length = 0;
  registroConversa.length = 0;
  saudacaoEnviada = false;
  atualizarBotaoExportar();
  for (const row of els.chatLog.querySelectorAll(".msg-row")) {
    row.remove();
  }
  if (els.nameInput) {
    els.nameInput.value = nomeUsuario;
  }
  nomeUsuario = "";
  atualizarBadgeUsuario();
  sincronizarEstadoChat();
  els.nameInput?.focus();
  els.nameInput?.select();
});

function formatarHora(date = new Date()) {
  return date.toTimeString().slice(0, 8);
}

function atualizarBotaoExportar() {
  if (!els.btnExportChat) return;
  els.btnExportChat.disabled = registroConversa.length === 0;
}

function registrarMensagem(autor, role, texto, meta = "") {
  registroConversa.push({
    hora: formatarHora(),
    autor,
    role,
    texto,
    meta
  });
  atualizarBotaoExportar();
}

function baixarConversa() {
  if (registroConversa.length === 0) return;

  const agora = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stampArquivo = `${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())}_${pad(agora.getHours())}-${pad(agora.getMinutes())}`;
  const dataLegivel = `${pad(agora.getDate())}/${pad(agora.getMonth() + 1)}/${agora.getFullYear()} ${formatarHora(agora)}`;
  const modeloUsado = llm.modelId || els.modelSelect?.value || "desconhecido";

  const linhas = [
    "=== Conversa com Prof. Golen ===",
    `Data: ${dataLegivel}`,
    `Usuário: ${nomeAutorUsuario()}`,
    `Modelo: ${modeloUsado}`,
    `Mensagens: ${registroConversa.length}`,
    "==================================",
    ""
  ];

  for (const item of registroConversa) {
    const tagMeta = item.meta ? ` (${item.meta})` : "";
    linhas.push(`[${item.hora}] ${item.autor.toUpperCase()}${tagMeta}:`);
    linhas.push(item.texto);
    linhas.push("");
  }

  const blob = new Blob([linhas.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `conversa-prof-golen-${stampArquivo}.txt`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

els.btnExportChat?.addEventListener("click", baixarConversa);
atualizarBotaoExportar();

function atualizarBotaoSom() {
  if (!els.btnSound) return;
  els.btnSound.textContent = som.ativo ? "🔊" : "🔇";
  els.btnSound.classList.toggle("muted", !som.ativo);
  els.btnSound.title = som.ativo ? "Desligar sons" : "Ligar sons";
}

els.btnSound?.addEventListener("click", () => {
  som.alternar();
  atualizarBotaoSom();
});
atualizarBotaoSom();

let ocupado = false;
let typewriterToken = 0;
let broncaInterval = null;
let continuacaoTimeout = null;
let turnosDesdeUltimaBronca = 2;
let ultimaContinuacao = "";

const TEMPO_BRONCA_SEGUNDOS = 6;

function definirChatTravado(travado, placeholder) {
  els.chatInput.disabled = travado;
  els.chatSend.disabled = travado;
  if (placeholder) {
    els.chatInput.placeholder = placeholder;
  }
  for (const chip of els.quickPrompts.querySelectorAll(".chip")) {
    chip.disabled = travado;
  }
}

function cancelarContinuacao() {
  if (continuacaoTimeout) {
    window.clearTimeout(continuacaoTimeout);
    continuacaoTimeout = null;
  }
}

function cancelarBronca() {
  if (broncaInterval) {
    window.clearInterval(broncaInterval);
    broncaInterval = null;
  }
  if (els.questionTimer) {
    els.questionTimer.hidden = true;
    els.questionTimer.classList.remove("urgent");
  }
  if (els.timerBarFill) {
    els.timerBarFill.style.width = "100%";
  }
}

/**
 * Só ativa o cronômetro de 6s quando for REALMENTE uma pergunta difícil de física,
 * de forma aleatória e com intervalo mínimo entre uma bronca e outra.
 */
function agendarBroncaSePerguntaDificil(resposta) {
  cancelarBronca();
  if (!resposta || !resposta.perguntaDificil) return;

  const ehWallace = resposta.interlocutorId === "wallace";
  const cooldownMinimo = ehWallace ? 1 : 2;
  if (turnosDesdeUltimaBronca < cooldownMinimo) return;

  // Com o Wallace, Prof. Golen pega bem mais pesado no cronômetro!
  const chance = ehWallace ? 0.8 : resposta.modoId === "desafiar" ? 0.55 : 0.38;
  if (Math.random() > chance) return;

  turnosDesdeUltimaBronca = 0;

  const tokenEsperado = typewriterToken;
  let restantes = TEMPO_BRONCA_SEGUNDOS;

  const atualizarUI = () => {
    if (!els.questionTimer) return;
    els.questionTimer.hidden = false;
    els.questionTimer.classList.toggle("urgent", restantes <= 2);
    if (els.timerLabel) {
      els.timerLabel.textContent = `⏱ Prof. Golen esperando resposta: ${restantes}s`;
    }
    if (els.timerBarFill) {
      els.timerBarFill.style.width = `${Math.max(0, (restantes / TEMPO_BRONCA_SEGUNDOS) * 100)}%`;
    }
    som.tocarTicTac(restantes <= 2);
  };

  atualizarUI();

  broncaInterval = window.setInterval(async () => {
    if (ocupado || tokenEsperado !== typewriterToken) {
      cancelarBronca();
      return;
    }

    restantes -= 1;
    if (restantes > 0) {
      atualizarUI();
      return;
    }

    cancelarBronca();
    som.tocarBronca();
    const bronca = sortearBronca(nomeUsuario);
    historico.push({ role: "assistant", content: bronca });
    registrarMensagem(NOME_PERSONAGEM, "assistant", bronca, "irritado · bronca-tempo");
    adicionarMensagemChat(NOME_PERSONAGEM, bronca, "bot");
    await escreverNoBalao(bronca, "irritado");
  }, 1000);
}

/**
 * Guia a conversa com uma segunda mensagem natural (ex.: depois de um "bom dia",
 * ele responde o bom dia e logo em seguida pergunta se vc estudou algum assunto).
 */
function agendarContinuacaoSeApropriado(mensagemUsuario, resposta) {
  cancelarContinuacao();
  if (!resposta) return;

  const ehSaudacao = resposta.modoId === "saudacao";
  const ehCurtaSemPergunta =
    ehMensagemCurta(mensagemUsuario) &&
    resposta.modoId !== "ofensa" &&
    !resposta.texto.includes("?");

  if (!ehSaudacao && !(ehCurtaSemPergunta && Math.random() < 0.45)) {
    return;
  }

  const tokenEsperado = typewriterToken;
  const atrasoMs = ehSaudacao ? 1250 : 1650;

  continuacaoTimeout = window.setTimeout(async () => {
    continuacaoTimeout = null;
    // Se o usuário já começou a digitar ou mandou outra mensagem, não interrompe
    if (ocupado || tokenEsperado !== typewriterToken || els.chatInput.value.trim().length > 0) {
      return;
    }

    const textoBruto = sortearContinuacao(ultimaContinuacao, nomeUsuario);
    ultimaContinuacao = textoBruto;
    const texto = aplicarSotaqueGolen(textoBruto);

    historico.push({ role: "assistant", content: texto });
    registrarMensagem(NOME_PERSONAGEM, "assistant", texto, "falando · puxar-assunto");
    adicionarMensagemChat(NOME_PERSONAGEM, texto, "bot");
    await escreverNoBalao(texto, "falando");
  }, atrasoMs);
}

function adicionarMensagemChat(autor, texto, classe) {
  if (els.chatEmpty) {
    els.chatEmpty.hidden = true;
  }

  const row = document.createElement("div");
  row.className = `msg-row ${classe}`;

  if (classe === "bot") {
    const av = document.createElement("img");
    av.className = "msg-avatar";
    av.src = "assets/personagem/idle.png";
    av.alt = "";
    row.appendChild(av);
  }

  const div = document.createElement("div");
  div.className = `msg ${classe}`;

  const spanAutor = document.createElement("span");
  spanAutor.className = "msg-author";
  spanAutor.textContent = autor;

  const spanBody = document.createElement("span");
  spanBody.textContent = texto;

  div.append(spanAutor, spanBody);
  row.appendChild(div);
  els.chatLog.appendChild(row);
  els.chatLog.scrollTop = els.chatLog.scrollHeight;
}

/**
 * Escreve no balão letra por letra (efeito máquina de escrever)
 * enquanto o personagem anima o estado correspondente.
 */
function escreverNoBalao(texto, estadoFinal) {
  const meuToken = ++typewriterToken;
  els.speechText.textContent = "";
  els.speechText.classList.add("typing");

  const estadoDurante =
    estadoFinal === "irritado" || estadoFinal === "empolgado"
      ? estadoFinal
      : "falando";
  personagem.setEstado(estadoDurante);

  return new Promise((resolve) => {
    let i = 0;
    const velocidade = texto.length > 220 ? 16 : 24;

    const passo = () => {
      if (meuToken !== typewriterToken) {
        resolve();
        return;
      }
      i += 1;
      els.speechText.textContent = texto.slice(0, i);
      els.speechText.scrollTop = els.speechText.scrollHeight;
      if (texto[i - 1] && texto[i - 1] !== " ") {
        som.tocarTecla();
      }

      if (i < texto.length) {
        window.setTimeout(passo, velocidade);
      } else {
        els.speechText.classList.remove("typing");
        const pausa = estadoFinal === "falando" ? 900 : 3200;
        window.setTimeout(() => {
          if (meuToken === typewriterToken && !ocupado) {
            personagem.setEstado("idle");
          }
        }, pausa);
        resolve();
      }
    };

    passo();
  });
}

async function enviarMensagem(texto) {
  const limpo = texto.trim();
  if (!limpo || ocupado || !llm.ready || !nomeUsuario) return;

  cancelarBronca();
  cancelarContinuacao();
  ocupado = true;
  turnosDesdeUltimaBronca += 1;
  els.chatInput.value = "";
  definirChatTravado(true, "Prof. Golen está pensando...");

  const autor = nomeAutorUsuario();
  adicionarMensagemChat(autor, limpo, "user");
  historico.push({ role: "user", content: limpo });
  registrarMensagem(autor, "user", limpo);

  personagem.setEstado("pensando");
  els.speechText.textContent = "...";
  els.speechText.classList.add("typing");

  let respostaFinal = null;
  try {
    const resposta = await llm.gerar(limpo, historico.slice(0, -1), nomeUsuario);
    respostaFinal = resposta;
    historico.push({ role: "assistant", content: resposta.texto });
    registrarMensagem(
      NOME_PERSONAGEM,
      "assistant",
      resposta.texto,
      `${resposta.estado} · ${resposta.modoId}`
    );
    adicionarMensagemChat(NOME_PERSONAGEM, resposta.texto, "bot");
    await escreverNoBalao(resposta.texto, resposta.estado);
  } catch (err) {
    console.error("Erro ao gerar resposta no WebLLM:", err);
    const msgErr = String(err?.message || err);
    if (/ModelNotLoaded|Device was lost|AbortError|GPUBuffer/i.test(msgErr)) {
      llm.ready = false;
      atualizarBotaoCarregar();
      definirChatTravado(true, "A GPU reiniciou — clique em 'Acordar Prof. Golen' para recarregar do cache.");
      const aviso =
        "Ehhhh a placa de vídeo travou aqui (pouca memória GPU) - clica em 'Acordar Prof. Golen' de novo que carrega rápido do cache!";
      registrarMensagem(NOME_PERSONAGEM, "assistant", aviso, "erro-gpu");
      adicionarMensagemChat(NOME_PERSONAGEM, aviso, "bot");
      await escreverNoBalao(aviso, "irritado");
    } else {
      const aviso = "Ehhhh deu um problema aqui na minha cabeça (erro no WebGPU) - tenta mandar de novo.";
      registrarMensagem(NOME_PERSONAGEM, "assistant", aviso, "erro-webgpu");
      adicionarMensagemChat(NOME_PERSONAGEM, aviso, "bot");
      await escreverNoBalao(aviso, "irritado");
    }
  } finally {
    ocupado = false;
    if (llm.ready && nomeUsuario) {
      definirChatTravado(false, `Escreva para o Prof. Golen, ${nomeUsuario}...`);
      els.chatInput.focus();
      agendarBroncaSePerguntaDificil(respostaFinal);
      agendarContinuacaoSeApropriado(limpo, respostaFinal);
    }
  }
}

function atualizarBotaoCarregar() {
  if (llm.ready) {
    els.btnLoadLlm.textContent = "IA pronta ✓";
    els.btnLoadLlm.disabled = true;
    els.btnLoadLlm.classList.add("ready");
    els.modelSelect.disabled = false;
  } else if (llm.loading) {
    els.btnLoadLlm.textContent = "Baixando...";
    els.btnLoadLlm.disabled = true;
    els.btnLoadLlm.classList.remove("ready");
    els.modelSelect.disabled = true;
  } else {
    els.btnLoadLlm.textContent = "Acordar Prof. Golen";
    els.btnLoadLlm.disabled = false;
    els.btnLoadLlm.classList.remove("ready");
    els.modelSelect.disabled = false;
  }
}

els.modelSelect.addEventListener("change", () => {
  if (llm.ready && els.modelSelect.value !== llm.modelId) {
    cancelarBronca();
    cancelarContinuacao();
    llm.ready = false;
    definirChatTravado(true, "Clique em 'Acordar Prof. Golen' para carregar o novo modelo...");
    els.progressBanner.hidden = false;
    els.progressLabel.textContent = "Modelo alterado — clique em 'Acordar Prof. Golen' para carregar.";
    els.progressPct.textContent = "";
    els.progressFill.classList.remove("indeterminate");
    els.progressFill.style.width = "0%";
    atualizarBotaoCarregar();
  }
});

els.btnLoadLlm.addEventListener("click", async () => {
  const modelId = els.modelSelect.value;
  els.progressBanner.hidden = false;
  els.progressLabel.textContent = `Baixando ${modelId}...`;
  els.progressPct.textContent = "0%";
  els.progressFill.style.width = "0%";
  els.progressFill.classList.add("indeterminate");
  definirChatTravado(true, "Baixando modelo no navegador — aguarde...");
  personagem.setEstado("pensando");
  atualizarBotaoCarregar();

  try {
    await llm.carregar(modelId, ({ progress, text }) => {
      const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
      els.progressLabel.textContent = text;
      els.progressPct.textContent = `${pct}%`;
      if (pct > 0) {
        els.progressFill.classList.remove("indeterminate");
        els.progressFill.style.width = `${pct}%`;
      }
      atualizarBotaoCarregar();
    });

    els.progressFill.classList.remove("indeterminate");
    els.progressFill.style.width = "100%";
    els.progressLabel.textContent = "Prof. Golen acordado e rodando 100% na sua GPU!";
    els.progressPct.textContent = "100%";
    som.tocarAcordou();
    atualizarBotaoCarregar();
    sincronizarEstadoChat();

    window.setTimeout(() => {
      els.progressBanner.hidden = true;
    }, 3000);
  } catch (err) {
    els.progressFill.classList.remove("indeterminate");
    els.progressFill.style.width = "0%";
    els.progressLabel.textContent = "Não foi possível carregar o WebLLM";
    els.progressPct.textContent = "";
    els.progressHint.textContent = err?.message || String(err);
    personagem.setEstado("irritado");
    atualizarBotaoCarregar();
  }
});

/* Eventos de envio e sugestões */
els.chatForm.addEventListener("submit", (ev) => {
  ev.preventDefault();
  enviarMensagem(els.chatInput.value);
});

els.quickPrompts.addEventListener("click", (ev) => {
  const btn = ev.target.closest(".chip");
  if (!btn || btn.disabled) return;
  enviarMensagem(btn.dataset.msg || btn.textContent);
});

els.btnClearChat?.addEventListener("click", () => {
  cancelarBronca();
  cancelarContinuacao();
  historico.length = 0;
  registroConversa.length = 0;
  saudacaoEnviada = false;
  atualizarBotaoExportar();
  for (const row of els.chatLog.querySelectorAll(".msg-row")) {
    row.remove();
  }
  if (llm.ready && nomeUsuario) {
    if (els.chatEmpty) els.chatEmpty.hidden = true;
    els.speechText.textContent = `OK ${nomeUsuario} - apagamos tudo da lousa. Pode começar de novo.`;
    personagem.setEstado("idle");
  } else {
    sincronizarEstadoChat();
  }
});

/* Estado inicial: travado até informar o nome e carregar o modelo */
atualizarBadgeUsuario();
sincronizarEstadoChat();
if (!WebLLMEngine.suportaWebGPU()) {
  els.progressLabel.textContent = "WebGPU não detectado neste navegador";
  els.progressHint.textContent =
    "Abra no Chrome, Edge ou Brave com WebGPU habilitado (no Linux: chrome://flags/#enable-unsafe-webgpu e #enable-vulkan).";
}
atualizarBotaoCarregar();

/* Prévia rápida via hash (#demo=irritado|empolgado|pensando|conversa) */
const hash = window.location.hash;
if (hash.startsWith("#demo=")) {
  const modo = hash.slice(6);
  if (modo === "conversa") {
    adicionarMensagemChat("Você", "Professor, e a minha dissertação?", "user");
    registrarMensagem("Você", "user", "Professor, e a minha dissertação?");
    const r =
      "Conta comigo - vamos nessa esquema de tarefas -semanais. E melhor começar com coisas simples - mim da 2-3 dias que eu vou ler tudo de novo.";
    adicionarMensagemChat(NOME_PERSONAGEM, r, "bot");
    registrarMensagem(NOME_PERSONAGEM, "assistant", r, "falando · demo");
    els.speechText.textContent = r;
    personagem.setEstado("falando");
  } else if (["idle", "pensando", "falando", "irritado", "empolgado"].includes(modo)) {
    personagem.setEstado(modo);
    if (modo === "irritado") {
      els.speechText.textContent =
        "Ehhhh nao quero entrar nisso agora - vc sabe o que é derivada de Schwarz primeiro? Pois entao!";
    } else if (modo === "empolgado") {
      els.speechText.textContent =
        "Diferente de 6v temos 10 classes diferentes de 19v - os artigos do J. Suzuki e do Lukyanov-Zamolodchikov sao fantásticas! Alias ontem perdi o dia inteiro com Ivan Kostov vendo IA.";
    }
  }
}
