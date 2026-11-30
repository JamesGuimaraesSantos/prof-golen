/**
 * Controlador de animação e estados do personagem Prof. Golen.
 *
 * Estados suportados:
 *  - idle       (respira + pisca a cada poucos segundos)
 *  - pensando   (balança pensativo enquanto o modelo gera)
 *  - falando    (alterna boca aberta/fechada enquanto o balão escreve)
 *  - irritado   (treme com tom avermelhado)
 *  - empolgado  (pula animado com brilho quente)
 *
 * Se existirem imagens em assets/personagem/{estado}.png, usa elas automaticamente.
 * Caso contrário, usa o avatar vetorial provisório até a arte final ficar pronta.
 */

const ROTULOS_ESTADO = {
  idle: "esperando",
  pensando: "pensando...",
  falando: "falando",
  irritado: "irritado",
  empolgado: "empolgado!"
};

const IMAGENS_ESPERADAS = [
  "idle",
  "idle_com_oculos",
  "idle_piscando",
  "idle_sem_oculos",
  "pensando",
  "falando_a",
  "falando_b",
  "irritado",
  "empolgado"
];

export class Personagem {
  constructor(stageEl, imgEl, panelEl, pillEl, bubbleEl) {
    this.stageEl = stageEl;
    this.imgEl = imgEl;
    this.panelEl = panelEl;
    this.pillEl = pillEl;
    this.bubbleEl = bubbleEl;

    this.estado = "idle";
    this.imagensDisponiveis = new Map(
      IMAGENS_ESPERADAS.map((n) => [n, `assets/personagem/${n}.png`])
    );
    this.usandoImagens = true;

    this._blinkTimer = null;
    this._glassesTimer = null;
    this._talkTimer = null;
    this._bocaAberta = false;
    this._semOculos = false;

    this._precarregarImagens();
    this._iniciarPiscar();
    this._iniciarManiacoOculos();
  }

  _precarregarImagens() {
    for (const src of this.imagensDisponiveis.values()) {
      const img = new Image();
      img.src = src;
    }
  }

  setEstado(novoEstado) {
    const valido = ROTULOS_ESTADO[novoEstado] ? novoEstado : "idle";
    this.estado = valido;

    this.stageEl.classList.remove(
      "state-idle",
      "state-pensando",
      "state-falando",
      "state-irritado",
      "state-empolgado"
    );
    this.stageEl.classList.add(`state-${valido}`);

    if (this.pillEl) {
      this.pillEl.textContent = ROTULOS_ESTADO[valido];
    }
    if (this.bubbleEl) {
      this.bubbleEl.dataset.state = valido;
    }
    if (this.panelEl) {
      this.panelEl.dataset.state = valido;
    }

    if (valido === "falando") {
      this._iniciarBoca();
    } else {
      this._pararBoca();
    }

    this._atualizarQuadro();
  }

  _atualizarQuadro(piscando = false) {
    this.stageEl.classList.toggle(
      "glasses-off",
      (this.estado === "idle" && this._semOculos) ||
        this.estado === "pensando" ||
        this.estado === "irritado"
    );

    if (!this.usandoImagens) return;

    let chave = this.estado;
    if (this.estado === "idle") {
      if (this._semOculos && this.imagensDisponiveis.has("idle_sem_oculos")) {
        chave = "idle_sem_oculos";
      } else if (piscando && this.imagensDisponiveis.has("idle_piscando")) {
        chave = "idle_piscando";
      } else if (this.imagensDisponiveis.has("idle_com_oculos")) {
        chave = "idle_com_oculos";
      }
    } else if (this.estado === "falando") {
      // Alterna apenas a boca (idle <-> falando_a) para não ficar balançando o braço freneticamente
      chave = this._bocaAberta ? "falando_a" : "idle";
    }

    const src =
      this.imagensDisponiveis.get(chave) ||
      this.imagensDisponiveis.get("idle");
    if (src && this.imgEl.getAttribute("src") !== src) {
      this.imgEl.src = src;
    }
  }

  _iniciarManiacoOculos() {
    const agendar = () => {
      const espera = 5500 + Math.random() * 5500;
      this._glassesTimer = window.setTimeout(() => {
        if (this.estado === "idle") {
          this._semOculos = !this._semOculos;
          this._atualizarQuadro(false);
        }
        agendar();
      }, espera);
    };
    agendar();
  }

  _iniciarPiscar() {
    const agendar = () => {
      const espera = 2600 + Math.random() * 3200;
      this._blinkTimer = window.setTimeout(() => {
        if (this.estado === "idle") {
          this.stageEl.classList.add("is-blinking");
          this._atualizarQuadro(true);
          window.setTimeout(() => {
            this.stageEl.classList.remove("is-blinking");
            this._atualizarQuadro(false);
          }, 150);
        }
        agendar();
      }, espera);
    };
    agendar();
  }

  _iniciarBoca() {
    this._pararBoca();
    this._bocaAberta = true;
    this.stageEl.classList.add("is-mouth-open");
    this._atualizarQuadro();

    this._talkTimer = window.setInterval(() => {
      this._bocaAberta = !this._bocaAberta;
      this.stageEl.classList.toggle("is-mouth-open", this._bocaAberta);
      this._atualizarQuadro();
    }, 155);
  }

  _pararBoca() {
    if (this._talkTimer) {
      window.clearInterval(this._talkTimer);
      this._talkTimer = null;
    }
    this._bocaAberta = false;
    this.stageEl.classList.remove("is-mouth-open");
  }
}
