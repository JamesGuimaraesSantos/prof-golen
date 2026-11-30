/**
 * Aplicação principal — Bot do Prof. Golen (100% IA via WebLLM)
 */
import { NOME_PERSONAGEM, sortearBronca } from "./perfil.js";
import { WebLLMEngine } from "./webllm-engine.js";
import { Personagem } from "./personagem.js";
import { Som } from "./som.js";

const els = {
  chatLog: document.getElementById("chat-log"),
  chatEmpty: document.getElementById("chat-empty"),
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

function agendarBroncaSePerguntou(textoResposta) {
  cancelarBronca();
  // Se o Prof. Golen fez uma pergunta (contém '?'), dá 5 segundos com cronômetro + barra visível!
  if (!textoResposta || !textoResposta.includes("?")) return;

  const tokenEsperado = typewriterToken;
  let restantes = 5;

  const atualizarUI = () => {
    if (!els.questionTimer) return;
    els.questionTimer.hidden = false;
    els.questionTimer.classList.toggle("urgent", restantes <= 2);
    if (els.timerLabel) {
      els.timerLabel.textContent = `⏱ Prof. Golen esperando resposta: ${restantes}s`;
    }
    if (els.timerBarFill) {
      els.timerBarFill.style.width = `${Math.max(0, (restantes / 5) * 100)}%`;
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
    const bronca = sortearBronca();
    historico.push({ role: "assistant", content: bronca });
    adicionarMensagemChat(NOME_PERSONAGEM, bronca, "bot");
    await escreverNoBalao(bronca, "irritado");
  }, 1000);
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
  if (!limpo || ocupado || !llm.ready) return;

  cancelarBronca();
  ocupado = true;
  els.chatInput.value = "";
  definirChatTravado(true, "Prof. Golen está pensando...");

  adicionarMensagemChat("Você", limpo, "user");
  historico.push({ role: "user", content: limpo });

  personagem.setEstado("pensando");
  els.speechText.textContent = "...";
  els.speechText.classList.add("typing");

  let textoFinal = "";
  try {
    const resposta = await llm.gerar(limpo, historico.slice(0, -1));
    textoFinal = resposta.texto;
    historico.push({ role: "assistant", content: resposta.texto });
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
      adicionarMensagemChat(NOME_PERSONAGEM, aviso, "bot");
      await escreverNoBalao(aviso, "irritado");
    } else {
      const aviso = "Ehhhh deu um problema aqui na minha cabeça (erro no WebGPU) - tenta mandar de novo.";
      adicionarMensagemChat(NOME_PERSONAGEM, aviso, "bot");
      await escreverNoBalao(aviso, "irritado");
    }
  } finally {
    ocupado = false;
    if (llm.ready) {
      definirChatTravado(false, "Escreva para o Prof. Golen...");
      els.chatInput.focus();
      agendarBroncaSePerguntou(textoFinal);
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
    definirChatTravado(false, "Escreva para o Prof. Golen...");

    const saudacao =
      "OI - pode falar - porém rápido pois eu tem que terminar escrever umas notas sobre 19 vértices...";
    adicionarMensagemChat(NOME_PERSONAGEM, saudacao, "bot");
    await escreverNoBalao(saudacao, "falando");
    els.chatInput.focus();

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
  historico.length = 0;
  for (const row of els.chatLog.querySelectorAll(".msg-row")) {
    row.remove();
  }
  if (els.chatEmpty) {
    els.chatEmpty.hidden = false;
  }
  if (llm.ready) {
    els.speechText.textContent = "OK - apagamos tudo da lousa. Pode começar de novo.";
    personagem.setEstado("idle");
  }
});

/* Estado inicial: travado até o modelo carregar */
definirChatTravado(true, "Carregue o modelo para conversar com o Prof. Golen...");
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
    const r =
      "Conta comigo - vamos nessa esquema de tarefas -semanais. E melhor começar com coisas simples - mim da 2-3 dias que eu vou ler tudo de novo.";
    adicionarMensagemChat(NOME_PERSONAGEM, r, "bot");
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
