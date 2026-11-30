/**
 * Aplicação principal — Bot do Prof. Golen
 */
import { NOME_PERSONAGEM, sortearBronca } from "./perfil.js";
import { gerarRespostaLeve } from "./markov.js";
import { WebLLMEngine } from "./webllm-engine.js";
import { Personagem } from "./personagem.js";

const els = {
  chatLog: document.getElementById("chat-log"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  chatSend: document.getElementById("chat-send"),
  quickPrompts: document.getElementById("quick-prompts"),
  speechBubble: document.getElementById("speech-bubble"),
  speechText: document.getElementById("speech-text"),
  questionTimer: document.getElementById("question-timer"),
  characterStage: document.getElementById("character-stage"),
  characterImg: document.getElementById("character-img"),
  characterPlaceholder: document.getElementById("character-placeholder"),
  statePill: document.getElementById("state-pill"),
  btnModeLeve: document.getElementById("btn-mode-leve"),
  btnModeLlm: document.getElementById("btn-mode-llm"),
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
  els.characterPlaceholder,
  els.statePill,
  els.speechBubble
);

const llm = new WebLLMEngine();
const historico = [];

let modoAtivo = "leve"; // "leve" | "llm"
let ocupado = false;
let typewriterToken = 0;
let broncaInterval = null;

function cancelarBronca() {
  if (broncaInterval) {
    window.clearInterval(broncaInterval);
    broncaInterval = null;
  }
  if (els.questionTimer) {
    els.questionTimer.hidden = true;
    els.questionTimer.classList.remove("urgent");
    els.questionTimer.textContent = "";
  }
}

function agendarBroncaSePerguntou(textoResposta) {
  cancelarBronca();
  // Se o Prof. Golen fez uma pergunta (contém '?'), dá 5 segundos com cronômetro visível!
  if (!textoResposta || !textoResposta.includes("?")) return;

  const tokenEsperado = typewriterToken;
  let restantes = 5;

  const atualizarUI = () => {
    if (!els.questionTimer) return;
    els.questionTimer.hidden = false;
    els.questionTimer.classList.toggle("urgent", restantes <= 2);
    els.questionTimer.textContent = `⏱ Prof. Golen esperando resposta: ${restantes}s`;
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
    const bronca = sortearBronca();
    historico.push({ role: "assistant", content: bronca });
    adicionarMensagemChat(NOME_PERSONAGEM, bronca, "bot");
    await escreverNoBalao(bronca, "irritado");
  }, 1000);
}

