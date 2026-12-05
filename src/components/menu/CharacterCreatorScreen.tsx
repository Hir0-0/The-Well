/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CharacterCreatorScreen.tsx - Criador de Personagem Procedural em Camadas (Etapa B.2, B.3, B.4).
 * - Camadas: Corpo (3), Olhos (4), Cabelo (5), Roupa (5)
 * - Color Pickers HSL para Pele, Olhos, Cabelo, Roupa Principal e Detalhe/Capa
 * - Preview ao vivo nas 8 direções (S, SE, E, NE, N, NW, W, SW) com animação de caminhada
 */

import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Dices,
  Footprints,
  RotateCcw,
  RotateCw,
  User,
  X,
} from 'lucide-react';
import {
  BODY_STYLES,
  CharacterAppearance,
  DEFAULT_CHARACTER_APPEARANCE,
  EYE_STYLES,
  HAIR_STYLES,
  OUTFIT_STYLES,
  drawLayeredCharacterFrame,
  hexToHsl,
  hslToHex,
  randomizeCharacterAppearance,
} from '../../renderCommon/game/characterAppearance';
import type { SaveSlotId } from '../../services/saveSlots';

interface CharacterCreatorScreenProps {
  slotId: SaveSlotId;
  defaultName: string;
  onCancel: () => void;
  onConfirm: (characterName: string, appearance: CharacterAppearance) => Promise<void>;
}

const DIR8_LABELS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];

function HslColorControl({
  label,
  valueHex,
  onChange,
  presets,
}: {
  label: string;
  valueHex: string;
  onChange: (hex: string) => void;
  presets?: string[];
}) {
  const hsl = hexToHsl(valueHex);

  return (
    <div className="space-y-2 bg-[#070a12]/90 border border-slate-800 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-200">{label}</span>
        <div className="flex items-center gap-2">
          <span
            className="w-5 h-5 border border-slate-500 inline-block"
            style={{ backgroundColor: valueHex }}
          />
          <span className="font-mono text-[11px] text-slate-400 uppercase">{valueHex}</span>
        </div>
      </div>

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => onChange(swatch)}
              className={`w-5 h-5 border cursor-pointer ${
                valueHex.toLowerCase() === swatch.toLowerCase()
                  ? 'border-amber-400 scale-110'
                  : 'border-slate-700'
              }`}
              style={{ backgroundColor: swatch }}
              aria-label={swatch}
            />
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 text-[10px] text-slate-400 font-mono tabular-nums">
        <label className="space-y-1">
          <span>H {hsl.h}°</span>
          <input
            type="range"
            min={0}
            max={360}
            value={hsl.h}
            onChange={(e) => onChange(hslToHex(Number(e.target.value), hsl.s, hsl.l))}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
        <label className="space-y-1">
          <span>S {hsl.s}%</span>
          <input
            type="range"
            min={5}
            max={100}
            value={hsl.s}
            onChange={(e) => onChange(hslToHex(hsl.h, Number(e.target.value), hsl.l))}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
        <label className="space-y-1">
          <span>L {hsl.l}%</span>
          <input
            type="range"
            min={12}
            max={88}
            value={hsl.l}
            onChange={(e) => onChange(hslToHex(hsl.h, hsl.s, Number(e.target.value)))}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
}

