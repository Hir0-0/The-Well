/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * render25d/index.ts - Inicializador do renderizador Three.js 2.5D (Etapa 2)
 * com fallback automático e seguro para o Modo 2D caso WebGL falhe.
 */

import * as THREE from 'three';
import type { IRenderer } from '../renderCommon/renderConfig';
import { GameRenderer } from '../render2d/renderer';
import { Renderer25D } from './Renderer25D';

export interface Renderer25DInitResult {
  renderer: IRenderer;
  activeMode: '2d' | '2.5d';
  fallbackReason: string | null;
  threeRevision: string;
}

export function createRenderer25DOrFallback(canvas: HTMLCanvasElement): Renderer25DInitResult {
  const threeRevision = THREE.REVISION;
  try {
    const renderer25d = new Renderer25D(canvas);
    return {
      renderer: renderer25d,
      activeMode: '2.5d',
      fallbackReason: null,
      threeRevision,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(`[render25d] Falha ao iniciar WebGL 2.5D (Three.js r${threeRevision}): ${reason}. Usando fallback automático para Modo 2D.`);
    const fallbackRenderer = new GameRenderer(canvas);
    return {
      renderer: fallbackRenderer,
      activeMode: '2d',
      fallbackReason: `Fallback para 2D: ${reason}`,
      threeRevision,
    };
  }
}
