import { useEffect, useState } from 'react';
import { HomeScreen } from '@/components/HomeScreen';
import { TripScreen, TripScreenLoading } from '@/components/TripScreen';
import {
  createTrip,
  ensureDemoTrip,
  joinTrip,
  loadTripBundle,
  loadTripByCode,
} from '@/lib/data';
import type { TripBundle } from '@/lib/types';

function today(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trips, setTrips] = useState<Awaited<ReturnType<typeof loadTripBundle>>['trip'][]>([]);
  const [activeBundle, setActiveBundle] = useState<TripBundle | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  const refreshTrips = async () => {
    const { listTrips } = await import('@/lib/data');
    try {
      setTrips(await listTrips());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load trips');
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const joinCode = params.get('join');
        await ensureDemoTrip();
        await refreshTrips();

        if (joinCode) {
          const trip = await loadTripByCode(joinCode);
          if (trip) {
            const name = window.prompt(
              `Joining "${trip.name}". Enter your name:`,
              ''
            );
            if (name && name.trim()) {
              const start = trip.start_date ?? today(0);
              await joinTrip(trip.id, name.trim(), start);
            }
            window.history.replaceState({}, '', window.location.pathname);
          }
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Something went wrong');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const openTrip = async (id: string) => {
    try {
      const bundle = await loadTripBundle(id);
      setActiveBundle(bundle);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to open trip');
    }
  };

  const handleJoinCode = async (code: string) => {
    setJoinError(null);
    try {
      const trip = await loadTripByCode(code);
      if (!trip) {
        setJoinError('No trip found with that code.');
        return;
      }
      const name = window.prompt(`Joining "${trip.name}". Enter your name:`, '');
      if (!name || !name.trim()) return;
      const start = trip.start_date ?? today(0);
      await joinTrip(trip.id, name.trim(), start);
      await refreshTrips();
      await openTrip(trip.id);
    } catch (e) {
      setJoinError(e instanceof Error ? e.message : 'Failed to join trip');
    }
  };

  const handleCreate = async (input: Parameters<typeof createTrip>[0]) => {
    try {
      const id = await createTrip(input);
      await refreshTrips();
      await openTrip(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create trip');
    }
  };

  if (loading) return <TripScreenLoading />;

  if (error && !activeBundle) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-100 p-4">
        <div className="max-w-sm rounded-xl bg-white p-6 text-center shadow">
          <p className="text-sm text-red-600">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-3 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (activeBundle) {
    return (
      <TripScreen
        bundle={activeBundle}
        onBack={() => {
          setActiveBundle(null);
          refreshTrips();
        }}
      />
    );
  }

  return (
    <HomeScreen
      trips={trips}
      joinError={joinError}
      onJoinCode={handleJoinCode}
      onCreate={handleCreate}
      onOpen={openTrip}
    />
  );
}
