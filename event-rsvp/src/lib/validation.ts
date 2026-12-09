const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Email is required.';
  if (!EMAIL_RE.test(email.trim())) return 'Please enter a valid email address.';
  return null;
}

export function validateName(name: string): string | null {
  if (!name.trim()) return 'Name is required.';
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
  if (!v.starts_at) errors.starts_at = 'Date and time are required.';
  else if (isNaN(new Date(v.starts_at).getTime())) errors.starts_at = 'Please enter a valid date and time.';
  if (!v.location.trim()) errors.location = 'Location is required.';
  const cap = Number(v.capacity);
  if (!v.capacity.trim()) errors.capacity = 'Capacity is required.';
  else if (!Number.isInteger(cap) || cap < 1) errors.capacity = 'Capacity must be a whole number of at least 1.';
  return errors;
}