export const CharacterCreatorScreen: React.FC<CharacterCreatorScreenProps> = ({
  slotId,
  defaultName,
  onCancel,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const [characterName, setCharacterName] = useState(defaultName || 'Aldric');
  const [appearance, setAppearance] = useState<CharacterAppearance>(() => ({
    ...DEFAULT_CHARACTER_APPEARANCE,
  }));
  const [activeLayer, setActiveLayer] = useState<'body' | 'eyes' | 'hair' | 'outfit'>('body');
  const [previewDir8, setPreviewDir8] = useState<number>(0);
  const [isWalking, setIsWalking] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [busySubmit, setBusySubmit] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stripCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Auto-rotate 8 directions when enabled
  useEffect(() => {
    if (!autoRotate) return;
    const id = window.setInterval(() => {
      setPreviewDir8((d) => (d + 1) % 8);
    }, 650);
    return () => clearInterval(id);
  }, [autoRotate]);

  // Animate main preview canvas (192x192 = 6x pixel scale)
  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameIdx = 0;
    const drawFrame = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 192, 192);

      // Stone pedestal backdrop
      ctx.fillStyle = '#070a12';
      ctx.fillRect(0, 0, 192, 192);
      ctx.fillStyle = '#141b2b';
      ctx.fillRect(24, 152, 144, 18);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 152, 144, 18);

      ctx.save();
      ctx.scale(6, 6);
      drawLayeredCharacterFrame(ctx, 0, -1, appearance, previewDir8, isWalking ? frameIdx : 0, {
        drawShadow: true,
        drawWeapon: true,
      });
      ctx.restore();
    };

    drawFrame();
    if (!isWalking) return;

    const timer = window.setInterval(() => {
      frameIdx = frameIdx === 1 ? 2 : 1;
      drawFrame();
    }, 220);
    return () => clearInterval(timer);
  }, [appearance, previewDir8, isWalking]);

  // Render all 8 directions simultaneously in bottom turntable strip
  useEffect(() => {
    const canvas = stripCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 512, 64);
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, 512, 64);

    for (let d = 0; d < 8; d++) {
      const cellX = d * 64;
      if (d === previewDir8) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        ctx.fillRect(cellX, 0, 64, 64);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.strokeRect(cellX + 1, 1, 62, 62);
      }
      ctx.save();
      ctx.translate(cellX, 0);
      ctx.scale(2, 2);
      drawLayeredCharacterFrame(ctx, 0, 0, appearance, d, 0, {
        drawShadow: true,
        drawWeapon: true,
      });
      ctx.restore();
    }
  }, [appearance, previewDir8]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busySubmit) return;
    setErrorMsg(null);
    setBusySubmit(true);
    try {
      await onConfirm(characterName.trim() || 'Aventureiro', appearance);
    } catch (err) {
      const raw = err instanceof Error ? err.message.trim() : '';
      const friendly =
        raw && !raw.startsWith('{') && !raw.includes('"authInfo"')
          ? raw
          : 'Não foi possível criar o personagem neste slot. Tente novamente.';
      setErrorMsg(friendly);
    } finally {
      setBusySubmit(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 overflow-y-auto font-ui">
      <div
        className="fixed inset-0 bg-[#05070d]/70 pointer-events-none"
        aria-hidden="true"
      />

      <header className="relative z-10 max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onCancel}
          className="rpg-retro-btn px-4 py-2 text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400" />
          <span>{t('slots.back')}</span>
        </button>

        <div className="text-right">
          <h1 className="font-pixel text-sm sm:text-base text-amber-300">
            {t('creator.title')}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {t('slots.slotLabel')} {slotId.replace('slot_', '')}
          </p>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl w-full mx-auto my-4">
        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rpg-retro-panel border-rose-500/80 bg-rose-950/75 px-4 py-3 flex items-start justify-between gap-3 text-xs text-rose-100"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{errorMsg}</p>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label={t('slots.cancel')}
              className="text-rose-300 hover:text-rose-100 p-0.5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          {/* Left Preview Column */}
          <div className="lg:col-span-5 rpg-retro-panel p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-xs text-amber-300">
                  {t('creator.preview8Dir')}
                </span>
                <button
                  type="button"
                  onClick={() => setAppearance(randomizeCharacterAppearance())}
                  className="rpg-retro-btn px-3 py-1.5 text-xs text-cyan-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t('creator.randomize')}</span>
                </button>
              </div>

              <div className="flex justify-center">
                <canvas
                  ref={mainCanvasRef}
                  width={192}
                  height={192}
                  className="w-48 h-48 border-2 border-amber-500/70 bg-[#070a12]"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>

              {/* Direction & Animation Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAutoRotate(false);
                    setPreviewDir8((d) => (d + 7) % 8);
                  }}
                  className="rpg-retro-btn px-2.5 py-1.5 text-xs cursor-pointer"
                  aria-label="Rotate Left"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <span className="font-mono text-xs px-3 py-1.5 bg-[#070a12] border border-slate-700 text-amber-300 min-w-[4rem] text-center">
                  {DIR8_LABELS[previewDir8]}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setAutoRotate(false);
                    setPreviewDir8((d) => (d + 1) % 8);
                  }}
                  className="rpg-retro-btn px-2.5 py-1.5 text-xs cursor-pointer"
                  aria-label="Rotate Right"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  className={`rpg-retro-btn px-2.5 py-1.5 text-xs cursor-pointer ${
                    autoRotate ? 'border-amber-400 text-amber-200' : 'text-slate-300'
                  }`}
                >
                  {t('creator.autoRotate')}
                </button>

                <button
                  type="button"
                  onClick={() => setIsWalking((v) => !v)}
                  className={`rpg-retro-btn px-2.5 py-1.5 text-xs flex items-center gap-1 cursor-pointer ${
                    isWalking ? 'border-emerald-400 text-emerald-200' : 'text-slate-300'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5" />
                  <span>{isWalking ? t('creator.walkOn') : t('creator.walkOff')}</span>
                </button>
              </div>

              {/* 8-Direction Strip */}
              <div className="space-y-1">
                <canvas
                  ref={stripCanvasRef}
                  width={512}
                  height={64}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const idx = Math.floor(((e.clientX - rect.left) / rect.width) * 8);
                    if (idx >= 0 && idx < 8) {
                      setAutoRotate(false);
                      setPreviewDir8(idx);
                    }
                  }}
                  className="w-full h-14 border border-slate-700 cursor-pointer"
                  style={{ imageRendering: 'pixelated' }}
                />
                <div className="grid grid-cols-8 text-center font-mono text-[10px] text-slate-400">
                  {DIR8_LABELS.map((lbl, idx) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => {
                        setAutoRotate(false);
                        setPreviewDir8(idx);
                      }}
                      className={`cursor-pointer ${
                        previewDir8 === idx ? 'text-amber-300 font-bold' : ''
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Name Input */}
            <div className="space-y-1.5 pt-2 border-t border-slate-800">
              <label className="text-xs font-semibold text-slate-200 block">
                {t('creator.nameLabel')}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={32}
                  value={characterName}
                  onChange={(e) => setCharacterName(e.target.value)}
                  className="w-full bg-[#070a12] border border-slate-700 focus:border-amber-400 focus:outline-none pl-9 pr-3 py-2 text-sm text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Right Customization Layers Column */}
          <div className="lg:col-span-7 rpg-retro-panel p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              {/* Layer Tabs */}
              <div className="grid grid-cols-4 gap-1.5 bg-[#070a12] p-1 border border-slate-800">
                {(
                  [
                    { id: 'body', label: t('creator.tabBody') },
                    { id: 'eyes', label: t('creator.tabEyes') },
                    { id: 'hair', label: t('creator.tabHair') },
                    { id: 'outfit', label: t('creator.tabOutfit') },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveLayer(tab.id)}
                    className={`py-2 px-2 text-xs font-semibold cursor-pointer transition-colors ${
                      activeLayer === tab.id
                        ? 'bg-amber-500/20 border border-amber-500/80 text-amber-200'
                        : 'border border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeLayer === 'body' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-200 block">
                      {t('creator.bodyPreset')}
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {BODY_STYLES.map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() =>
                            setAppearance((prev) => ({ ...prev, bodyStyle: style }))
                          }
                          className={`rpg-retro-btn py-2.5 px-3 text-xs font-semibold cursor-pointer ${
                            appearance.bodyStyle === style
                              ? 'border-amber-400 text-amber-200'
                              : 'text-slate-300'
                          }`}
                        >
                          {t(`creator.body_${style}`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <HslColorControl
                    label={t('creator.skinColor')}
                    valueHex={appearance.skinColor}
                    onChange={(hex) =>
                      setAppearance((prev) => ({ ...prev, skinColor: hex }))
                    }
                    presets={['#fde2c4', '#f1c29b', '#d99b6c', '#a96e46', '#6b4226', '#94a3b8']}
                  />
                </div>
              )}

              {activeLayer === 'eyes' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-200 block">
                      {t('creator.eyePreset')}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {EYE_STYLES.map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() =>
                            setAppearance((prev) => ({ ...prev, eyeStyle: style }))
                          }
                          className={`rpg-retro-btn py-2.5 px-3 text-xs font-semibold cursor-pointer ${
                            appearance.eyeStyle === style
                              ? 'border-amber-400 text-amber-200'
                              : 'text-slate-300'
                          }`}
                        >
                          {t(`creator.eye_${style}`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <HslColorControl
                    label={t('creator.eyeColor')}
                    valueHex={appearance.eyeColor}
                    onChange={(hex) =>
                      setAppearance((prev) => ({ ...prev, eyeColor: hex }))
                    }
                    presets={['#0f172a', '#1d4ed8', '#059669', '#d97706', '#dc2626', '#9333ea']}
                  />
                </div>
              )}

              {activeLayer === 'hair' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-200 block">
                      {t('creator.hairPreset')}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {HAIR_STYLES.map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() =>
                            setAppearance((prev) => ({ ...prev, hairStyle: style }))
                          }
                          className={`rpg-retro-btn py-2.5 px-2 text-xs font-semibold cursor-pointer ${
                            appearance.hairStyle === style
                              ? 'border-amber-400 text-amber-200'
                              : 'text-slate-300'
                          }`}
                        >
                          {t(`creator.hair_${style}`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <HslColorControl
                    label={t('creator.hairColor')}
                    valueHex={appearance.hairColor}
                    onChange={(hex) =>
                      setAppearance((prev) => ({ ...prev, hairColor: hex }))
                    }
                    presets={['#1c1917', '#5c3317', '#b45309', '#facc15', '#991b1b', '#e2e8f0']}
                  />
                </div>
              )}

              {activeLayer === 'outfit' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-slate-200 block">
                      {t('creator.outfitPreset')}
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {OUTFIT_STYLES.map((style) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() =>
                            setAppearance((prev) => ({ ...prev, outfitStyle: style }))
                          }
                          className={`rpg-retro-btn py-2.5 px-2 text-xs font-semibold cursor-pointer ${
                            appearance.outfitStyle === style
                              ? 'border-amber-400 text-amber-200'
                              : 'text-slate-300'
                          }`}
                        >
                          {t(`creator.outfit_${style}`)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <HslColorControl
                      label={t('creator.outfitColor')}
                      valueHex={appearance.outfitColor}
                      onChange={(hex) =>
                        setAppearance((prev) => ({ ...prev, outfitColor: hex }))
                      }
                      presets={['#1d4ed8', '#15803d', '#6d28d9', '#991b1b', '#334155']}
                    />
                    <HslColorControl
                      label={t('creator.outfitAccentColor')}
                      valueHex={appearance.outfitAccentColor}
                      onChange={(hex) =>
                        setAppearance((prev) => ({ ...prev, outfitAccentColor: hex }))
                      }
                      presets={['#f59e0b', '#22d3ee', '#e11d48', '#10b981', '#e2e8f0']}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCancel}
                className="rpg-retro-btn px-5 py-2.5 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {t('slots.cancel')}
              </button>
              <button
                type="submit"
                disabled={busySubmit}
                className="rpg-retro-btn border-amber-500 px-6 py-2.5 text-xs sm:text-sm font-semibold text-amber-200 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4 text-emerald-400" />
                <span>{t('creator.confirmPlay')}</span>
              </button>
            </div>
          </div>
        </form>
      </main>

      <div className="relative z-10 h-2" />
    </div>
  );
};
