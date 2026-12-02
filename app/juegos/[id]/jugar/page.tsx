import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GamePlayer } from "@/components/game-player";
import { LoadingScreen } from "@/components/loading-screen";
import { getGame, getGames } from "@/lib/data/games";

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/juegos/[id]/jugar">): Promise<Metadata> {
  const { id } = await params;
  const game = await getGame(id);
  return game ? { title: `Jugando ${game.title} · Arcade Vault` } : {};
}

export default function PlayPage({ params }: PageProps<"/juegos/[id]/jugar">) {
  // params se lee dentro de <Suspense> para que la navegación cliente sea instantánea (Cache Components).
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Player params={params} />
    </Suspense>
  );
}

async function Player({ params }: { params: PageProps<"/juegos/[id]/jugar">["params"] }) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
