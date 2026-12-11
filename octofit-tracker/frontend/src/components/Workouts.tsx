import { getJson } from '../api/client.js';
import { useResource } from '../api/useResource.js';

type Suggestion = { _id?: string; title: string; reason: string };
const loadWorkouts = () => getJson<{ suggestions: Suggestion[] }>(
  `/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`,
);

export default function Workouts() {
  const state = useResource(loadWorkouts);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns for mona@example.com.</p>
        {state.status === 'loading' && <p role="status">Loading workout suggestions...</p>}
        {state.status === 'error' && <p role="alert">Unable to load workout suggestions: {state.message}</p>}
        {state.status === 'success' && (state.data.suggestions.length === 0
          ? <p>No workout suggestions yet.</p>
          : <ul>{state.data.suggestions.map((suggestion, index) => (
            <li key={suggestion._id ?? index}><strong>{suggestion.title}</strong>: {suggestion.reason}</li>
          ))}</ul>)}
      </div>
    </section>
  );
}
