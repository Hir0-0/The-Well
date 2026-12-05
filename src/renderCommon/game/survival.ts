/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * survival.ts - Estado vital do jogador: HP, MP, Estamina, Fome, Temperatura e Nível.
 */

export const ABYSS_RISK_STEP_PER_FLOOR = 0.15;

export function computeAbyssMultiplier(dungeonFloor: number): number {
  const safeFloor = Math.max(0, Math.floor(dungeonFloor || 0));
  if (safeFloor <= 0) return 1.0;
  return Number((1 + safeFloor * ABYSS_RISK_STEP_PER_FLOOR).toFixed(2));
}

export interface MiniCampChestItem {
  itemId: string;
  quantity: number;
}

export interface MiniCampState {
  active: boolean;
  wellId: string | null;
  floor: number;
  tileX: number;
  tileY: number;
  campfireLit: boolean;
  campfireFuelSec: number;
  maxFuelSec: number;
  chestCapacity: number;
  chestItems: MiniCampChestItem[];
  createdAtSec: number;
}

export interface SurvivalState {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  hunger: number;
  maxHunger: number;
  oxygen: number;
  maxOxygen: number;
  temperature: number;
  level: number;
  xp: number;
  xpNextLevel: number;
  abyssMultiplier?: number;
  miniCamp?: MiniCampState;
}

export class SurvivalManager {
  public hp: number;
  public maxHp: number;
  public mp: number;
  public maxMp: number;
  public stamina: number;
  public maxStamina: number;
  public hunger: number;
  public maxHunger: number;
  public oxygen: number;
  public maxOxygen: number;
  public temperature: number;
  public level: number;
  public xp: number;
  public xpNextLevel: number;
  // Patch 5.5 (TAREFA 15): Multiplicador de risco/recompensa (+15% por andar) e Mini-Acampamento (fogueira + baú)
  public abyssMultiplier: number;
  public miniCamp: MiniCampState;

  private damageTickAccum: number = 0;
  private oxygenDamageAccum: number = 0;
  public onLevelUp?: (newLevel: number, levelsGained: number) => void;

  constructor(initial?: Partial<SurvivalState>) {
    this.maxHp = initial?.maxHp ?? 100;
    this.hp = Math.min(this.maxHp, initial?.hp ?? this.maxHp);
    this.maxMp = initial?.maxMp ?? 50;
    this.mp = Math.min(this.maxMp, initial?.mp ?? this.maxMp);
    this.maxStamina = initial?.maxStamina ?? 100;
    this.stamina = Math.min(this.maxStamina, initial?.stamina ?? this.maxStamina);
    this.maxHunger = initial?.maxHunger ?? 100;
    this.hunger = Math.min(this.maxHunger, initial?.hunger ?? 100);
    this.maxOxygen = initial?.maxOxygen ?? 100;
    this.oxygen = Math.min(this.maxOxygen, initial?.oxygen ?? this.maxOxygen);
    this.temperature = initial?.temperature ?? 24;
    this.level = initial?.level ?? 1;
    this.xp = initial?.xp ?? 0;
    this.xpNextLevel = initial?.xpNextLevel ?? 100;
    this.abyssMultiplier = initial?.abyssMultiplier ?? 1.0;
    this.miniCamp = initial?.miniCamp
      ? {
          ...initial.miniCamp,
          chestItems: Array.isArray(initial.miniCamp.chestItems)
            ? initial.miniCamp.chestItems.map((it) => ({ ...it }))
            : [],
        }
      : {
          active: false,
          wellId: null,
          floor: 0,
          tileX: 0,
          tileY: 0,
          campfireLit: false,
          campfireFuelSec: 0,
          maxFuelSec: 180,
          chestCapacity: 8,
          chestItems: [],
          createdAtSec: 0,
        };
  }

