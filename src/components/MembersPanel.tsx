import { useState } from 'react';
import { CalendarDays, Crown, Link2, UserPlus } from 'lucide-react';
import type { Member, MemberRole } from '@/lib/types';
import { Button, Card, Field, Modal, inputClass } from './ui';

export function MembersPanel({
  members,
  joinCode,
  onAdd,
  onUpdate,
  onDelete,
}: {
  members: Member[];
  joinCode: string;
  onAdd: (name: string, joinedAt: string) => void;
  onUpdate: (id: string, patch: { role?: MemberRole; left_at?: string | null }) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [joinedAt, setJoinedAt] = useState(new Date().toISOString().slice(0, 10));

  const shareUrl = `${window.location.origin}/?join=${joinCode}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // clipboard unavailable; link is still selectable
    }
  };

  return (
    <div className="space-y-3">
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">
              Members ({members.length})
            </h3>
            <p className="text-xs text-stone-500">
              Join code and per-member trip dates
            </p>
          </div>
          <Button onClick={() => setOpen(true)} className="shrink-0">
            <UserPlus size={15} /> Add
          </Button>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-lg bg-stone-50 p-2.5">
          <Link2 size={15} className="shrink-0 text-stone-400" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] uppercase tracking-wide text-stone-400">
              Shareable join code
            </p>
            <p className="font-mono text-sm font-semibold tracking-widest text-stone-900">
              {joinCode}
            </p>
          </div>
          <Button variant="secondary" onClick={copyLink} className="shrink-0">
            Copy invite link
          </Button>
        </div>

        <ul className="mt-2 divide-y divide-stone-100">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-semibold text-amber-800">
                {m.name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-medium text-stone-900">
                  {m.name}
                  {m.role === 'admin' && (
                    <Crown size={12} className="text-amber-500" />
                  )}
                </p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-stone-500">
                  <CalendarDays size={11} />
                  joined {m.joined_at}
                  {m.left_at ? ` · left ${m.left_at}` : ' · active'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <select
                  value={m.role}
                  onChange={(e) =>
                    onUpdate(m.id, { role: e.target.value as MemberRole })
                  }
                  className="rounded border border-stone-300 bg-white px-1.5 py-1 text-xs"
                  aria-label={`Role for ${m.name}`}
                >
                  <option value="admin">Admin</option>
                  <option value="member">Member</option>
                </select>
                <button
                  onClick={() =>
                    onUpdate(m.id, { left_at: m.left_at ? null : new Date().toISOString().slice(0, 10) })
                  }
                  className="rounded border border-stone-300 px-2 py-1 text-xs text-stone-600 hover:bg-stone-50"
                  title={m.left_at ? 'Mark as returned' : 'Mark as left the trip'}
                >
                  {m.left_at ? 'Returned' : 'Left'}
                </button>
                <button
                  onClick={() => onDelete(m.id)}
                  className="rounded p-1.5 text-stone-300 hover:bg-red-50 hover:text-red-500"
                  aria-label={`Remove ${m.name}`}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                  </svg>
                </button>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {open && (
        <Modal title="Add member" onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <Field label="Name">
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Vikram"
              />
            </Field>
            <Field
              label="Joined on"
              hint="Expenses dated before this day will exclude this member (late-joiner rule)."
            >
              <input
                type="date"
                className={inputClass}
                value={joinedAt}
                onChange={(e) => setJoinedAt(e.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!name.trim()) return;
                  onAdd(name.trim(), joinedAt);
                  setName('');
                  setOpen(false);
                }}
              >
                Add member
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
