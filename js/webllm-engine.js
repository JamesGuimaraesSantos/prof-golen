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
      const ehGrande = /7B|8B|9B/i.test(modelId);
      // Ajusta context_window_size conforme o porte do modelo para equilibrar VRAM e memória de conversa
      const chatOpts = {
        context_window_size: ehPequeno ? 1536 : ehGrande ? 3072 : 2048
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
    const modo = escolherModoParaMensagem(mensagemUsuario);
    const tema = sortearTema();
    const systemPrompt = montarSystemPrompt(modo, tema, nomeUsuario);

    const numExemplos = ehPequeno ? 1 : ehGrande ? 4 : 3;
    const maxHistorico = ehPequeno ? 2 : ehGrande ? 8 : 6;
    const maxTokens =
      modo.id === "saudacao" ? 90 : ehPequeno ? 140 : ehGrande ? 240 : 210;

    const fewShot = this._selecionarExemplos(mensagemUsuario, modo.id, numExemplos);

    const messages = [{ role: "system", content: systemPrompt }];

    for (const ex of fewShot) {
      messages.push({ role: "user", content: ex.user });
      messages.push({ role: "assistant", content: ex.assistant });
    }

    const recentes = historico.slice(-maxHistorico);
    for (const msg of recentes) {
      messages.push({ role: msg.role, content: msg.content });
    }

    messages.push({ role: "user", content: mensagemUsuario });

    const reply = await this.engine.chat.completions.create({
      messages,
      temperature: modo.id === "saudacao" ? 0.72 : 0.85,
      top_p: 0.9,
      frequency_penalty: 0.35,
      presence_penalty: 0.2,
      max_tokens: maxTokens
    });

    const bruto = reply?.choices?.[0]?.message?.content || "";
    const parsed = extrairEstadoETexto(bruto, modo.estadoPadrao);
    const textoFinal = aplicarSotaqueGolen(parsed.texto);

    return {
      estado: modo.id === "ofensa" ? "irritado" : parsed.estado,
      texto: textoFinal,
      modoId: modo.id,
      perguntaDificil: ehPerguntaDificil(textoFinal, modo.id)
    };
  }
}
