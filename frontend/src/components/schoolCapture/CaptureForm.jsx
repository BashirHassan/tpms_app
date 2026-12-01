/**
 * The one form a supervisor fills in for a school: GPS location, ward, address
 * and the principal's details, sent together with a single button.
 *
 * Built for people who are not confident with phones: numbered steps, plain
 * words, no typed-in coordinates, every field required, and a clear list of what
 * is still missing. Every school is captured the same way: whatever is already on
 * record is never shown or mentioned here (the reviewer is told instead). Only
 * parts already sent, or this supervisor's own approved work, are not asked again.
 */

import { useEffect, useMemo, useState } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { useToast } from '../../context/ToastContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import { schoolCaptureApi } from '../../api/schoolCapture';
import { getWards } from '../../data/nigeria';
import { accuracyBand, formatCoords } from '../../utils/schoolLocation';
import { MapsButton } from './captureShared';
import { NIGERIAN_PHONE, errorMessage } from './captureConstants';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconCurrentLocation,
  IconLoader2,
  IconMapPin,
} from '@tabler/icons-react';

const OTHER_WARD = '__other__';

/** People type spaces and dashes in phone numbers; the number itself is what counts. */
const cleanPhone = (value) => value.replace(/[\s\-().]/g, '');

function Step({ number, title, children }) {
  return (
    <section className="space-y-3">
      <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">
          {number}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

/** A part that has been sent (waiting) or that this supervisor had approved. */
function DoneCard({ title, request }) {
  const waiting = request?.status !== 'approved';
  const Icon = waiting ? IconClock : IconCircleCheck;
  const text = waiting ? 'Already sent. Waiting for review.' : 'Approved.';
  return (
    <div className={`flex gap-3 rounded-lg border p-3 ${waiting ? 'border-blue-200 bg-blue-50' : 'border-green-200 bg-green-50'}`}>
      <Icon className={`h-5 w-5 shrink-0 ${waiting ? 'text-blue-700' : 'text-green-700'}`} />
      <div className="text-sm">
        <p className="font-semibold text-gray-900">{title}</p>
        <p className="text-gray-700">{text} Nothing to do here.</p>
      </div>
    </div>
  );
}

function RejectedCard({ title, request }) {
  return (
    <div className="flex gap-3 rounded-lg border border-red-300 bg-red-50 p-3" role="alert">
      <IconAlertTriangle className="h-5 w-5 shrink-0 text-red-700" />
      <div className="text-sm">
        <p className="font-semibold text-red-800">Rejected: {title}. Please send it again.</p>
        {request.rejection_reason && <p className="mt-0.5 break-words text-red-700">Reason: {request.rejection_reason}</p>}
      </div>
    </div>
  );
}

export default function CaptureForm({ school, maxAccuracy, onSubmitted, onClose }) {
  const { toast } = useToast();
  const needLocation = school.location_required;
  const needPrincipal = school.principal_required;

  // Keep reading until the signal meets the session limit (or is very good), with
  // enough readings to be sure; give a weak phone up to 45 seconds.
  const {
    status: gpsStatus,
    bestSample,
    samples,
    errorMessage: gpsError,
    start,
    stop,
    reset,
  } = useGeolocation({
    sampleWindowMs: 45000,
    maxSamples: 30,
    minSamples: 4,
    earlyStopAccuracyM: maxAccuracy ? Math.min(maxAccuracy, 15) : 15,
  });
  const reading = gpsStatus === 'sampling';
  const recorded = gpsStatus === 'ready' && bestSample ? bestSample : null;
  const accuracy = bestSample ? Math.round(bestSample.accuracy_meters * 10) / 10 : null;
  const band = useMemo(() => accuracyBand(accuracy, maxAccuracy), [accuracy, maxAccuracy]);
  const tooWeak = band?.level === 'poor';

  const [wardNames, setWardNames] = useState([]);
  const [wardChoice, setWardChoice] = useState('');
  const [wardTyped, setWardTyped] = useState('');
  // Never prefilled: addresses on record are often just a town name, and a required
  // field that arrives filled in gets submitted unread
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!school.state || !school.lga) return undefined;
    let cancelled = false;
    getWards(school.state, school.lga)
      .then((list) => {
        if (cancelled) return;
        const names = (list || []).map((w) => w.name);
        setWardNames(names);
        const match = names.find((n) => n.toLowerCase() === (school.ward || '').toLowerCase());
        if (match) setWardChoice(match);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [school.state, school.lga, school.ward]);

  // Without a ward list (rare), the ward is typed
  const typingWard = wardNames.length === 0 || wardChoice === OTHER_WARD;
  const ward = (typingWard ? wardTyped : wardChoice).trim();

  const errors = {};
  if (needLocation) {
    if (!recorded) errors.location = 'Tap "Record school location" first.';
    else if (tooWeak) errors.location = 'The GPS signal is not strong enough. Record it again.';
    if (!ward) errors.ward = 'Choose the ward.';
    if (address.trim().length < 3) errors.address = 'Type the address or a nearby landmark.';
  }
  if (needPrincipal) {
    if (name.trim().length < 3) errors.name = "Type the principal's full name.";
    if (!NIGERIAN_PHONE.test(cleanPhone(phone))) errors.phone = 'Type a correct phone number, like 08012345678.';
  }
  const shown = tried ? errors : {};

  const record = () => {
    reset();
    start();
  };

  const submit = async (e) => {
    e.preventDefault();
    setTried(true);
    const first = Object.keys(errors)[0];
    if (first) {
      document.getElementById(`capture-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSubmitting(true);
    try {
      const body = {};
      if (needLocation) {
        body.location = {
          proposed_latitude: recorded.latitude,
          proposed_longitude: recorded.longitude,
          accuracy_meters: accuracy,
          gps_samples: samples.slice(-30).map((s) => ({
            latitude: s.latitude,
            longitude: s.longitude,
            accuracy_meters: s.accuracy_meters,
            altitude_meters: s.altitude_meters,
            timestamp: s.timestamp,
          })),
          client_timestamp: new Date().toISOString(),
          proposed_ward: ward,
          proposed_address: address.trim(),
        };
      }
      if (needPrincipal) {
        body.principal = {
          proposed_principal_name: name.trim().toUpperCase(),
          proposed_principal_phone: cleanPhone(phone),
        };
      }
      await schoolCaptureApi.submitCapture(school.id, body);
      toast.success('Sent for approval. Thank you.');
      await onSubmitted();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err, 'It was not sent. Check your internet and tap Submit again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const locationRejected = needLocation && school.location_request?.status === 'rejected';
  const principalRejected = needPrincipal && school.principal_request?.status === 'rejected';
  let step = 0;
  const nextStep = () => (step += 1);

  return (
    <form onSubmit={submit} noValidate className="space-y-6 pb-4">
      {locationRejected && <RejectedCard title="school location" request={school.location_request} />}
      {principalRejected && <RejectedCard title="principal's details" request={school.principal_request} />}
      {!needLocation && <DoneCard title="School location" request={school.location_request} />}
      {!needPrincipal && <DoneCard title="Principal's details" request={school.principal_request} />}

      {!needLocation && !needPrincipal ? (
        <Button type="button" variant="outline" size="lg" className="h-12 w-full" onClick={onClose}>
          Close
        </Button>
      ) : (
        <p className="text-sm text-gray-600">Fill in everything below, then tap Submit. All fields are required.</p>
      )}

      {needLocation && (
        <>
          <Step number={nextStep()} title="Record the school location">
            <div id="capture-location" className="space-y-3">
              <p className="text-sm text-gray-600">
                Go to the school. Stand outside in an open place, then tap the button.
                {maxAccuracy ? ` Accuracy needed: ${maxAccuracy} m or better.` : ''}
              </p>

              {reading && (
                <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50 p-4 text-center" role="status">
                  <IconLoader2 className="mx-auto h-7 w-7 animate-spin text-blue-700" />
                  <p className="text-sm font-semibold text-blue-900">Reading GPS... stand still</p>
                  {accuracy != null && (
                    <p className="text-sm text-blue-800">
                      Best so far: {accuracy} m{maxAccuracy ? ` (need ${maxAccuracy} m or better)` : ''}
                    </p>
                  )}
                  {accuracy != null && !tooWeak && (
                    <Button type="button" variant="outline" className="h-11 w-full" onClick={stop}>
                      Use this reading
                    </Button>
                  )}
                </div>
              )}

              {recorded && (
                <div className={`rounded-lg border p-3 ${band?.className || ''}`}>
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    {tooWeak ? <IconAlertTriangle className="h-5 w-5" /> : <IconCircleCheck className="h-5 w-5" />}
                    {tooWeak ? 'Signal not strong enough' : 'Location recorded'}
                  </p>
                  <p className="mt-1 text-sm">
                    Accuracy: {accuracy} m{maxAccuracy ? ` (need ${maxAccuracy} m or better)` : ''}
                  </p>
                  {tooWeak ? (
                    <p className="mt-1 text-sm">
                      Move to an open place, away from buildings and trees. Wait a moment, then record again.
                    </p>
                  ) : (
                    <p className="mt-0.5 break-all text-xs">{formatCoords(recorded.latitude, recorded.longitude, 6)}</p>
                  )}
                </div>
              )}

              {(gpsStatus === 'error' || gpsStatus === 'unsupported') && (
                <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">
                  <p className="font-semibold">Your phone did not give a location.</p>
                  <p className="mt-1">{gpsError}</p>
                  <p className="mt-1">Turn on Location on your phone, allow this website to use it, then try again.</p>
                </div>
              )}

              {!reading && (
                <Button
                  type="button"
                  size="lg"
                  variant={recorded && !tooWeak ? 'outline' : 'primary'}
                  className="h-14 w-full gap-2 text-base"
                  onClick={record}
                >
                  <IconCurrentLocation className="h-5 w-5" />
                  {gpsStatus === 'idle' ? 'Record school location' : 'Record again'}
                </Button>
              )}
              {recorded && !tooWeak && (
                <MapsButton latitude={recorded.latitude} longitude={recorded.longitude} label="Check it on the map" className="w-full" />
              )}
              {shown.location && !reading && <p className="text-sm font-medium text-red-600">{shown.location}</p>}
            </div>
          </Step>

          <Step number={nextStep()} title="Ward and address">
            <div id="capture-ward" className="space-y-2">
              {wardNames.length > 0 && (
                <label className="block text-sm font-medium text-gray-700">
                  Ward *
                  <Select
                    className="mt-1 h-12 text-base"
                    value={wardChoice}
                    onChange={(e) => setWardChoice(e.target.value)}
                    error={!!shown.ward}
                  >
                    <option value="">Choose the ward</option>
                    {wardNames.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                    <option value={OTHER_WARD}>My ward is not in this list</option>
                  </Select>
                </label>
              )}
              {typingWard && (
                <Input
                  label="Type the ward name *"
                  value={wardTyped}
                  onChange={(e) => setWardTyped(e.target.value)}
                  maxLength={100}
                />
              )}
              {shown.ward && <p className="text-sm font-medium text-red-600">{shown.ward}</p>}
            </div>
            <div id="capture-address">
              <Input
                label="School address or nearby landmark *"
                placeholder="Example: Behind the central mosque"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                error={shown.address}
                maxLength={255}
              />
            </div>
          </Step>
        </>
      )}

      {needPrincipal && (
        <Step number={nextStep()} title="Principal or head teacher">
          <div id="capture-name">
            <Input
              label="Full name *"
              placeholder="Example: MRS ADA OBI"
              value={name}
              onChange={(e) => setName(e.target.value.toUpperCase())}
              error={shown.name}
              autoComplete="off"
              maxLength={200}
            />
          </div>
          <div id="capture-phone">
            <Input
              label="Phone number *"
              type="tel"
              inputMode="tel"
              placeholder="08012345678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              error={shown.phone}
              autoComplete="off"
            />
          </div>
        </Step>
      )}

      {(needLocation || needPrincipal) && (
        <div className="space-y-3">
          {tried && Object.keys(errors).length > 0 && (
            <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800" role="alert">
              <p className="flex items-center gap-2 font-semibold">
                <IconMapPin className="h-4 w-4" />
                Not sent yet. Please complete:
              </p>
              <ul className="mt-1 list-inside list-disc">
                {Object.entries(errors).map(([field, message]) => (
                  <li key={field}>{message}</li>
                ))}
              </ul>
            </div>
          )}
          <Button type="submit" size="lg" className="h-14 w-full text-base" loading={submitting} disabled={submitting || reading}>
            Submit for approval
          </Button>
        </div>
      )}
    </form>
  );
}
