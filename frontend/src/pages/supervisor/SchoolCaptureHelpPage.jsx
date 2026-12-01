/**
 * How to record location
 *
 * The full how-to for supervisors capturing schools: step by step with pictures,
 * phone settings, every message the form can show, common questions, and who to
 * call. The words live in captureHelpContent.js.
 *
 * The page must stay readable on a weak connection, so only the help contact and
 * the accuracy limit are fetched, and neither blocks the page.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { schoolCaptureApi } from '../../api/schoolCapture';
import { Card, CardContent } from '../../components/ui/Card';
import { buttonVariants } from '../../components/ui/Button';
import {
  BEFORE_YOU_GO,
  PHONE_SETTINGS,
  PROBLEMS,
  QUESTIONS,
  STEPS,
} from '../../components/schoolCapture/captureHelpContent';
import { cn } from '../../utils/helpers';
import { IconArrowLeft, IconChevronDown, IconPhone } from '@tabler/icons-react';

const SECTIONS = [
  { id: 'help-steps', label: 'Step by step' },
  { id: 'help-location', label: 'Turn on location' },
  { id: 'help-problems', label: 'Problems' },
  { id: 'help-questions', label: 'Questions' },
  { id: 'help-contact', label: 'Get help' },
];

const jumpTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

function BackLink({ className }) {
  return (
    <Link
      to="/admin/school-capture"
      className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-12 gap-2', className)}
    >
      <IconArrowLeft className="h-5 w-5" />
      Back to School Capture
    </Link>
  );
}

function Section({ id, title, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-3">
      <h2 id={`${id}-title`} className="text-lg font-bold text-gray-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Pictures({ images }) {
  if (!images?.length) return null;
  return (
    <div className="flex flex-wrap justify-center gap-3">
      {images.map((picture) => (
        <img
          key={picture.src}
          src={picture.src}
          alt={picture.alt}
          width={picture.width}
          height={picture.height}
          loading="lazy"
          decoding="async"
          className="h-auto w-full max-w-[280px] rounded-xl border border-gray-300 shadow-sm"
        />
      ))}
    </div>
  );
}

function Body({ text, steps, images }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-gray-700">
      {text?.map((line) => <p key={line}>{line}</p>)}
      {steps && (
        <ul className="list-outside list-disc space-y-1.5 pl-5">
          {steps.map((line) => <li key={line}>{line}</li>)}
        </ul>
      )}
      <Pictures images={images} />
    </div>
  );
}

/** A tap-to-open list. Native <details>, so it works with keyboards and screen readers. */
function Answers({ items }) {
  return (
    <Card className="divide-y divide-gray-100 overflow-hidden">
      {items.map((item) => (
        <details key={item.title} className="group">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[15px] font-semibold text-gray-900 hover:bg-gray-50 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 break-words">{item.title}</span>
            <IconChevronDown className="h-5 w-5 shrink-0 text-gray-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-4 pb-4">
            <Body {...item} />
          </div>
        </details>
      ))}
    </Card>
  );
}

/** Who to call. Falls back to the TP unit when the institution has not set a contact. */
function HelpContact({ contact }) {
  return (
    <Card className="border-green-300 bg-green-50">
      <CardContent className="space-y-3 p-4">
        <p className="text-sm font-semibold text-gray-900">Need help? Call</p>
        {contact ? (
          <>
            <p className="text-[15px] text-gray-800">
              <span className="font-bold">{contact.name}</span>
              <br />
              <span className="text-lg font-semibold tracking-wide">{contact.phone}</span>
            </p>
            <a
              href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
              className={cn(buttonVariants({ variant: 'primary', size: 'lg' }), 'h-12 w-full gap-2')}
            >
              <IconPhone className="h-5 w-5" />
              Call {contact.name}
            </a>
          </>
        ) : (
          <p className="text-[15px] text-gray-800">Contact your Teaching Practice unit.</p>
        )}
      </CardContent>
    </Card>
  );
}

function SchoolCaptureHelpPage() {
  const [contact, setContact] = useState(null);
  const [maxAccuracy, setMaxAccuracy] = useState(null);

  useEffect(() => {
    let cancelled = false;
    window.scrollTo(0, 0);
    (async () => {
      try {
        const res = await schoolCaptureApi.getMySchools();
        if (cancelled) return;
        setContact(res.data?.help_contact || null);
        setMaxAccuracy(res.data?.session?.max_gps_accuracy_meters ?? null);
      } catch {
        // The how-to is still useful without these two details
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-10">
      <div className="space-y-3">
        <BackLink className="w-full sm:w-auto" />
        <div>
          <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">How to record location</h1>
          <p className="mt-1 text-sm text-gray-600">
            How to record a school&apos;s location and principal. The pictures show sample schools; your screen shows
            your own.
          </p>
        </div>
      </div>

      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="space-y-2 p-4">
          <h2 className="text-base font-bold text-gray-900">Before you go</h2>
          <ul className="list-outside list-disc space-y-1.5 pl-5 text-[15px] text-gray-800">
            {BEFORE_YOU_GO.map((line) => <li key={line}>{line}</li>)}
            {maxAccuracy ? <li>This session needs an accuracy of {maxAccuracy} m or better.</li> : null}
          </ul>
        </CardContent>
      </Card>

      <nav aria-label="On this page" className="flex flex-wrap gap-2">
        {SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => jumpTo(section.id)}
            className="min-h-[44px] rounded-full border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {section.label}
          </button>
        ))}
      </nav>

      <Section id="help-steps" title="Step by step">
        <ol className="space-y-3">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <Card>
                <CardContent className="space-y-3 p-4">
                  <h3 className="flex items-start gap-2 text-base font-semibold text-gray-900">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-600 text-sm font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="min-w-0 pt-0.5">{step.title}</span>
                  </h3>
                  <Body text={step.text} images={step.images} />
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="help-location" title="Turn on location">
        <p className="text-sm text-gray-600">Menu names differ a little from phone to phone. Tap your phone type.</p>
        <Answers items={PHONE_SETTINGS} />
      </Section>

      <Section id="help-problems" title="Problems">
        <p className="text-sm text-gray-600">Tap the message you see on your screen.</p>
        <Answers items={PROBLEMS} />
      </Section>

      <Section id="help-questions" title="Questions">
        <Answers items={QUESTIONS} />
      </Section>

      <div className="rounded-lg border-2 border-red-300 bg-red-50 p-4 text-[15px] text-red-900">
        <strong>Important:</strong> record a location only while you are standing at that school. Every submission is
        checked, and wrong or false locations will not be approved.
      </div>

      <Section id="help-contact" title="Get help">
        <HelpContact contact={contact} />
        <BackLink className="w-full" />
      </Section>
    </div>
  );
}

export default SchoolCaptureHelpPage;
