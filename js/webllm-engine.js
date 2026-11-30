/**
 * Motor WebLLM 100% IA rodando no navegador via WebGPU.
 * Usa @mlc-ai/web-llm via ESM CDN (zero servidor, pronto para GitHub Pages).
 */
import {
  EXEMPLOS_APROVADOS,
  aplicarSotaqueGolen,
  ehPerguntaDificil,
  escolherModoParaMensagem,
  extrairEstadoETexto,
  identificarInterlocutor,
  montarSystemPrompt,
  sortearTema
} from "./perfil.js";

const WEBLLM_CDN = "https://esm.run/@mlc-ai/web-llm";

export class WebLLMEngine {
  constructor() {
    this.engine = null;
    this.modelId = null;
    this.loading = false;
    this.ready = false;
  }

  static suportaWebGPU() {
    return typeof navigator !== "undefined" && "gpu" in navigator;
  }

  async carregar(modelId, onProgress) {
    if (!WebLLMEngine.suportaWebGPU()) {
      throw new Error(
        "Seu navegador não está com WebGPU ativo. Use Chrome, Edge ou Brave com WebGPU habilitado em um PC/celular compatível."
      );
    }

    this.loading = true;
    this.ready = false;

    try {
      onProgress?.({ progress: 0, text: "Conectando ao WebLLM..." });
      const webllm = await import(WEBLLM_CDN);

      const ehPequeno = /0\.5B/i.test(modelId);
      // Janela de 4096 nos modelos 1.5B/3B/7B (e 2048 no 0.5B) evita estourar contexto em conversas longas
      this.contextWindow = ehPequeno ? 2048 : 4096;
      const chatOpts = {
        context_window_size: this.contextWindow
      };

      const maxTentativas = 4;
      let ultimoErro = null;

      for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
        try {
          this.engine = await webllm.CreateMLCEngine(
            modelId,
            {
              initProgressCallback: (report) => {
                onProgress?.({
                  progress: typeof report.progress === "number" ? report.progress : 0,
                  text: report.text || "Baixando modelo..."
                });
              }
            },
            chatOpts
          );
          ultimoErro = null;
          break;
        } catch (err) {
          ultimoErro = err;
          const msg = String(err?.message || err);
          const ehErroRede = /network|http2|fetch|cache|failed to fetch|load/i.test(msg);
          if (!ehErroRede || tentativa === maxTentativas) {
            throw err;
          }
          onProgress?.({
            progress: 0,
            text: `Conexão oscilou no Hugging Face — retomando download (tentativa ${tentativa + 1}/${maxTentativas})...`
          });
          await new Promise((r) => setTimeout(r, 1500));
        }
      }

      if (ultimoErro) throw ultimoErro;

      this.modelId = modelId;
      this.ready = true;
      return true;
    } finally {
      this.loading = false;
    }
  }

  _selecionarExemplos(mensagemUsuario, modoId, quantidade) {
    const escolhidos = [];
    const pegarSe = (pred) => {
      const achado = EXEMPLOS_APROVADOS.find((e) => pred(e) && !escolhidos.includes(e));
      if (achado && escolhidos.length < quantidade) escolhidos.push(achado);
    };

    if (modoId === "ofensa") {
      pegarSe((e) => /velho chato/i.test(e.user));
    } else if (modoId === "saudacao") {
      pegarSe((e) => /bom dia/i.test(e.user));
    }

    if (/claude|clade|\bia\b|intelig[eê]ncia artificial/i.test(mensagemUsuario)) {
      pegarSe((e) => /claude/i.test(e.user));
    }

    const restantes = EXEMPLOS_APROVADOS.filter((e) => !escolhidos.includes(e)).sort(
      () => Math.random() - 0.5
    );
    while (escolhidos.length < quantidade && restantes.length) {
      escolhidos.push(restantes.shift());
    }
    return escolhidos;
  }

  async gerar(mensagemUsuario, historico = [], nomeUsuario = "") {
    if (!this.ready || !this.engine) {
      throw new Error("Modelo ainda não carregado.");
    }

    const ehPequeno = /0\.5B/i.test(this.modelId || "");
    const ehGrande = /7B|8B|9B/i.test(this.modelId || "");
    const modo = escolherModoParaMensagem(mensagemUsuario, nomeUsuario);
    const pessoa = identificarInterlocutor(nomeUsuario);
    const tema = sortearTema();
    const systemPrompt = montarSystemPrompt(modo, tema, nomeUsuario);

    const numExemplos = ehPequeno ? 1 : ehGrande ? 3 : 2;
    const maxHistorico = ehPequeno ? 4 : ehGrande ? 10 : 8;
    const maxTokens =
      modo.id === "saudacao" ? 90 : ehPequeno ? 150 : ehGrande ? 260 : 220;

    const montarMensagens = (qtdEx, qtdHist) => {
      const fewShot = this._selecionarExemplos(mensagemUsuario, modo.id, qtdEx);
      const msgs = [{ role: "system", content: systemPrompt }];
      for (const ex of fewShot) {
        msgs.push({ role: "user", content: ex.user });
        msgs.push({ role: "assistant", content: ex.assistant });
      }
      for (const msg of historico.slice(-qtdHist)) {
        msgs.push({ role: msg.role, content: msg.content });
      }
      msgs.push({ role: "user", content: mensagemUsuario });
      return msgs;
    };

    const estimarTokens = (msgs) =>
      msgs.reduce((acc, m) => acc + Math.ceil((m.content?.length || 0) / 2.6) + 8, 0);

    const limitePrompt = (this.contextWindow || 4096) - maxTokens - 160;
    let qtdEx = numExemplos;
    let qtdHist = maxHistorico;
    let messages = montarMensagens(qtdEx, qtdHist);

    // Garante margem de segurança para nunca estourar context_window_size
    while (estimarTokens(messages) > limitePrompt && (qtdHist > 2 || qtdEx > 0)) {
      if (qtdHist > 2) {
        qtdHist -= 2;
      } else {
        qtdEx -= 1;
      }
      messages = montarMensagens(qtdEx, qtdHist);
    }

    const gerarCom = (msgs) =>
      this.engine.chat.completions.create({
        messages: msgs,
        temperature: modo.id === "saudacao" ? 0.72 : 0.85,
        top_p: 0.9,
        frequency_penalty: 0.35,
        presence_penalty: 0.2,
        max_tokens: maxTokens
      });

    let reply;
    try {
      reply = await gerarCom(messages);
    } catch (err) {
      if (/ContextWindowSizeExceededError|Prompt tokens exceed/i.test(String(err?.message || err))) {
        // Fallback automático: corta histórico e exemplos pela metade e tenta de novo
        const reduzidas = montarMensagens(0, Math.min(2, historico.length));
        reply = await gerarCom(reduzidas);
      } else {
        throw err;
      }
    }

    const bruto = reply?.choices?.[0]?.message?.content || "";
    const parsed = extrairEstadoETexto(bruto, modo.estadoPadrao, modo.id);
    const textoFinal = aplicarSotaqueGolen(parsed.texto);

    return {
      estado:
        modo.id === "ofensa"
          ? "irritado"
          : pessoa?.id === "wallace" && modo.id === "desafiar"
            ? "irritado"
            : parsed.estado,
      texto: textoFinal,
      modoId: modo.id,
      interlocutorId: pessoa?.id || "visitante",
      perguntaDificil: ehPerguntaDificil(textoFinal, modo.id)
    };
  }
}