  public update(
    dt: number,
    isRunning: boolean,
    isSafeZone: boolean,
    tempModifier: number,
    onDamage: (dmg: number, reason: string) => void,
    isNearFire: boolean = false,
    staminaDrainMult: number = 1.0,
    tutDrainMult: number = 1.0,
    mpRegenMult: number = 1.0,
    inWellDungeon: boolean = false,
    inAirPocket: boolean = false,
    oxygenDrainMult: number = 1.0,
    dungeonFloor?: number
  ) {
    // Patch 5.5 (TAREFA 15): Sincroniza abyssMultiplier (+15% por andar) e queima combustível da fogueira do miniCamp
    if (!inWellDungeon) {
      this.abyssMultiplier = 1.0;
    } else if (typeof dungeonFloor === 'number') {
      this.abyssMultiplier = computeAbyssMultiplier(dungeonFloor);
    }

    if (this.miniCamp.active && this.miniCamp.campfireLit) {
      this.miniCamp.campfireFuelSec = Math.max(0, this.miniCamp.campfireFuelSec - dt);
      if (this.miniCamp.campfireFuelSec <= 0) {
        this.miniCamp.campfireLit = false;
      }
    }

    // Temperatura alvo baseada no ambiente + fogueira
    const ambientTarget = 22 + tempModifier + (isNearFire ? 8 : 0);
    this.temperature += (ambientTarget - this.temperature) * Math.min(1, dt * 0.65);

    // Drenagem suave de fome
    const drainScale = (isRunning ? 1.45 : 1.0) * tutDrainMult;
    const hungerDrain = (isSafeZone ? 0.12 : 0.22) * drainScale * dt;
    this.hunger = Math.max(0, this.hunger - hungerDrain);

    // Sobrevivência com Oxigênio (Patch 5.0/5.1 Etapa B + pressão de risco do abyssMultiplier)
    if (!inWellDungeon) {
      this.oxygen = Math.min(this.maxOxygen, this.oxygen + 35 * dt);
      this.oxygenDamageAccum = 0;
    } else if (inAirPocket) {
      this.oxygen = this.maxOxygen;
      this.oxygenDamageAccum = 0;
    } else {
      const abyssO2Pressure = 1 + Math.min(1.5, Math.max(0, this.abyssMultiplier - 1) * 0.25);
      this.oxygen = Math.max(0, this.oxygen - 2.2 * Math.max(0.35, oxygenDrainMult) * abyssO2Pressure * dt);
      if (this.oxygen <= 0) {
        this.oxygenDamageAccum += dt;
        if (this.oxygenDamageAccum >= 1.5) {
          this.oxygenDamageAccum = 0;
          const suffocateDmg = Math.max(6, Math.round(6 * Math.min(2.2, this.abyssMultiplier)));
          this.hp = Math.max(0, this.hp - suffocateDmg);
          onDamage(suffocateDmg, 'Asfixia (Sem O2)');
        }
      } else {
        this.oxygenDamageAccum = 0;
      }
    }

    // Calor extremo (Deserto / Terras Vulcânicas / Verão) drena mais Estamina e retarda Mana
    const isOverheated = this.temperature > 32;
    const effectiveStaminaMult = isOverheated
      ? Math.max(1.25, staminaDrainMult)
      : Math.max(0.6, staminaDrainMult);
    const effectiveMpMult = isOverheated ? Math.min(mpRegenMult, 0.65) : mpRegenMult;

    // Estamina e Mana
    if (isRunning) {
      this.stamina = Math.max(0, this.stamina - 14 * effectiveStaminaMult * dt);
    } else {
      if (isOverheated && !isSafeZone) {
        // Fadiga passiva leve sob calor escaldante reduz recuperação
        const stamRegen = ((isNearFire ? 14 : 7) * (this.hunger > 20 ? 1 : 0.4)) / effectiveStaminaMult;
        this.stamina = Math.min(this.maxStamina, this.stamina + stamRegen * dt);
      } else {
        const stamRegen = (isNearFire ? 14 : 7) * (this.hunger > 20 ? 1 : 0.4);
        this.stamina = Math.min(this.maxStamina, this.stamina + stamRegen * dt);
      }
    }

    const mpRegen = (isNearFire ? 2.5 : 1.2) * effectiveMpMult;
    this.mp = Math.min(this.maxMp, this.mp + mpRegen * dt);

    // Regeneração natural de HP quando bem alimentado (acelerada próximo a fogueira acesa)
    if (this.temperature >= 12 && this.temperature <= 34) {
      if (this.hunger > 60) {
        const baseHpRegen = isSafeZone ? 1.5 : 0.65;
        const hpRegen = isNearFire ? baseHpRegen * 2.0 : baseHpRegen;
        this.hp = Math.min(this.maxHp, this.hp + hpRegen * dt);
      } else if (isNearFire && this.hunger > 25) {
        this.hp = Math.min(this.maxHp, this.hp + (isSafeZone ? 1.2 : 0.8) * dt);
      }
    }

    // Penalidades severas a cada 3 segundos
    this.damageTickAccum += dt;
    if (this.damageTickAccum >= 3.0) {
      this.damageTickAccum = 0;
      if (this.hunger <= 0) {
        this.hp = Math.max(0, this.hp - 3);
        onDamage(3, 'Inanição');
      }
      if (this.temperature < 8) {
        this.hp = Math.max(0, this.hp - 3);
        onDamage(3, 'Hipotermia');
      } else if (this.temperature > 42) {
        this.hp = Math.max(0, this.hp - 3);
        onDamage(3, 'Insolação');
      }
    }
  }

