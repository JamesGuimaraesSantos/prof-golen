/**
 * Motor WebLLM rodando 100% no navegador via WebGPU.
 * Usa @mlc-ai/web-llm via ESM CDN (zero servidor, pronto para GitHub Pages).
 */
import {
  EXEMPLOS_APROVADOS,
  aplicarSotaqueGolen,
  extrairEstadoETexto,
  montarSystemPrompt,
  sortearModo,
  sortearRecusa,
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
        "Seu navegador não tem WebGPU ativado. Use Chrome/Edge atualizado no PC ou continue no Modo Leve."
      );
    }

    this.loading = true;
    this.ready = false;

    try {
      onProgress?.({ progress: 0.02, text: "Importando WebLLM..." });
      const webllm = await import(WEBLLM_CDN);

      this.engine = await webllm.CreateMLCEngine(modelId, {
        initProgressCallback: (report) => {
          onProgress?.({
            progress: typeof report.progress === "number" ? report.progress : 0,
            text: report.text || "Baixando modelo..."
          });
        }
      });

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

    // 10% de chance de recusa instantânea real (rápido e super fiel ao plano)
    if (Math.random() < 0.1) {
      return extrairEstadoETexto(sortearRecusa(), "irritado");
    }

    const modo = sortearModo();
    const tema = sortearTema();
    const systemPrompt = montarSystemPrompt(modo, tema);

    // Seleciona 3 exemplos variados para caber com folga na janela de contexto de 1B–1.5B
    const embaralhados = [...EXEMPLOS_APROVADOS].sort(() => Math.random() - 0.5);
    const fewShot = embaralhados.slice(0, 3);

    const messages = [{ role: "system", content: systemPrompt }];

    for (const ex of fewShot) {
      messages.push({ role: "user", content: ex.user });
      messages.push({ role: "assistant", content: ex.assistant });
    }

    // Últimas 4 trocas reais do usuário para manter fio da conversa
    const recentes = historico.slice(-6);
    for (const msg of recentes) {
      messages.push({ role: msg.role, content: msg.content });
    }

    messages.push({ role: "user", content: mensagemUsuario });

    const reply = await this.engine.chat.completions.create({
      messages,
      temperature: 0.85,
      top_p: 0.92,
      max_tokens: 180
    });

    const bruto = reply?.choices?.[0]?.message?.content || "";
    const parsed = extrairEstadoETexto(bruto, modo.estadoPadrao);
    return {
      estado: parsed.estado,
      texto: aplicarSotaqueGolen(parsed.texto)
    };
  }
}
