/**
 * Motor WebLLM 100% IA rodando no navegador via WebGPU.
 * Usa @mlc-ai/web-llm via ESM CDN (zero servidor, pronto para GitHub Pages).
 */
import {
  EXEMPLOS_APROVADOS,
  aplicarSotaqueGolen,
  extrairEstadoETexto,
  montarSystemPrompt,
  sortearModo,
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

      // Usa IndexedDB em vez da Cache API (evita o bug Cache.add() + ERR_HTTP2_PROTOCOL_ERROR no Chrome)
      const appConfig = {
        ...webllm.prebuiltAppConfig,
        useIndexedDBCache: true
      };

      const maxTentativas = 4;
      let ultimoErro = null;

      for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
        try {
          this.engine = await webllm.CreateMLCEngine(modelId, {
            appConfig,
            initProgressCallback: (report) => {
              onProgress?.({
                progress: typeof report.progress === "number" ? report.progress : 0,
                text: report.text || "Baixando modelo..."
              });
            }
          });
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

  async gerar(mensagemUsuario, historico = []) {
    if (!this.ready || !this.engine) {
      throw new Error("Modelo ainda não carregado.");
    }

    const modo = sortearModo();
    const tema = sortearTema();
    const systemPrompt = montarSystemPrompt(modo, tema);

    // Seleciona 4 exemplos variados dos emails reais para ancorar o estilo
    const embaralhados = [...EXEMPLOS_APROVADOS].sort(() => Math.random() - 0.5);
    const fewShot = embaralhados.slice(0, 4);

    const messages = [{ role: "system", content: systemPrompt }];

    for (const ex of fewShot) {
      messages.push({ role: "user", content: ex.user });
      messages.push({ role: "assistant", content: ex.assistant });
    }

    // Últimas 6 mensagens reais da conversa para manter contexto contínuo
    const recentes = historico.slice(-6);
    for (const msg of recentes) {
      messages.push({ role: msg.role, content: msg.content });
    }

    messages.push({ role: "user", content: mensagemUsuario });

    const reply = await this.engine.chat.completions.create({
      messages,
      temperature: 0.88,
      top_p: 0.92,
      max_tokens: 210
    });

    const bruto = reply?.choices?.[0]?.message?.content || "";
    const parsed = extrairEstadoETexto(bruto, modo.estadoPadrao);
    return {
      estado: parsed.estado,
      texto: aplicarSotaqueGolen(parsed.texto)
    };
  }
}
