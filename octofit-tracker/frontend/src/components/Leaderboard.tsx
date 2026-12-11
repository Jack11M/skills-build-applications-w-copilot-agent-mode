import { getJson } from '../api/client.js';
import { useResource } from '../api/useResource.js';

type Entry = { teamName: string; totalPoints: number; rank: number };
const loadLeaderboard = () => getJson<{ leaderboard: Entry[] }>('/api/leaderboard');

export default function Leaderboard() {
  const state = useResource(loadLeaderboard);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Leaderboard</h2>
        <p>Compare team point totals.</p>
        {state.status === 'loading' && <p role="status">Loading leaderboard...</p>}
        {state.status === 'error' && <p role="alert">Unable to load leaderboard: {state.message}</p>}
        {state.status === 'success' && (state.data.leaderboard.length === 0
          ? <p>No leaderboard scores yet.</p>
          : <ol>{state.data.leaderboard.map((entry) => (
            <li key={entry.rank}>{entry.teamName}: {entry.totalPoints} points</li>
          ))}</ol>)}
      </div>
    </section>
  );
}
