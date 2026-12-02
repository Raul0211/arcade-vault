import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Leaderboard } from "@/components/leaderboard";
import { LoadingScreen } from "@/components/loading-screen";
import { getGame, getGames } from "@/lib/data/games";
import { getLeaderboard, type ScoreRow } from "@/lib/data/scores";

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/juegos/[id]">): Promise<Metadata> {
  const { id } = await params;
  const game = await getGame(id);
  return game ? { title: `${game.title} · Arcade Vault`, description: game.short } : {};
}

export default function GameDetailPage({ params }: PageProps<"/juegos/[id]">) {
  // params se lee dentro de <Suspense> para que la navegación cliente sea instantánea (Cache Components).
  return (
    <Suspense fallback={<LoadingScreen />}>
      <GameDetail params={params} />
    </Suspense>
  );
}

async function GameDetail({ params }: { params: PageProps<"/juegos/[id]">["params"] }) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return (
    <div className="av-detail fade-in">
      <div className="flex flex-col gap-6">
        <div className="detail-cover">
          <div className={`cover-bg ${game.cover}`} />
        </div>
        <Suspense fallback={<Leaderboard title="TOP 10" status="loading" />}>
          <Top10 gameId={game.id} />
        </Suspense>
      </div>

      <div className="detail-info">
        <h2 className={`neon-${game.color}`}>{game.title}</h2>
        <div className="detail-tags">
          <span>{game.cat}</span>
          <span>1 JUGADOR</span>
        </div>
        <p>{game.long}</p>

        <div className="stat-strip">
          <div>
            <div className="l">Mejor puntuación</div>
            <div className="v">{game.best.toLocaleString("es-ES")}</div>
          </div>
          <div>
            <div className="l">Partidas</div>
            <div className="v">{game.plays}</div>
          </div>
          <div>
            <div className="l">Categoría</div>
            <div className="v">{game.cat}</div>
          </div>
        </div>

        <div className="detail-actions">
          <Link href={`/juegos/${game.id}/jugar`} className="btn lg pulse">
            JUGAR
          </Link>
          <Link href="/" className="btn ghost lg">
            VOLVER
          </Link>
        </div>
      </div>
    </div>
  );
}

/** TOP 10 real. Si la lectura falla muestra SEÑAL PERDIDA sin romper el resto del Detalle. */
async function Top10({ gameId }: { gameId: string }) {
  let rows: ScoreRow[];
  try {
    rows = await getLeaderboard(gameId, 10);
  } catch (error) {
    console.error(error);
    return <Leaderboard title="TOP 10" status="error" />;
  }
  return <Leaderboard title="TOP 10" rows={rows} />;
}
