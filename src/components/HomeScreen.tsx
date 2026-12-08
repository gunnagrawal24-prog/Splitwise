import { useState } from 'react';
import { Compass, KeyRound, Plus, Users } from 'lucide-react';
import type { Trip } from '@/lib/types';
import { Button, Card, Field, Modal, inputClass } from './ui';

export function HomeScreen({
  trips,
  joinError,
  onJoinCode,
  onCreate,
  onOpen,
}: {
  trips: Trip[];
  joinError: string | null;
  onJoinCode: (code: string) => void;
  onCreate: (input: {
    name: string;
    origin: string;
    destination: string;
    start_date: string | null;
    end_date: string | null;
    currency: string;
    adminName: string;
  }) => void;
  onOpen: (id: string) => void;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [code, setCode] = useState('');

  return (
    <div className="min-h-screen bg-stone-100">
      <header className="bg-gradient-to-br from-amber-600 via-amber-500 to-orange-500 pb-16 pt-10 sm:pb-20 sm:pt-14">
        <div className="mx-auto max-w-3xl px-4">
          <div className="flex items-center gap-2 text-white">
            <Compass size={26} />
            <span className="text-lg font-bold tracking-tight">TripSplit</span>
          </div>
          <h1 className="mt-4 text-2xl font-bold leading-tight text-white sm:text-3xl">
            Plan the route. Split every rupee.
          </h1>
          <p className="mt-2 max-w-md text-sm text-amber-50">
            Collaborative multi-stop trip planning with smart expense
            settlement that handles late joiners and early leavers.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-amber-700 shadow-sm transition hover:bg-amber-50"
            >
              <Plus size={16} /> Create a trip
            </button>
            <button
              onClick={() => setJoinOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-800/30 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/40 transition hover:bg-amber-800/50"
            >
              <KeyRound size={16} /> Join with a code
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-10 max-w-3xl px-4 pb-16 sm:-mt-12">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">
          Your trips
        </h2>
        {trips.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm text-stone-500">
              No trips yet. Create one or join with a code.
            </p>
          </Card>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {trips.map((t) => (
              <li key={t.id}>
                <button
                  onClick={() => onOpen(t.id)}
                  className="w-full rounded-xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="truncate text-sm font-semibold text-stone-900">
                      {t.name}
                    </h3>
                    {t.is_closed && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                        settled
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs text-stone-500">
                    {t.origin || '—'} → {t.destination || '—'}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs text-stone-400">
                    <span className="inline-flex items-center gap-1">
                      <Users size={12} /> code {t.join_code}
                    </span>
                    <span className="font-medium text-amber-700">{t.currency}</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {createOpen && (
        <CreateTripModal
          onClose={() => setCreateOpen(false)}
          onCreate={(input) => {
            setCreateOpen(false);
            onCreate(input);
          }}
        />
      )}

      {joinOpen && (
        <Modal title="Join a trip" onClose={() => setJoinOpen(false)}>
          <div className="space-y-3">
            <Field label="Trip code">
              <input
                className={`${inputClass} font-mono uppercase tracking-widest`}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                maxLength={10}
              />
            </Field>
            {joinError && (
              <p className="text-xs text-red-600">{joinError}</p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" onClick={() => setJoinOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (code.trim()) onJoinCode(code.trim());
                }}
              >
                Find trip
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CreateTripModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (input: {
    name: string;
    origin: string;
    destination: string;
    start_date: string | null;
    end_date: string | null;
    currency: string;
    adminName: string;
  }) => void;
}) {
  const [name, setName] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [adminName, setAdminName] = useState('');

  return (
    <Modal title="Create a trip" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Trip name">
          <input
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Kerala Backwaters"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Origin">
            <input
              className={inputClass}
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Delhi"
            />
          </Field>
          <Field label="Destination">
            <input
              className={inputClass}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Goa"
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">
            <input
              type="date"
              className={inputClass}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </Field>
          <Field label="End date">
            <input
              type="date"
              className={inputClass}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Currency">
            <select
              className={inputClass}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </Field>
          <Field label="Your name (admin)">
            <input
              className={inputClass}
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="e.g. Aarav"
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!name.trim() || !adminName.trim()}
            onClick={() =>
              onCreate({
                name: name.trim(),
                origin: origin.trim(),
                destination: destination.trim(),
                start_date: startDate || null,
                end_date: endDate || null,
                currency,
                adminName: adminName.trim(),
              })
            }
          >
            Create trip
          </Button>
        </div>
      </div>
    </Modal>
  );
}
