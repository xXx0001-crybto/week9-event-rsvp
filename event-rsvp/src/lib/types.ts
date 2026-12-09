export type RsvpStatus = 'yes' | 'no';

export interface EventRow {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
  created_at: string;
  updated_at: string;
  rsvps?: RsvpRow[];
}

export interface RsvpRow {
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
        Row: EventRow;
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
      };
    };
  };
}

export function countYesRsvps(event: EventRow): number {
  return (event.rsvps ?? []).filter((r) => r.status === 'yes').length;
}
