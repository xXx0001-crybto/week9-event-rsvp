import { useEffect, useState } from 'react';
import { CalendarDays, MapPin, Users, Plus, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { EventRow } from '@/lib/types';
import { countYesRsvps } from '@/lib/types';
import { formatDateTime } from '@/lib/format';
import EventForm from '@/components/EventForm';

interface Props {
  events: EventRow[];
  loading: boolean;
  error: string | null;
  onChanged: () => void;
}

export default function EventList({ events, loading, error, onChanged }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<EventRow | null>(null);
  const [deleting, setDeleting] = useState<EventRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Lock body scroll while a modal is open
  useEffect(() => {
    document.body.style.overflow = showForm || editing || deleting ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showForm, editing, deleting]);

  async function handleDelete() {
    if (!deleting) return;
    setDeleteError(null);
    const { error } = await supabase.from('events').delete().eq('id', deleting.id);
    if (error) {
      setDeleteError('Could not delete this event. Please try again.');
      return;
    }
    setDeleting(null);
    onChanged();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold text-slate-900">Upcoming events</h2>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          Create event
        </button>
      </div>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl bg-slate-200" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && events.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-16 text-center">
          <CalendarDays className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-900">No events yet</p>
          <p className="mt-1 text-sm text-slate-500">Create your first event to start collecting RSVPs.</p>
          <button
            onClick={() => setShowForm(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Create event
          </button>
        </div>
      )}

      {!loading && !error && events.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {events.map((event) => {
            const yes = countYesRsvps(event);
            const full = yes >= event.capacity;
            return (
              <a
                key={event.id}
                href={`/event/${event.id}`}
                className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-slate-900 group-hover:text-teal-700">{event.title}</h3>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      full ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {full ? 'Full' : `${event.capacity - yes} spots left`}
                  </span>
                </div>
                {event.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{event.description}</p>
                )}
                <div className="mt-3 space-y-1 text-sm text-slate-600">
                  <p className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-slate-400" />
                    {formatDateTime(event.starts_at)}
                  </p>
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    {event.location}
                  </p>
                </div>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {yes} of {event.capacity} going
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${full ? 'bg-red-500' : 'bg-teal-500'}`}
                      style={{ width: `${Math.min(100, (yes / event.capacity) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      setEditing(event);
                    }}
                    className="text-xs font-medium text-slate-500 transition hover:text-slate-800"
                  >
                    Edit
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      setDeleteError(null);
                      setDeleting(event);
                    }}
                    className="text-xs font-medium text-slate-500 transition hover:text-red-600"
                  >
                    Delete
                  </button>
                </div>
              </a>
            );
          })}
        </div>
      )}

      {(showForm || editing) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => {
            setShowForm(false);
            setEditing(null);
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {editing ? 'Edit event' : 'Create a new event'}
              </h3>
              <button
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <EventForm
              initial={editing}
              onDone={() => {
                setShowForm(false);
                setEditing(null);
                onChanged();
              }}
              onCancel={() => {
                setShowForm(false);
                setEditing(null);
              }}
            />
          </div>
        </div>
      )}

      {deleting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setDeleting(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900">Delete this event?</h3>
            <p className="mt-2 text-sm text-slate-600">
              "{deleting.title}" and all of its RSVPs will be permanently removed.
            </p>
            {deleteError && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setDeleting(null)}
                className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
              >
                Delete event
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
