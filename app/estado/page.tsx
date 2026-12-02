import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Estado · Arcade Vault",
  robots: { index: false, follow: false },
};

interface CheckResult {
  name: "API REST" | "AUTH";
  ok: boolean;
  detail: string; // "OK" o el mensaje de error
  ms: number; // tiempo de respuesta
}

// Tabla que no existe a propósito: con una key válida PostgREST responde 404
// y con una key inválida responde 401. No crea nada en la base de datos.
// (La raíz /rest/v1/ exige una secret key, así que no sirve con la publishable.)
const REST_PROBE_PATH = "/rest/v1/__estado_diagnostico?select=*&limit=0";
const REST_TIMEOUT_MS = 5000;

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.name === "TimeoutError"
      ? `SIN RESPUESTA EN ${REST_TIMEOUT_MS / 1000} S`
      : error.message;
  }
  return String(error);
}

async function checkRest(): Promise<CheckResult> {
  const start = performance.now();
  try {
    const res = await fetch(`${SUPABASE_URL}${REST_PROBE_PATH}`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(REST_TIMEOUT_MS),
    });
    const ms = performance.now() - start;

    if (res.status === 401) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      return {
        name: "API REST",
        ok: false,
        detail: `HTTP 401 · ${body?.message ?? "No autorizado"}`,
        ms,
      };
    }
    return { name: "API REST", ok: true, detail: "OK", ms };
  } catch (error) {
    return {
      name: "API REST",
      ok: false,
      detail: errorMessage(error),
      ms: performance.now() - start,
    };
  }
}

async function checkAuth(): Promise<CheckResult> {
  const start = performance.now();
  try {
    const supabase = await createClient();
    // Sin sesión devuelve { data: null, error: null }: eso cuenta como OK.
    const { error } = await supabase.auth.getClaims();
    const ms = performance.now() - start;
    return error
      ? { name: "AUTH", ok: false, detail: error.message, ms }
      : { name: "AUTH", ok: true, detail: "OK", ms };
  } catch (error) {
    return {
      name: "AUTH",
      ok: false,
      detail: errorMessage(error),
      ms: performance.now() - start,
    };
  }
}

function CheckRow({ name, status, tone, detail, ms }: {
  name: string;
  status: string;
  tone: "ok" | "err" | "wait";
  detail: string;
  ms?: number;
}) {
  return (
    <li className={`status-row ${tone}`}>
      <div className="status-line">
        <span className="status-name">{name}</span>
        <span className="status-dots" aria-hidden="true" />
        <span className="status-val">
          {status}
          {tone === "wait" && <span className="blink">_</span>}
        </span>
      </div>
      <div className="status-meta">
        <span className="status-detail">{detail}</span>
        {ms !== undefined && <span className="status-ms">{Math.round(ms)} MS</span>}
      </div>
    </li>
  );
}

async function Checks() {
  const results = await Promise.all([checkRest(), checkAuth()]);
  return (
    <ul className="status-list">
      {results.map((r) => (
        <CheckRow
          key={r.name}
          name={r.name}
          status={r.ok ? "OK" : "ERROR"}
          tone={r.ok ? "ok" : "err"}
          detail={r.detail}
          ms={r.ms}
        />
      ))}
    </ul>
  );
}

function ChecksFallback() {
  return (
    <ul className="status-list" role="status" aria-live="polite">
      <CheckRow name="API REST" status="COMPROBANDO" tone="wait" detail="ESPERANDO RESPUESTA" />
      <CheckRow name="AUTH" status="COMPROBANDO" tone="wait" detail="ESPERANDO RESPUESTA" />
    </ul>
  );
}

export default function EstadoPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <section className="av-status fade-in">
      <div className="status-panel">
        <header className="status-head">
          <h1 className="pixel neon-cyan">MODO SERVICIO</h1>
          <p>CONEXIÓN CON SUPABASE. ESTA PÁGINA SOLO EXISTE EN DESARROLLO.</p>
        </header>
        <Suspense fallback={<ChecksFallback />}>
          <Checks />
        </Suspense>
        <p className="status-foot">RECARGA LA PÁGINA PARA REPETIR LAS COMPROBACIONES</p>
      </div>
    </section>
  );
}
