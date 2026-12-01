import Link from "next/link";

export default function NotFound() {
  return (
    <section className="av-hero fade-in flex min-h-[60vh] flex-col items-center justify-center gap-6">
      {/* `!`: .av-hero h1 / .av-hero .sub son reglas sin capa y ganan a las utilidades */}
      <h1 className="flicker text-[clamp(64px,16vw,160px)]!">404</h1>
      <div className="sub mt-0!">
        FIN DE LA PARTIDA <span className="blink">_</span>
      </div>
      <p className="max-w-md font-mono text-sm text-ink-dim">
        Esta pantalla no existe en el vault. Puede que el juego se haya retirado o que el enlace esté mal escrito.
      </p>
      <Link href="/" className="btn lg">
        VOLVER A LA BIBLIOTECA
      </Link>
    </section>
  );
}
