/**
 * Full-screen-on-phones panel holding the single capture form for one allocated school.
 */

import { Dialog } from '../ui/Dialog';
import CaptureForm from './CaptureForm';

export default function SchoolCapturePanel({ school, session, onClose, onSubmitted }) {
  if (!school) return null;
  const place = [school.ward, school.lga, school.state].filter(Boolean).join(', ');

  return (
    <Dialog
      isOpen
      onClose={onClose}
      title={school.school_name}
      description={[school.school_code, place].filter(Boolean).join(' · ')}
      width="xl"
      maxHeight="100dvh"
      closeOnOutsideClick={false}
      overlayClassName="p-0 sm:p-4"
      className="h-full rounded-none sm:h-auto sm:rounded-xl"
    >
      <CaptureForm
        key={school.id}
        school={school}
        maxAccuracy={session?.max_gps_accuracy_meters ?? null}
        onSubmitted={onSubmitted}
        onClose={onClose}
      />
    </Dialog>
  );
}
