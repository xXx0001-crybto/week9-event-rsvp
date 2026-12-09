import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, MapPin, Users, PartyPopper, CircleX, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { EventRecord, GuestRow, RsvpStatus } from '@/lib/types';
import { formatDateTime } from '@/lib/format';
import { validateEmail, validateName } from '@/lib/validation';

interface Props {
  eventId: string;
  onChanged: () => void;
}

export default function EventDetail({ eventId, onChanged }: Props) {
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [guests, setGuests] = useState<GuestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function loadEvent() {
    setLoading(true);
    setLoadError(null);
    const [eventRes, guestsRes] = await Promise.all([
      supabase.from('events').select('*').eq('id', eventId).maybeSingle(),
      supabase
        .from('public_rsvps')
        .select('*')
        .eq('event_id', eventId)
        .order('created_at', { ascending: true }),
    ]);
    const { data, error } = eventRes;
    setLoading(false);
    if (error || guestsRes.error) {
      setLoadError('Could not load this event. Please try again.');
      return;
    }
    if (!data) {
      setLoadError('This event no longer exists.');
      setEvent(null);
      return;
    }
    setEvent(data);
    setGuests(guestsRes.data ?? []);
  }

  useEffect(() => {
    loadEvent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const yesCount = useMemo(() => guests.filter((g) => g.status === 'yes').length, [guests]);
  const isFull = event ? yesCount >= event.capacity : false;

  async function handleRsvp(status: RsvpStatus) {
    if (!event) return;
    setFormError(null);
    setSuccess(null);
    const nameErr = validateName(name);
    const emailErr = validateEmail(email);
    setErrors({ name: nameErr ?? undefined, email: emailErr ?? undefined });
    if (nameErr || emailErr) return;

    setSubmitting(true);
    // One database call: it normalises the email, updates an earlier RSVP from the same
    // person, and rejects a new "yes" when the event is full.
    const { error } = await supabase.rpc('submit_rsvp', {
      p_event_id: event.id,
      p_name: name.trim(),
      p_email: email.trim(),
      p_status: status,
    });
    const errorMessage = error?.message ?? null;
    setSubmitting(false);

    if (errorMessage) {
      if (errorMessage.includes('Event full')) {
        setFormError('Sorry, this event is full — no more "yes" RSVPs can be accepted.');
      } else {
        setFormError('Something went wrong submitting your RSVP. Please try again.');
      }
      loadEvent();
      return;
    }

    setSuccess(
      status === 'yes'
        ? "You're on the list! See you there."
        : 'Thanks for letting us know — your RSVP was saved.'
    );
    setName('');
    setEmail('');
    setErrors({});
    loadEvent();
    onChanged();
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-32 animate-pulse rounded bg-slate-200" />
        <div className="h-48 animate-pulse rounded-xl bg-slate-200" />
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
        {loadError ?? 'Event not found.'}
        <a href="/" className="ml-2 font-medium underline">
          Back to events
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <a
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        All events
      </a>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="h-2 bg-gradient-to-r from-teal-500 to-emerald-500" />
        <div className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">{event.title}</h1>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                isFull ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {isFull ? 'Event full' : `${event.capacity - yesCount} spots left`}
            </span>
          </div>
          {event.description && <p className="mt-2 text-sm leading-relaxed text-slate-600">{event.description}</p>}
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
            <p className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-slate-400" />
              {formatDateTime(event.starts_at)}
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400" />
              {event.location}
            </p>
          </div>
          <div className="mt-5">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Users className="h-4 w-4 text-slate-400" />
                {yesCount} of {event.capacity} attending
              </span>
              {isFull && <span className="text-xs font-medium text-red-600">Event full</span>}
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${isFull ? 'bg-red-500' : 'bg-teal-500'}`}
                style={{ width: `${Math.min(100, (yesCount / event.capacity) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">RSVP to this event</h2>
        {isFull && (
          <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            Event full — this event has reached its capacity. You can still RSVP "no" to update a previous response.
          </p>
        )}
        <form
          className="mt-4 space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            handleRsvp('yes');
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rsvp-name" className="block text-sm font-medium text-slate-700">
                Your name <span className="text-red-500">*</span>
              </label>
              <input
                id="rsvp-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrors((er) => ({ ...er, name: undefined }));
                }}
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm shadow-sm transition focus:outline-none focus:ring-2 ${
                  errors.name
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-teal-500 focus:ring-teal-200'
                }`}
                placeholder="Jane Doe"
              />
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor="rsvp-email" className="block text-sm font-medium text-slate-700">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                id="rsvp-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((er) => ({ ...er, email: undefined }));
                }}
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm shadow-sm transition focus:outline-none focus:ring-2 ${
                  errors.email
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                    : 'border-slate-300 focus:border-teal-500 focus:ring-teal-200'
                }`}
                placeholder="jane@example.com"
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>
          </div>

          {formError && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {formError}
            </p>
          )}
          {success && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700" role="status">
              {success}
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <PartyPopper className="h-4 w-4" />
              {submitting ? 'Saving…' : 'RSVP Yes'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleRsvp('no')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CircleX className="h-4 w-4" />
              RSVP No
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Guest list{' '}
          <span className="text-sm font-normal text-slate-500">
            ({yesCount} yes · {guests.length - yesCount} no)
          </span>
        </h2>
        {guests.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No RSVPs yet. Be the first to respond!</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {guests.map((r: GuestRow) => (
              <li key={r.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-slate-700">
                  {r.name}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    r.status === 'yes' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {r.status === 'yes' ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Yes
                    </>
                  ) : (
                    <>
                      <CircleX className="h-3.5 w-3.5" /> No
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
