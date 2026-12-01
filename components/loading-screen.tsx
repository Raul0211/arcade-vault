/** Placeholder retro mientras una ruta dinámica resuelve sus params. */
export function LoadingScreen() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <p className="pixel neon-cyan text-[12px] tracking-[0.16em]">
        CARGANDO<span className="animate-pulse">_</span>
      </p>
    </div>
  );
}
