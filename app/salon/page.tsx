import type { Metadata } from "next";
import { HallOfFame, type Boards } from "@/components/hall-of-fame";
import { getGames } from "@/lib/data/games";
import { getLeaderboard } from "@/lib/data/scores";

export const metadata: Metadata = {
  title: "Salón de la Fama · Arcade Vault",
};

const HALL_ROWS = 12;

export default async function SalonPage() {
  const games = await getGames();

  // Top 12 de cada juego. Si un leaderboard no se puede leer queda en null
  // (SEÑAL PERDIDA en su pestaña) sin romper el resto de la página.
  const entries = await Promise.all(
    games.map(async (g) => {
      try {
        return [g.id, await getLeaderboard(g.id, HALL_ROWS)] as const;
      } catch (error) {
        console.error(error);
        return [g.id, null] as const;
      }
    }),
  );
  const boards: Boards = Object.fromEntries(entries);

  return <HallOfFame games={games} boards={boards} />;
}
