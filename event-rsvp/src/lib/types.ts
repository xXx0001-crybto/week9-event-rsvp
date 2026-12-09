export type RsvpStatus = 'yes' | 'no';

export type EventRecord = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
  created_at: string;
  updated_at: string;
}

/** An event as returned by the app's queries: the row plus its embedded RSVPs. */
export type EventRow = EventRecord & { rsvps?: RsvpRow[] };

export type RsvpRow = {
  id: string;
  event_id: string;
  name: string;
  email: string;
  status: RsvpStatus;
  created_at: string;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      events: {
        Row: EventRecord;
        Insert: {
          title: string;
          description?: string;
          starts_at: string;
          location: string;
          capacity: number;
        };
        Update: {
          title?: string;
          description?: string;
          starts_at?: string;
          location?: string;
          capacity?: number;
        };
        Relationships: [];
      };
      rsvps: {
        Row: RsvpRow;
        Insert: {
          event_id: string;
          name: string;
          email: string;
          status: RsvpStatus;
        };
        Update: {
          name?: string;
          email?: string;
          status?: RsvpStatus;
        };
        Relationships: [
          {
            foreignKeyName: 'rsvps_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export function countYesRsvps(event: EventRow): number {
  return (event.rsvps ?? []).filter((r) => r.status === 'yes').length;
}
