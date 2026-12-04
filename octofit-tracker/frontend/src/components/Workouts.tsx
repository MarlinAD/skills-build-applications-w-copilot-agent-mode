import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type Workout = { title: string; reason: string; focus?: string; minutes?: number };

export default function Workouts() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getJson<{ suggestions: Workout[] }>(`/api/workouts/suggestions/${encodeURIComponent('mona@example.com')}`)
      .then((data) => setWorkouts(data.suggestions))
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Unavailable'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <CapabilityCard title="Workout suggestions" description="Recommend workouts from activity patterns." loading={loading} error={error}>
      {workouts.length === 0 ? (
        <p>No workout suggestions yet.</p>
      ) : (
        <ul className="list-group list-group-flush">
          {workouts.map((workout, index) => (
            <li className="list-group-item" key={index}>
              <strong>{workout.title}</strong>
              {workout.reason ? ` - ${workout.reason}` : ''}
            </li>
          ))}
        </ul>
      )}
    </CapabilityCard>
  );
}
