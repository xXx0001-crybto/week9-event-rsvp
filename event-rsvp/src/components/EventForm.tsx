import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { EventRow } from '@/lib/types';
import { validateEventForm, type EventFormValues } from '@/lib/validation';
import { toDateInputValue } from '@/lib/format';

interface Props {
  initial?: EventRow | null;
  onDone: () => void;
  onCancel: () => void;
}

const EMPTY: EventFormValues = {
  title: '',
  description: '',
  starts_at: '',
  location: '',
  capacity: '',
};

export default function EventForm({ initial, onDone, onCancel }: Props) {
  const [values, setValues] = useState<EventFormValues>(
    initial
      ? {
          title: initial.title,
          description: initial.description,
          starts_at: toDateInputValue(initial.starts_at),
          location: initial.location,
          capacity: String(initial.capacity),
        }
      : EMPTY
  );
  const [errors, setErrors] = useState<Partial<Record<keyof EventFormValues, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function set<K extends keyof EventFormValues>(key: K, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errs = validateEventForm(values);
    if (Object.values(errs).some(Boolean)) {
      setErrors(errs);
      return;
    }
    setSaving(true);
    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      starts_at: new Date(values.starts_at).toISOString(),
      location: values.location.trim(),
      capacity: Number(values.capacity),
    };
    const { error } = initial
      ? await supabase.from('events').update(payload).eq('id', initial.id)
      : await supabase.from('events').insert(payload);
    setSaving(false);
    if (error) {
      setFormError(
        error.message.includes('Capacity cannot be lower')
          ? error.message
          : 'Something went wrong saving the event. Please try again.'
      );
      return;
    }
    onDone();
  }

  const inputClass = (hasError?: string) =>
    `mt-1 w-full rounded-lg border px-3 py-2 text-sm shadow-sm transition focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
        : 'border-slate-300 focus:border-teal-500 focus:ring-teal-200'
    }`;

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
      <div>
        <label htmlFor="title" className="block text-sm font-medium text-slate-700">
          Title <span className="text-red-500">*</span>
        </label>
        <input
          id="title"
          type="text"
          value={values.title}
          onChange={(e) => set('title', e.target.value)}
          className={inputClass(errors.title)}
          placeholder="Spring meetup"
        />
        {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
      </div>

      <div>
        <label htmlFor="description" className="block text-sm font-medium text-slate-700">
          Description
        </label>
        <textarea
          id="description"
          rows={3}
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          className={inputClass()}
          placeholder="What is this event about?"
        />
        {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="starts_at" className="block text-sm font-medium text-slate-700">
            Date &amp; time <span className="text-red-500">*</span>
          </label>
          <input
            id="starts_at"
            type="datetime-local"
            value={values.starts_at}
            onChange={(e) => set('starts_at', e.target.value)}
            className={inputClass(errors.starts_at)}
          />
          {errors.starts_at && <p className="mt-1 text-xs text-red-600">{errors.starts_at}</p>}
        </div>
        <div>
          <label htmlFor="capacity" className="block text-sm font-medium text-slate-700">
            Capacity <span className="text-red-500">*</span>
          </label>
          <input
            id="capacity"
            type="number"
            min={1}
            step={1}
            value={values.capacity}
            onChange={(e) => set('capacity', e.target.value)}
            className={inputClass(errors.capacity)}
            placeholder="50"
          />
          {errors.capacity && <p className="mt-1 text-xs text-red-600">{errors.capacity}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="location" className="block text-sm font-medium text-slate-700">
          Location <span className="text-red-500">*</span>
        </label>
        <input
          id="location"
          type="text"
          value={values.location}
          onChange={(e) => set('location', e.target.value)}
          className={inputClass(errors.location)}
          placeholder="Community hall, Main St"
        />
        {errors.location && <p className="mt-1 text-xs text-red-600">{errors.location}</p>}
      </div>

      {formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {formError}
        </p>
      )}

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Saving…' : initial ? 'Save changes' : 'Create event'}
        </button>
      </div>
    </form>
  );
}
