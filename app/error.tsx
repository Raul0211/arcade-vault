"use client"; // Los error boundaries tienen que ser Client Components

import Link from "next/link";
import { useEffect } from "react";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="av-hero fade-in flex min-h-[60vh] flex-col items-center justify-center gap-6">
      {/* `!`: .av-hero h1 / .av-hero .sub son reglas sin capa y ganan a las utilidades */}
      <h1 className="flicker text-[clamp(40px,10vw,110px)]!">ERROR</h1>
      <div className="sub mt-0!">
        SEÑAL PERDIDA <span className="blink">_</span>
      </div>
      <p className="max-w-md font-mono text-sm text-ink-dim">
        No pudimos conectar con el vault. Comprueba tu conexión e inténtalo de nuevo.
      </p>
      <div className="flex flex-wrap justify-center gap-4">
        <button type="button" className="btn lg" onClick={() => retry()}>
          REINTENTAR
        </button>
        <Link href="/" className="btn ghost lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </section>
  );
}