function adicionarMensagemChat(autor, texto, classe) {
  const div = document.createElement("div");
  div.className = `msg ${classe}`;

  const spanAutor = document.createElement("span");
  spanAutor.className = "msg-author";
  spanAutor.textContent = autor;

  const spanBody = document.createElement("span");
  spanBody.textContent = texto;

  div.append(spanAutor, spanBody);
  els.chatLog.appendChild(div);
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

  // Durante a escrita: irritado/empolgado mantêm a expressão forte; senão alterna boca falando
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

      if (i < texto.length) {
        window.setTimeout(passo, velocidade);
      } else {
        els.speechText.classList.remove("typing");
        // Mantém a expressão forte por alguns segundos antes de voltar ao idle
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
  if (!limpo || ocupado) return;

  cancelarBronca();
  ocupado = true;
  els.chatInput.value = "";
  els.chatSend.disabled = true;

  adicionarMensagemChat("Você", limpo, "user");
  historico.push({ role: "user", content: limpo });

  personagem.setEstado("pensando");
  els.speechText.textContent = "...";
  els.speechText.classList.add("typing");

  let textoFinal = "";
  try {
    let resposta;
    if (modoAtivo === "llm" && llm.ready) {
      resposta = await llm.gerar(limpo, historico.slice(0, -1));
    } else {
      // Pequena pausa natural no Modo Leve para parecer que está lendo/pensando
      await new Promise((r) => window.setTimeout(r, 420 + Math.random() * 350));
      resposta = gerarRespostaLeve(limpo, historico.slice(0, -1));
    }

    textoFinal = resposta.texto;
    historico.push({ role: "assistant", content: resposta.texto });
    adicionarMensagemChat(NOME_PERSONAGEM, resposta.texto, "bot");
    await escreverNoBalao(resposta.texto, resposta.estado);
  } catch (err) {
    console.error("Erro ao gerar resposta:", err);
    const fallback = gerarRespostaLeve(limpo, historico.slice(0, -1));
    textoFinal = fallback.texto;
    historico.push({ role: "assistant", content: fallback.texto });
    adicionarMensagemChat(NOME_PERSONAGEM, fallback.texto, "bot");
    await escreverNoBalao(fallback.texto, fallback.estado);
  } finally {
    ocupado = false;
    els.chatSend.disabled = false;
    els.chatInput.focus();
    agendarBroncaSePerguntou(textoFinal);
  }
}

/* Troca de modo: Leve <-> WebLLM */
function atualizarBotoesModo() {
  const ehLlm = modoAtivo === "llm";
  els.btnModeLeve.classList.toggle("active", !ehLlm);
  els.btnModeLlm.classList.toggle("active", ehLlm);
  els.modelSelect.hidden = !ehLlm;
  els.btnLoadLlm.hidden = !ehLlm;

  if (ehLlm && llm.ready) {
    els.btnLoadLlm.textContent = "IA pronta ✓";
    els.btnLoadLlm.disabled = true;
  } else if (ehLlm && llm.loading) {
    els.btnLoadLlm.textContent = "Baixando...";
    els.btnLoadLlm.disabled = true;
  } else {
    els.btnLoadLlm.textContent = "Carregar IA";
    els.btnLoadLlm.disabled = false;
  }
}

els.btnModeLeve.addEventListener("click", () => {
  modoAtivo = "leve";
  atualizarBotoesModo();
});

els.btnModeLlm.addEventListener("click", () => {
  modoAtivo = "llm";
  atualizarBotoesModo();
  if (!WebLLMEngine.suportaWebGPU()) {
    els.progressBanner.hidden = false;
    els.progressLabel.textContent = "WebGPU indisponível neste navegador";
    els.progressPct.textContent = "";
    els.progressFill.style.width = "0%";
    els.progressHint.textContent =
      "Use Chrome ou Edge atualizado no computador para rodar o LLM local — ou continue no Modo Leve (já funcionando!).";
  }
});

els.modelSelect.addEventListener("change", () => {
  if (llm.ready && els.modelSelect.value !== llm.modelId) {
    llm.ready = false;
    atualizarBotoesModo();
  }
});

els.btnLoadLlm.addEventListener("click", async () => {
  const modelId = els.modelSelect.value;
  els.progressBanner.hidden = false;
  els.progressLabel.textContent = `Iniciando ${modelId}...`;
  els.progressPct.textContent = "0%";
  els.progressFill.style.width = "2%";
  atualizarBotoesModo();

  try {
    await llm.carregar(modelId, ({ progress, text }) => {
      const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));
      els.progressLabel.textContent = text;
      els.progressPct.textContent = `${pct}%`;
      els.progressFill.style.width = `${pct}%`;
      atualizarBotoesModo();
    });

    els.progressLabel.textContent = "Modelo pronto no navegador! Agora o Prof. Golen está rodando com IA real.";
    els.progressPct.textContent = "100%";
    els.progressFill.style.width = "100%";
    atualizarBotoesModo();

    window.setTimeout(() => {
      els.progressBanner.hidden = true;
    }, 3500);
  } catch (err) {
    els.progressLabel.textContent = "Não foi possível carregar o WebLLM";
    els.progressPct.textContent = "";
    els.progressHint.textContent = err?.message || String(err);
    atualizarBotoesModo();
  }
});

/* Eventos de envio e sugestões */
els.chatForm.addEventListener("submit", (ev) => {
  ev.preventDefault();
  enviarMensagem(els.chatInput.value);
});

els.quickPrompts.addEventListener("click", (ev) => {
  const btn = ev.target.closest(".chip");
  if (!btn) return;
  enviarMensagem(btn.dataset.msg || btn.textContent);
});

/* Mensagem inicial no histórico */
const saudacaoInicial =
  "OI - pode falar - porém rápido pois eu tem que terminar escrever umas notas sobre 19 vértices...";
adicionarMensagemChat(NOME_PERSONAGEM, saudacaoInicial, "bot");
atualizarBotoesModo();

/* Suporte a prévia rápida via hash (#demo=irritado|empolgado|pensando|conversa) */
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
