/**
 * Sintetizador leve de efeitos sonoros via Web Audio API (zero arquivos MP3).
 * - Tecla/giz suave enquanto o balão escreve
 * - Tic-tac tenso no cronômetro de 5 segundos
 * - Alerta engraçado na bronca
 * - Acorde suave quando a IA termina de carregar
 */

const STORAGE_KEY = "profgolen_som";

export class Som {
  constructor() {
    this.ctx = null;
    try {
      const salvo = window.localStorage.getItem(STORAGE_KEY);
      this.ativo = salvo === null ? true : salvo === "1";
    } catch {
      this.ativo = true;
    }
    this._ultimoTick = 0;
  }

  alternar() {
    this.ativo = !this.ativo;
    try {
      window.localStorage.setItem(STORAGE_KEY, this.ativo ? "1" : "0");
    } catch {
      // ignora em modo privado restrito
    }
    if (this.ativo) {
      this._garantirCtx();
      this.tocarTicTac(false);
    }
    return this.ativo;
  }

  _garantirCtx() {
    if (!this.ativo) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Clique bem suave estilo giz/máquina de escrever */
  tocarTecla() {
    const agora = performance.now();
    if (agora - this._ultimoTick < 65) return;
    this._ultimoTick = agora;

    const ctx = this._garantirCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520 + Math.random() * 180, ctx.currentTime);
    gain.gain.setValueAtTime(0.018, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.032);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.035);
  }

  /** Tic-tac do cronômetro de 5 segundos */
  tocarTicTac(urgente = false) {
    const ctx = this._garantirCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(urgente ? 980 : 660, ctx.currentTime);
    gain.gain.setValueAtTime(urgente ? 0.065 : 0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.085);
  }

  /** Som engraçado de "bronca" quando estouram os 5 segundos */
  tocarBronca() {
    const ctx = this._garantirCtx();
    if (!ctx) return;

    const t0 = ctx.currentTime;
    const notas = [310, 230];
    notas.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t0 + idx * 0.14);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.82, t0 + idx * 0.14 + 0.13);

      gain.gain.setValueAtTime(0.055, t0 + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + idx * 0.14 + 0.14);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0 + idx * 0.14);
      osc.stop(t0 + idx * 0.14 + 0.15);
    });
  }

  /** Acorde suave quando o modelo termina de carregar */
  tocarAcordou() {
    const ctx = this._garantirCtx();
    if (!ctx) return;

    const t0 = ctx.currentTime;
    [440, 554.37, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t0 + idx * 0.08);
      gain.gain.setValueAtTime(0.04, t0 + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + idx * 0.08 + 0.28);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0 + idx * 0.08);
      osc.stop(t0 + idx * 0.08 + 0.3);
    });
  }
}
