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
};

/** An event plus how many guests have said yes (from the `event_attendance` view). */
export type EventRow = EventRecord & { yes_count: number };

/** A guest as shown publicly: name and answer only. Emails are never sent to the browser. */
export type GuestRow = {
  id: string;
  event_id: string;
  name: string;
  status: RsvpStatus;
  created_at: string;
};

export type AttendanceRow = {
  event_id: string;
  yes_count: number;
  no_count: number;
};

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
    };
    Views: {
      public_rsvps: { Row: GuestRow; Relationships: [] };
      event_attendance: { Row: AttendanceRow; Relationships: [] };
    };
    Functions: {
      submit_rsvp: {
        Args: { p_event_id: string; p_name: string; p_email: string; p_status: RsvpStatus };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export function countYesRsvps(event: EventRow): number {
  return event.yes_count;
}