  public takeDamage(amount: number): boolean {
    this.hp = Math.max(0, this.hp - Math.max(0, amount));
    return this.hp <= 0;
  }

  public heal(amount: number) {
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, amount));
  }

  public restoreOxygen(amount: number) {
    this.oxygen = Math.min(this.maxOxygen, this.oxygen + Math.max(0, amount));
    if (this.oxygen > 0) this.oxygenDamageAccum = 0;
  }

  public consumeStamina(amount: number) {
    this.stamina = Math.max(0, this.stamina - Math.max(0, amount));
  }

  public eat(foodAmount: number, staminaAmount: number = 0) {
    this.hunger = Math.min(this.maxHunger, this.hunger + Math.max(0, foodAmount));
    if (staminaAmount > 0) {
      this.stamina = Math.min(this.maxStamina, this.stamina + staminaAmount);
    }
  }

  public addXp(amount: number): boolean {
    if (!Number.isFinite(amount) || amount <= 0) return false;
    this.xp += Math.min(1000000, Math.floor(amount));
    let levelsGained = 0;
    let loopGuard = 0;
    while (this.xp >= this.xpNextLevel && loopGuard < 200) {
      loopGuard++;
      this.xp -= this.xpNextLevel;
      this.level += 1;
      this.xpNextLevel = Math.floor(this.xpNextLevel * 1.38 + 45);
      this.maxHp += 10;
      this.hp = this.maxHp;
      this.maxMp += 5;
      this.mp = this.maxMp;
      this.maxStamina += 10;
      this.stamina = this.maxStamina;
      levelsGained += 1;
    }
    if (levelsGained > 0) {
      this.onLevelUp?.(this.level, levelsGained);
      return true;
    }
    return false;
  }

  /**
   * Patch 5.5 (TAREFA 15): Atualiza e retorna o multiplicador de risco/recompensa do Poço (+15% por andar).
   */
  public syncAbyssFloor(dungeonFloor: number): number {
    this.abyssMultiplier = computeAbyssMultiplier(dungeonFloor);
    return this.abyssMultiplier;
  }

  public getAbyssRiskReward(): {
    multiplier: number;
    riskMultiplier: number;
    rewardMultiplier: number;
    bonusPct: number;
  } {
    const mult = Math.max(1.0, this.abyssMultiplier);
    return {
      multiplier: mult,
      riskMultiplier: mult,
      rewardMultiplier: mult,
      bonusPct: Math.round((mult - 1) * 100),
    };
  }

  /**
   * Patch 5.5 (TAREFA 15): Monta o Mini-Acampamento (Fogueira + Baú de Extração portátil) no andar atual.
   */
  public deployMiniCamp(
    wellId: string | null,
    floor: number,
    tileX: number,
    tileY: number,
    nowSec: number = 0
  ): { success: boolean; reason?: string } {
    this.miniCamp = {
      ...this.miniCamp,
      active: true,
      wellId: wellId ?? null,
      floor: Math.max(0, Math.floor(floor)),
      tileX: Math.round(tileX),
      tileY: Math.round(tileY),
      campfireLit: true,
      campfireFuelSec: this.miniCamp.maxFuelSec || 180,
      createdAtSec: nowSec,
    };
    return { success: true };
  }

  public stokeMiniCampFire(extraFuelSec: number = 90): boolean {
    if (!this.miniCamp.active) return false;
    this.miniCamp.campfireLit = true;
    this.miniCamp.campfireFuelSec = Math.min(
      this.miniCamp.maxFuelSec,
      this.miniCamp.campfireFuelSec + Math.max(10, extraFuelSec)
    );
    return true;
  }

  public isNearMiniCamp(
    wellId: string | null,
    floor: number,
    x: number,
    y: number,
    radius: number = 3.5
  ): boolean {
    if (!this.miniCamp.active) return false;
    if ((this.miniCamp.wellId ?? null) !== (wellId ?? null)) return false;
    if (this.miniCamp.floor !== Math.max(0, Math.floor(floor))) return false;
    return Math.hypot(x - this.miniCamp.tileX, y - this.miniCamp.tileY) <= radius;
  }

  public restAtMiniCamp(dt: number): boolean {
    if (!this.miniCamp.active || !this.miniCamp.campfireLit || dt <= 0) return false;
    this.hp = Math.min(this.maxHp, this.hp + 4.5 * dt);
    this.mp = Math.min(this.maxMp, this.mp + 4.0 * dt);
    this.stamina = Math.min(this.maxStamina, this.stamina + 14.0 * dt);
    this.oxygen = Math.min(this.maxOxygen, this.oxygen + 28.0 * dt);
    this.temperature += (26 - this.temperature) * Math.min(1, dt * 1.2);
    return true;
  }

  public depositToMiniCampChest(
    itemId: string,
    quantity: number
  ): { success: boolean; stored: number; reason?: string } {
    if (!this.miniCamp.active) {
      return { success: false, stored: 0, reason: 'Mini-acampamento não está montado.' };
    }
    const qty = Math.max(0, Math.floor(quantity));
    if (!itemId || qty <= 0) return { success: false, stored: 0, reason: 'Quantidade inválida.' };
    const existing = this.miniCamp.chestItems.find((it) => it.itemId === itemId);
    if (existing) {
      existing.quantity += qty;
      return { success: true, stored: qty };
    }
    if (this.miniCamp.chestItems.length >= this.miniCamp.chestCapacity) {
      return { success: false, stored: 0, reason: 'Baú do mini-acampamento está cheio.' };
    }
    this.miniCamp.chestItems.push({ itemId, quantity: qty });
    return { success: true, stored: qty };
  }

  public withdrawFromMiniCampChest(
    itemId: string,
    quantity: number
  ): { success: boolean; withdrawn: number } {
    const qty = Math.max(0, Math.floor(quantity));
    const idx = this.miniCamp.chestItems.findIndex((it) => it.itemId === itemId);
    if (idx === -1 || qty <= 0) return { success: false, withdrawn: 0 };
    const slot = this.miniCamp.chestItems[idx];
    const take = Math.min(slot.quantity, qty);
    slot.quantity -= take;
    if (slot.quantity <= 0) {
      this.miniCamp.chestItems.splice(idx, 1);
    }
    return { success: take > 0, withdrawn: take };
  }

  public packMiniCamp(): MiniCampChestItem[] {
    const recovered = this.miniCamp.chestItems.map((it) => ({ ...it }));
    this.miniCamp.active = false;
    this.miniCamp.campfireLit = false;
    this.miniCamp.campfireFuelSec = 0;
    this.miniCamp.chestItems = [];
    return recovered;
  }

  public toSnapshot(): SurvivalState {
    return {
      hp: Math.round(this.hp * 10) / 10,
      maxHp: this.maxHp,
      mp: Math.round(this.mp * 10) / 10,
      maxMp: this.maxMp,
      stamina: Math.round(this.stamina * 10) / 10,
      maxStamina: this.maxStamina,
      hunger: Math.round(this.hunger * 10) / 10,
      maxHunger: this.maxHunger,
      oxygen: Math.round(this.oxygen * 10) / 10,
      maxOxygen: this.maxOxygen,
      temperature: Math.round(this.temperature * 10) / 10,
      level: this.level,
      xp: Math.round(this.xp),
      xpNextLevel: this.xpNextLevel,
      abyssMultiplier: this.abyssMultiplier,
      miniCamp: {
        ...this.miniCamp,
        campfireFuelSec: Math.round(this.miniCamp.campfireFuelSec * 10) / 10,
        chestItems: this.miniCamp.chestItems.map((it) => ({ ...it })),
      },
    };
  }
}
