/**
 * One allocated school in the supervisor's capture list.
 */

import { cn } from '../../utils/helpers';
import { StatusBadge } from './captureShared';
import { IconChevronRight } from '@tabler/icons-react';

export default function SchoolCaptureRow({ school, onOpen }) {
  const actionable = school.location_required || school.principal_required;
  const place = [school.ward, school.lga].filter(Boolean).join(', ');

  return (
    <li className="px-4 py-3">
      <button
        type="button"
        onClick={() => onOpen(school.id)}
        className="flex w-full items-start gap-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-semibold text-gray-900">{school.school_name}</p>
          <p className="mt-0.5 break-words text-xs text-gray-500">
            {school.school_code}
            {place && ` · ${place}`}
          </p>
          {school.linked === false && (
            <p className="mt-1 text-xs text-gray-500">Not on your institution&apos;s school list</p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StatusBadge prefix="Location" status={school.location_status} />
            <StatusBadge prefix="Principal" status={school.principal_status} />
          </div>
        </div>
        <span
          className={cn(
            'inline-flex h-10 shrink-0 items-center gap-1 self-center rounded-lg px-3 text-sm font-medium',
            actionable ? 'bg-primary-600 text-white' : 'border border-gray-300 text-gray-700'
          )}
        >
          {actionable ? 'Record' : 'View'}
          <IconChevronRight className="h-4 w-4" />
        </span>
      </button>
    </li>
  );
}
