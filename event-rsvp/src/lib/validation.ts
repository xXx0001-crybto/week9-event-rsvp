// Keep these in step with the CHECK constraints in supabase/migrations.
export const LIMITS = { title: 120, location: 200, description: 2000, name: 100, email: 254, capacity: 100000 };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Email is required.';
  if (email.trim().length > LIMITS.email || !EMAIL_RE.test(email.trim())) return 'Please enter a valid email address.';
  return null;
}

export function validateName(name: string): string | null {
  if (!name.trim()) return 'Name is required.';
  if (name.trim().length > LIMITS.name) return `Name must be at most ${LIMITS.name} characters.`;
  return null;
}

export interface EventFormValues {
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: string;
}

export function validateEventForm(v: EventFormValues): Partial<Record<keyof EventFormValues, string>> {
  const errors: Partial<Record<keyof EventFormValues, string>> = {};
  if (!v.title.trim()) errors.title = 'Title is required.';
  else if (v.title.trim().length > LIMITS.title) errors.title = `Title must be at most ${LIMITS.title} characters.`;
  if (v.description.trim().length > LIMITS.description) errors.description = `Description must be at most ${LIMITS.description} characters.`;
  if (!v.starts_at) errors.starts_at = 'Date and time are required.';
  else if (isNaN(new Date(v.starts_at).getTime())) errors.starts_at = 'Please enter a valid date and time.';
  if (!v.location.trim()) errors.location = 'Location is required.';
  else if (v.location.trim().length > LIMITS.location) errors.location = `Location must be at most ${LIMITS.location} characters.`;
  const cap = Number(v.capacity);
  if (!v.capacity.trim()) errors.capacity = 'Capacity is required.';
  else if (!Number.isInteger(cap) || cap < 1) errors.capacity = 'Capacity must be a whole number of at least 1.';
  else if (cap > LIMITS.capacity) errors.capacity = `Capacity must be at most ${LIMITS.capacity}.`;
  return errors;
}
