import { useCallback, useEffect, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { EventRow } from '@/lib/types';
import EventList from '@/components/EventList';
import EventDetail from '@/components/EventDetail';

function getEventIdFromPath(): string | null {
  const match = window.location.pathname.match(/^\/event\/([\w-]+)\/?$/);
  return match ? match[1] : null;
}

export default function App() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [eventId, setEventId] = useState<string | null>(getEventIdFromPath);

  useEffect(() => {
    const onPop = () => setEventId(getEventIdFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadEvents = useCallback(async () => {
    setError(null);
    const [eventsRes, attendanceRes] = await Promise.all([
      supabase.from('events').select('*').order('starts_at', { ascending: true }),
      supabase.from('event_attendance').select('*'),
    ]);
    if (eventsRes.error || attendanceRes.error) {
      setError('Could not load events. Please refresh the page.');
      return;
    }
    const yesByEvent = new Map((attendanceRes.data ?? []).map((a) => [a.event_id, a.yes_count]));
    setEvents((eventsRes.data ?? []).map((e) => ({ ...e, yes_count: yesByEvent.get(e.id) ?? 0 })));
    setLoading(false);
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  function navigate(path: string) {
    window.history.pushState(null, '', path);
    setEventId(getEventIdFromPath());
    window.scrollTo(0, 0);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900 transition hover:text-teal-700"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">
              <CalendarDays className="h-4.5 w-4.5" />
            </span>
            EventRSVP
          </button>
          <span className="hidden text-sm text-slate-500 sm:block">Plan events, collect RSVPs</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {eventId ? (
          <EventDetail
            eventId={eventId}
            onChanged={loadEvents}
          />
        ) : (
          <EventList
            events={events}
            loading={loading}
            error={error}
            onChanged={loadEvents}
          />
        )}
      </main>

      <footer className="mx-auto max-w-4xl px-4 pb-8 pt-4 text-center text-xs text-slate-400">
        EventRSVP — powered by Supabase
      </footer>
    </div>
  );
}
