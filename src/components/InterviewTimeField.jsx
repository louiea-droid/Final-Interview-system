import { Plus, X } from 'lucide-react';

import TimeField from './TimeField';
import { isTime } from '../lib/interviewTime';

/* A candidate's optional interview time: "Add a time" until there is one ("HH:MM", or ''). */
export default function InterviewTimeField({ value, onChange, name }) {
  if (!isTime(value)) {
    return (
      <button
        type="button"
        className="interview-time-add"
        onClick={() => onChange('09:00')}
        aria-label={`Add an interview time for ${name}`}
      >
        <Plus size={12} aria-hidden="true" />
        Add a time
      </button>
    );
  }
  return (
    <span className="interview-time">
      <TimeField value={value} onChange={onChange} label={`Interview time for ${name}`} />
      <button type="button" className="interview-time-clear" onClick={() => onChange('')} aria-label={`Remove ${name}'s interview time`}>
        <X size={13} aria-hidden="true" />
      </button>
    </span>
  );
}
