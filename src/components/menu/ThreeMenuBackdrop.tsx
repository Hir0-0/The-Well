/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ThreeMenuBackdrop.tsx - Fundo contínuo de Lore (A.3) e Menu Principal (A.6).
 * Fase 4: Renderiza o mapa do mundo estilo Tibia em 3 camadas de Paralaxe via ParallaxLoreMap.
 */

import React from 'react';
import { ParallaxLoreMap, type ParallaxMapMode } from './ParallaxLoreMap';

export type BackdropMode = ParallaxMapMode;

interface ThreeMenuBackdropProps {
  mode: BackdropMode;
  chapterIndex?: number;
}

export const ThreeMenuBackdrop: React.FC<ThreeMenuBackdropProps> = ({
  mode,
  chapterIndex = 0,
}) => {
  return <ParallaxLoreMap mode={mode} chapterIndex={chapterIndex} />;
};

