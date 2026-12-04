"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { createBreakoutEngine } from "@/games/bloque-buster/engine";
import type { BreakoutEngine } from "@/games/bloque-buster/types";
import type { GameCanvasProps } from "@/games/registry";

// Dispositivos sin teclado: el juego no arranca y se muestra un aviso.
const TOUCH_QUERY = "(hover: none) and (pointer: coarse)";

const isTouchOnly = () => window.matchMedia(TOUCH_QUERY).matches;

function subscribeTouchOnly(onChange: () => void) {
  const mql = window.matchMedia(TOUCH_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/** En el servidor y durante la hidratación vale false; se evalúa tras montar. */
function useTouchOnly() {
  return useSyncExternalStore(subscribeTouchOnly, isTouchOnly, () => false);
}

export function BloqueBusterCanvas({
  paused,
  endRequested,
  runId,
  onGameOver,
  onPauseRequest,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<BreakoutEngine | null>(null);

  // Callbacks en refs: cambiar de callback no recrea el motor.
  const onGameOverRef = useRef(onGameOver);
  const onPauseRequestRef = useRef(onPauseRequest);
  useLayoutEffect(() => {
    onGameOverRef.current = onGameOver;
    onPauseRequestRef.current = onPauseRequest;
  });

  // Último valor de `paused` conocido. Se adelanta a true al pedir la pausa por
  // pérdida de foco, para que blur + visibilitychange no la alternen dos veces.
  const pausedRef = useRef(paused);

  const touchOnly = useTouchOnly();

  // Crear / destruir el motor (compatible con el doble montaje de StrictMode).
  // Se reevalúa si cambia el tipo de dispositivo; la media query se consulta aquí
  // directamente para no arrancar el motor ni un instante durante la hidratación.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || isTouchOnly()) return;
    const engine = createBreakoutEngine(canvas, {
      onGameOver: (score) => onGameOverRef.current(score),
      onPauseRequest: () => onPauseRequestRef.current(),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [touchOnly]);

  // Pausa: la fuente de verdad es la prop `paused`.
  useEffect(() => {
    pausedRef.current = paused;
    if (paused) engineRef.current?.pause();
    else engineRef.current?.resume();
  }, [paused]);

  // FIN: termina la partida y el motor notifica onGameOver.
  useEffect(() => {
    if (endRequested) engineRef.current?.end();
  }, [endRequested]);

  // JUGAR DE NUEVO: cada cambio de runId reinicia la partida.
  const lastRunIdRef = useRef(runId);
  useEffect(() => {
    if (lastRunIdRef.current === runId) return;
    lastRunIdRef.current = runId;
    // Una petición de pausa ignorada con el modal abierto no debe quedar pendiente.
    pausedRef.current = paused;
    engineRef.current?.restart();
    // `paused` se lee solo para resincronizar; el reinicio depende únicamente de runId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  // Pausa automática al ocultar la pestaña o perder el foco.
  useEffect(() => {
    const requestPause = () => {
      // Sin motor (aviso táctil) no hay partida que pausar.
      if (pausedRef.current || !engineRef.current) return;
      pausedRef.current = true;
      onPauseRequestRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") requestPause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", requestPause);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", requestPause);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="mono absolute inset-0 block h-full w-full"
        aria-label="Partida de BLOQUE BUSTER"
      />
      {touchOnly && (
        <div className="crt-content z-5">
          <div className="pixel neon-yellow text-[16px]">REQUIERE TECLADO</div>
        </div>
      )}
    </>
  );
}
