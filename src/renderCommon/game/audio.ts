/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * audio.ts - Sistema de áudio procedural retrô 100% gerado por código via WebAudio API.
 * ZERO arquivos de áudio externos. Efeitos sonoros para passos, combate, coleta, magia e UI.
 */

export class SoundManager {
  private static ctx: AudioContext | null = null;
  private static masterGain: GainNode | null = null;
  public static isMuted: boolean = false;
  public static masterVolume: number = 0.8;

  private static getContext(): AudioContext | null {
    if (this.isMuted || this.masterVolume <= 0.001) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  private static getMasterOutput(ctx: AudioContext): AudioNode {
    if (!this.masterGain || this.masterGain.context !== ctx) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, ctx.currentTime);
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  public static setMasterVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.8));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
    }
  }

  public static setMuted(muted: boolean) {
    this.isMuted = Boolean(muted);
    if (this.ctx) {
      if (this.masterGain) {
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.masterVolume, this.ctx.currentTime);
      }
      if (this.isMuted) {
        this.ctx.suspend();
      } else {
        this.ctx.resume();
      }
    }
  }

  // Alterna mudo
  public static toggleMute(): boolean {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  // Som de passos leves
  public static playFootstep() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(90, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch {}
  }

  // Som de golpe de arma / ataque corpo a corpo
  public static playHit() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {}
  }

  // Som de corte de árvore (machado na madeira)
  public static playWoodChop() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.12);

      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);

      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {}
  }

  // Som de mineração (picareta na pedra/ferro)
  public static playPickaxeHit() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);

      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch {}
  }

  // Som de consumo (comer ou beber água)
  public static playConsume() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(480, ctx.currentTime + 0.08);
      osc.frequency.exponentialRampToValueAtTime(360, ctx.currentTime + 0.16);

      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);

      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } catch {}
  }

  // Som triunfal de Level Up (arpejo mágico)
  public static playLevelUp() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99]; // Dó maior triunfal
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const time = ctx.currentTime + idx * 0.08;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, time);

        gain.gain.setValueAtTime(0.1, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);

        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(time);
        osc.stop(time + 0.3);
      });
    } catch {}
  }

  // Som de magia lançada
  public static playSpellCast() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.25);

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);

      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } catch {}
  }

  // Som de clique de interface
  public static playClick() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);

      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.04);
    } catch {}
  }

  // Som de crafting (martelada de bigorna com chime harmônico)
  public static playCraft() {
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      // 1. Golpe de bigorna (martelo na forja)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(440, ctx.currentTime);
      osc1.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.14);

      gain1.gain.setValueAtTime(0.2, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);

      osc1.connect(gain1);
      gain1.connect(this.getMasterOutput(ctx));
      osc1.start();
      osc1.stop(ctx.currentTime + 0.14);

      // 2. Chime de conclusão brilhante (duas notas harmoniosas)
      [659.25, 880].forEach((freq, idx) => {
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        const t = ctx.currentTime + 0.08 + idx * 0.06;
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq, t);

        gain2.gain.setValueAtTime(0.12, t);
        gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

        osc2.connect(gain2);
        gain2.connect(this.getMasterOutput(ctx));
        osc2.start(t);
        osc2.stop(t + 0.25);
      });
    } catch {}
  }

  // Som de hidratação / beber água fresca
  public static playDrink() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      [280, 360, 320].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime + idx * 0.08;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + 0.07);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(t);
        osc.stop(t + 0.07);
      });
    } catch {}
  }

  // Som de transição de período dia/noite (badalo de sino harmônico)
  public static playPeriodTransition() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      [261.63, 392.00, 523.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = ctx.currentTime + idx * 0.16;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.98, t + 1.2);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(t);
        osc.stop(t + 1.2);
      });
    } catch {}
  }

  // Som de conjuração de habilidades ativas (ataque, escudo, cura, magia)
  public static playSkillCast(type: 'strike' | 'shield' | 'snipe' | 'heal' | 'wind' | 'magic') {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      if (type === 'strike') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(35, ctx.currentTime + 0.22);
        gain.gain.setValueAtTime(0.24, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start();
        osc.stop(ctx.currentTime + 0.22);
      } else if (type === 'shield') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.26);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.26);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start();
        osc.stop(ctx.currentTime + 0.26);
      } else if (type === 'heal') {
        [440, 554.37, 659.25, 880].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t = ctx.currentTime + idx * 0.05;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.12, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
          osc.connect(gain);
          gain.connect(this.getMasterOutput(ctx));
          osc.start(t);
          osc.stop(t + 0.25);
        });
      } else if (type === 'magic') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(750, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.16);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start();
        osc.stop(ctx.currentTime + 0.16);
      }
    } catch {}
  }

  // Som atmosférico de trovão em tempestades (Patch 1.4 - Etapa D)
  public static playThunder() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(95, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.9);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.95);
      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.95);
    } catch {}
  }

  // Uivo de alcateia quando lobos se reúnem em bando (Patch 1.4 - Etapa D)
  public static playWolfHowl() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(420, ctx.currentTime + 0.25);
      osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.75);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.78);
      osc.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.78);
    } catch {}
  }

  // Respiração ofegante procedural quando Oxigênio < 30% (Patch 5.1 - Etapa B.5)
  public static playGaspBreath(severity: number = 0.5) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const clampedSev = Math.max(0.15, Math.min(1, severity));
      const duration = 0.34;
      const sampleRate = ctx.sampleRate;
      const bufferSize = Math.floor(sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.85;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(480 + clampedSev * 260, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(260, ctx.currentTime + duration);
      filter.Q.setValueAtTime(2.4, ctx.currentTime);

      const gain = ctx.createGain();
      const peakGain = 0.08 + clampedSev * 0.1;
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(peakGain, ctx.currentTime + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.getMasterOutput(ctx));
      noise.start();
      noise.stop(ctx.currentTime + duration);

      // Leve pulso cardíaco acompanhando a falta de ar crítica
      if (clampedSev > 0.55) {
        const thump = ctx.createOscillator();
        const tGain = ctx.createGain();
        thump.type = 'sine';
        thump.frequency.setValueAtTime(68, ctx.currentTime);
        thump.frequency.exponentialRampToValueAtTime(34, ctx.currentTime + 0.14);
        tGain.gain.setValueAtTime(0.06 * clampedSev, ctx.currentTime);
        tGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
        thump.connect(tGain);
        tGain.connect(this.getMasterOutput(ctx));
        thump.start();
        thump.stop(ctx.currentTime + 0.14);
      }
    } catch {}
  }

  // Patch 5.3 Etapa 3: Impacto crítico metálico com punch grave
  public static playCritHit() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const punch = ctx.createOscillator();
      const pGain = ctx.createGain();
      punch.type = 'sawtooth';
      punch.frequency.setValueAtTime(190, now);
      punch.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      pGain.gain.setValueAtTime(0.22, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      punch.connect(pGain);
      pGain.connect(this.getMasterOutput(ctx));
      punch.start(now);
      punch.stop(now + 0.16);

      const ring = ctx.createOscillator();
      const rGain = ctx.createGain();
      ring.type = 'triangle';
      ring.frequency.setValueAtTime(980, now);
      ring.frequency.exponentialRampToValueAtTime(1480, now + 0.08);
      rGain.gain.setValueAtTime(0.11, now);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      ring.connect(rGain);
      rGain.connect(this.getMasterOutput(ctx));
      ring.start(now);
      ring.stop(now + 0.18);
    } catch {}
  }

  // Patch 5.3 Etapa 3: Assinatura sonora procedural para Reações Elementais
  public static playElementalReaction(reactionId: string) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const isHeavyBlast =
        reactionId === 'overload' ||
        reactionId === 'toxic_combustion' ||
        reactionId === 'shatter' ||
        reactionId === 'melt';
      const isIceOrCrystal = reactionId === 'freeze' || reactionId === 'crystallize';
      const isElectric = reactionId === 'electrified' || reactionId === 'superconduct';

      if (isHeavyBlast) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);
        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (isIceOrCrystal) {
        [1046.5, 1318.5, 1567.98].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t = now + idx * 0.035;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.1, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
          osc.connect(gain);
          gain.connect(this.getMasterOutput(ctx));
          osc.start(t);
          osc.stop(t + 0.22);
        });
      } else if (isElectric) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(760, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.16);
        gain.gain.setValueAtTime(0.13, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(now);
        osc.stop(now + 0.18);
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.18);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(now);
        osc.stop(now + 0.2);
      }
    } catch {}
  }

  // Patch 5.3 Etapa 3: Confirmação cristalina ao escolher carta de Level Up Roguelike
  public static playDraftCardSelect() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [392.0, 523.25, 659.25, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + idx * 0.045;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(t);
        osc.stop(t + 0.24);
      });
    } catch {}
  }

  // Patch 5.3 Etapa 4: Alívio sonoro cristalino ao recarregar O2 em Bolsão de Ar
  public static playAirPocketRelief() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [440, 659.25, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + idx * 0.055;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } catch {}
  }

  // Patch 5.3 Etapa 4: Batimento cardíaco abafado quando HP < 25%
  public static playLowHpHeartbeat() {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [0, 0.16].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = now + offset;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx === 0 ? 72 : 58, t);
        osc.frequency.exponentialRampToValueAtTime(34, t + 0.12);
        gain.gain.setValueAtTime(idx === 0 ? 0.13 : 0.09, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(gain);
        gain.connect(this.getMasterOutput(ctx));
        osc.start(t);
        osc.stop(t + 0.14);
      });
    } catch {}
  }
}
