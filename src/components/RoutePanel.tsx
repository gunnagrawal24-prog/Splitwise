import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bike,
  Bus,
  Car,
  Footprints,
  MapPin,
  Pencil,
  Plane,
  Plus,
  Train,
  Trash2,
} from 'lucide-react';
import type { RouteStop, TravelMode } from '@/lib/types';
import { TRAVEL_MODES } from '@/lib/types';
import { Button, Card, EmptyState, Field, Modal, inputClass } from './ui';

const MODE_ICONS: Record<TravelMode, typeof Car> = {
  car: Car,
  bus: Bus,
  train: Train,
  flight: Plane,
  bike: Bike,
  walk: Footprints,
};

function ModeIcon({ mode }: { mode: TravelMode }) {
  const Icon = MODE_ICONS[mode] ?? Car;
  return <Icon size={14} />;
}

export interface StopDraft {
  name: string;
  travel_mode: TravelMode;
  arrival_time: string;
  departure_time: string;
  duration_minutes: string;
  notes: string;
}

const emptyDraft = (mode: TravelMode = 'car'): StopDraft => ({
  name: '',
  travel_mode: mode,
  arrival_time: '',
  departure_time: '',
  duration_minutes: '',
  notes: '',
});

export function RoutePanel({
  origin,
  destination,
  stops,
  onStopAdd,
  onStopUpdate,
  onStopDelete,
  onStopMove,
}: {
  origin: string;
  destination: string;
  stops: RouteStop[];
  onStopAdd: (draft: StopDraft) => void;
  onStopUpdate: (id: string, draft: StopDraft) => void;
  onStopDelete: (id: string) => void;
  onStopMove: (id: string, dir: -1 | 1) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RouteStop | null>(null);
  const [draft, setDraft] = useState<StopDraft>(emptyDraft());

  const openAdd = (mode: TravelMode = 'car') => {
    setEditing(null);
    setDraft(emptyDraft(mode));
    setModalOpen(true);
  };

  const openEdit = (stop: RouteStop) => {
    setEditing(stop);
    setDraft({
      name: stop.name,
      travel_mode: stop.travel_mode,
      arrival_time: stop.arrival_time ?? '',
      departure_time: stop.departure_time ?? '',
      duration_minutes:
        stop.duration_minutes === null ? '' : String(stop.duration_minutes),
      notes: stop.notes ?? '',
    });
    setModalOpen(true);
  };

  const save = () => {
    if (!draft.name.trim()) return;
    if (editing) onStopUpdate(editing.id, draft);
    else onStopAdd(draft);
    setModalOpen(false);
  };

  const nodes: { key: string; title: string; mode: TravelMode | null }[] = [
    { key: 'origin', title: origin || 'Origin', mode: null },
    ...stops.map((s) => ({ key: s.id, title: s.name, mode: s.travel_mode as TravelMode | null })),
    { key: 'destination', title: destination || 'Destination', mode: null },
  ];

  return (
    <div className="space-y-3">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">Route</h3>
            <p className="text-xs text-stone-500">
              {stops.length} stop{stops.length === 1 ? '' : 's'} between origin and
              destination
            </p>
          </div>
          <Button onClick={() => openAdd()} className="shrink-0">
            <Plus size={15} /> Add stop
          </Button>
        </div>

        {stops.length === 0 && origin && destination ? (
          <EmptyState
            icon={<MapPin size={22} />}
            title="No stops yet"
            hint={`Direct trip from ${origin} to ${destination}. Add stops to build the route.`}
          />
        ) : (
          <ol className="relative space-y-0">
            {nodes.map((node, i) => {
              const stop = stops.find((s) => s.id === node.key) ?? null;
              const isEnd = node.key === 'destination';
              const next = nodes[i + 1];
              const nextStop = next ? stops.find((s) => s.id === next.key) ?? null : null;
              const legMode = (nextStop?.travel_mode ?? stop?.travel_mode ?? 'car') as TravelMode;

              return (
                <li key={node.key}>
                  <div className="flex items-start gap-3 py-1.5">
                    <div className="flex flex-col items-center pt-1">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full ${
                          isEnd
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        <MapPin size={13} />
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-stone-900">
                        {node.title}
                      </p>
                      {stop && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-stone-500">
                          {stop.arrival_time && <span>in {stop.arrival_time.slice(0, 5)}</span>}
                          {stop.departure_time && (
                            <span>out {stop.departure_time.slice(0, 5)}</span>
                          )}
                          {stop.duration_minutes !== null && (
                            <span>{stop.duration_minutes} min stop</span>
                          )}
                        </div>
                      )}
                      {stop?.notes && (
                        <p className="mt-0.5 text-xs italic text-stone-400">{stop.notes}</p>
                      )}
                    </div>
                    {stop && (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          onClick={() => onStopMove(stop.id, -1)}
                          disabled={i <= 1}
                          className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30"
                          aria-label="Move up"
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          onClick={() => onStopMove(stop.id, 1)}
                          disabled={i >= nodes.length - 2}
                          className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30"
                          aria-label="Move down"
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          onClick={() => openEdit(stop)}
                          className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                          aria-label="Edit stop"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => onStopDelete(stop.id)}
                          className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                          aria-label="Delete stop"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {next && (
                    <div className="ml-3 flex items-center gap-2 border-l-2 border-dashed border-stone-200 py-1 pl-5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                        <ModeIcon mode={legMode} />
                        {TRAVEL_MODES.find((m) => m.value === legMode)?.label}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      {modalOpen && (
        <Modal
          title={editing ? 'Edit stop' : 'Add stop'}
          onClose={() => setModalOpen(false)}
        >
          <div className="space-y-3">
            <Field label="Stop name">
              <input
                className={inputClass}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="e.g. Jaisalmer"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Travel mode to reach here">
                <select
                  className={inputClass}
                  value={draft.travel_mode}
                  onChange={(e) =>
                    setDraft({ ...draft, travel_mode: e.target.value as TravelMode })
                  }
                >
                  {TRAVEL_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Duration of stop (minutes)">
                <input
                  type="number"
                  min="0"
                  className={inputClass}
                  value={draft.duration_minutes}
                  onChange={(e) =>
                    setDraft({ ...draft, duration_minutes: e.target.value })
                  }
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Arrival time">
                <input
                  type="time"
                  className={inputClass}
                  value={draft.arrival_time}
                  onChange={(e) => setDraft({ ...draft, arrival_time: e.target.value })}
                />
              </Field>
              <Field label="Departure time">
                <input
                  type="time"
                  className={inputClass}
                  value={draft.departure_time}
                  onChange={(e) => setDraft({ ...draft, departure_time: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Notes">
              <textarea
                className={`${inputClass} h-20 resize-none`}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="Things to do, bookings, reminders..."
              />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={save}>{editing ? 'Save' : 'Add stop'}</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
