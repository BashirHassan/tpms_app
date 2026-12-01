/**
 * Words and pictures for the "How to record location" page.
 *
 * Written for supervisors who are not confident with phones: short sentences, and
 * the same words they see on screen. When the capture form's labels or messages
 * change (CaptureForm.jsx, useGeolocation.js, schoolCaptureController.js), change
 * them here too and retake the pictures in public/guides/school-capture/.
 *
 * Do not describe how submissions are checked: that would help someone fake one.
 */

const image = (name, alt, height = 1200) => ({
  src: `/guides/school-capture/${name}.webp`,
  width: 600,
  height,
  alt,
});

export const BEFORE_YOU_GO = [
  'You must be at the school. The location cannot be recorded from anywhere else.',
  'Charge your phone, and turn off battery saver.',
  'Turn on mobile data and Location (GPS).',
  'Have your own email and password for this website.',
  "At the school, ask for the principal's (or head teacher's) full name and phone number.",
];

export const STEPS = [
  {
    title: 'Log in',
    text: [
      'Open this website on your phone. Type your email and password, then tap Sign In.',
      'Forgot your password? Tap "Forgot password?" and check your email, including the spam folder.',
    ],
    images: [image('login', 'The staff sign-in screen with email, password and the Sign In button', 620)],
  },
  {
    title: 'Open School Capture',
    text: ['Tap the menu button (three lines) at the top left. Then tap School Capture.'],
    images: [image('menu', 'The open menu with School Capture marked')],
  },
  {
    title: 'Find your school',
    text: [
      'Your schools are listed under their local government area (LGA). You can also type a school name, code or LGA in the search box.',
      'Tap Record beside the school you are standing in.',
    ],
    images: [image('list', 'The list of allocated schools, each with a Record button')],
  },
  {
    title: 'Stand outside and tap "Record school location"',
    text: [
      'Stand on the school grounds, outside, in an open place away from tall buildings and big trees.',
      'Tap the green button. If your phone asks to use your location, tap Allow.',
    ],
    images: [image('form-start', 'The school form with the Record school location button')],
  },
  {
    title: 'Stand still while the phone reads',
    text: [
      'This can take up to 45 seconds. Keep the screen on.',
      'The number shows how many metres the phone may be wrong by. A smaller number is better.',
      'If a "Use this reading" button appears, you may tap it.',
    ],
    images: [image('reading', 'The Reading GPS message showing the best accuracy so far')],
  },
  {
    title: 'Check that it says "Location recorded"',
    text: [
      'The box turns green. You can tap "Check it on the map" to see the point.',
      'If the box is red, see "Problems" below.',
    ],
    images: [image('recorded', 'The green Location recorded box with the accuracy')],
  },
  {
    title: 'Fill in the ward, address and principal',
    text: [
      'Choose the ward. Type the school address or a nearby landmark.',
      "Type the principal's (or head teacher's) full name and phone number. Every box is required.",
    ],
    images: [image('submit', 'The ward, address, principal name and phone number filled in')],
  },
  {
    title: 'Tap "Submit for approval"',
    text: ['Wait for the message "Sent for approval. Thank you." Do not close the form before you see it.'],
    images: [image('sent', 'The Sent for approval message above the school list')],
  },
  {
    title: 'You are done',
    text: [
      'The school now shows "Pending review". If you tap View, it says "Already sent. Waiting for review."',
      'There is nothing more to do for that school unless it is rejected.',
    ],
    images: [image('already-sent', 'A school with both parts already sent and waiting for review', 603)],
  },
];

export const PHONE_SETTINGS = [
  {
    title: 'Android phone (Chrome)',
    steps: [
      'Swipe down from the top of the screen. Tap Location so that it is on.',
      'Open Settings, then Apps, Chrome, Permissions, Location. Allow it while using the app, and turn on "Use precise location".',
      'Open this website in Chrome. Tap the icon at the left of the web address, then Permissions, Location, Allow. If you see "Reset permission", tap it.',
      'Refresh the page, open the school again and tap "Record school location". Tap Allow if asked.',
    ],
  },
  {
    title: 'iPhone (Safari)',
    steps: [
      'Open Settings, then Privacy & Security, Location Services. Turn it on.',
      'In the same list tap Safari Websites (or Chrome, if you use Chrome). Choose "While Using the App" and turn on Precise Location.',
      'In Safari, open this website. Tap the page menu button in the address bar, then Website Settings, Location, Allow.',
      'Refresh the page, open the school again and tap "Record school location". Tap Allow if asked.',
    ],
  },
];

export const PROBLEMS = [
  {
    title: 'Signal not strong enough',
    text: [
      'The phone is not yet accurate enough. The same applies if you see "Your GPS reading is only accurate to..."',
    ],
    steps: [
      'Move to an open place, away from buildings, walls and big trees.',
      'Hold the phone still, wait a minute, then tap "Record again".',
      'Still weak? Check that precise location is on, turn Location off and on again, and turn off battery saver.',
      'Restart the phone and try once more. If it still fails, call for help.',
    ],
    images: [image('weak', 'The red Signal not strong enough box with the Record again button')],
  },
  {
    title: 'Your phone did not give a location',
    text: ['Read the line under that message:'],
    steps: [
      '"Location permission denied": allow this website to use your location. See "Turn on location" above.',
      '"Location unavailable": turn on Location on your phone.',
      '"Location request timed out" or "Could not get a location fix": go outside, wait a little, and tap "Record again".',
      '"Geolocation is not supported by your browser": open the website in Chrome or Safari.',
    ],
    images: [image('no-location', 'The Your phone did not give a location message')],
  },
  {
    title: 'The phone never asks me to allow location',
    steps: [
      'If you opened the link inside WhatsApp or Facebook, open the website in Chrome or Safari instead.',
      'Follow "Turn on location" above, then refresh the page.',
    ],
  },
  {
    title: 'Not sent yet. Please complete',
    text: [
      'Something is missing. The red box lists it. Fill in each item, then tap "Submit for approval" again.',
      'The Submit button cannot be tapped while the phone is still reading GPS. Wait for it to finish.',
    ],
    images: [image('not-sent', 'The red box listing what is missing from the form')],
  },
  {
    title: 'It was not sent. Check your internet',
    steps: [
      'Do not close the form and do not refresh the page. If you do, you must record the school again.',
      'Move to where there is network.',
      'Tap "Submit for approval" again.',
    ],
  },
  {
    title: 'Rejected',
    text: [
      'Open the school and read the reason. Do what it asks, then send that part again.',
      'To send a location again you must be at the school. A part marked "Already sent" or "Approved" needs nothing.',
    ],
    images: [image('rejected', 'A rejected school location showing the reason')],
  },
  {
    title: 'This page has been updated',
    text: ['Close the page, open School Capture again, and fill in the form.'],
  },
  {
    title: 'Already submitted, or submitted by someone else',
    text: [
      'If you see "Everything for this school has already been submitted" or "This school was just submitted by someone else", close the school and tap the refresh button at the top of School Capture.',
    ],
  },
  {
    title: 'This school is not assigned to you, or the assignment was cancelled',
    text: [
      'Check that you are logged in with your own account, then refresh School Capture. If the school should still be yours, call for help.',
    ],
  },
  {
    title: 'No schools assigned yet',
    text: ['No school has been given to you for this session. If you expect one, call for help.'],
  },
  {
    title: 'Could not load your schools, or capture is not enabled',
    text: ['Check your internet and tap "Try again". If the message stays, call for help.'],
  },
];

export const QUESTIONS = [
  {
    title: 'Must I be at the school?',
    text: ['Yes. Record the location only while you are standing at that school.'],
  },
  {
    title: 'Can I type the location, or copy it from Google Maps?',
    text: ["No. Only your phone's GPS can record it."],
  },
  {
    title: 'What does accuracy mean? What number do I need?',
    text: [
      'It is how many metres the phone may be wrong by, so a smaller number is better. The school form shows the number you need.',
    ],
  },
  {
    title: 'Do I need internet?',
    text: [
      'Yes, to open School Capture and to send. If network is poor at the school, open the school form while you still have network and keep it open. Record at the school, then submit as soon as you get network.',
    ],
  },
  {
    title: 'The principal is not at school. What do I do?',
    text: [
      "Ask the vice principal or another senior member of staff for the principal's name and phone number.",
      'Never guess or make up details. If you cannot get them, do not submit. Go back later, or call for help.',
    ],
  },
  {
    title: 'It is a primary school with a head teacher',
    text: ["Type the head teacher's name and phone number."],
  },
  {
    title: 'How should I type the phone number?',
    text: ['Like 08012345678 or +2348012345678. Spaces are accepted.'],
  },
  {
    title: 'My ward is not in the list',
    text: [
      'Choose "My ward is not in this list" and type the ward name. If there is no list, type the ward name in the box.',
    ],
  },
  {
    title: 'Can I send the location now and the principal later?',
    text: ['No. Everything the form asks for is sent together.'],
  },
  {
    title: 'It says "Already sent" but I did not send it',
    text: [
      'That part has already been sent for this school and is waiting for review. You have nothing to do for that part. Fill in whatever the form still asks for.',
    ],
  },
  {
    title: 'Someone says this school was recorded before',
    text: ['If the school is on your list with a Record button, record it.'],
  },
  {
    title: 'I made a mistake after sending',
    text: [
      'You cannot change it while it is waiting for review. Call for help. If it is rejected, you can send it again.',
    ],
  },
  {
    title: 'What do the words on my list mean?',
    steps: [
      'Not started: nothing has been sent yet.',
      'Pending review: sent, and waiting for approval.',
      'Approved: accepted.',
      'Rejected: open the school, read the reason and send it again.',
      'Completed: both the location and the principal are approved.',
    ],
    images: [image('list-top', 'The To do, Waiting, Rejected and Completed counts above the school list')],
  },
  {
    title: 'How do I know when it is approved?',
    text: ['Open School Capture and tap the refresh button. The school will show "Approved".'],
  },
  {
    title: 'A school on my list is wrong, closed, or I cannot reach it',
    text: ['Call for help. Do not record it from another place.'],
  },
  {
    title: 'Two of my schools share one compound',
    text: [
      "Record each school while standing at that school's own building or office. Make sure you open the right school on your list.",
    ],
  },
  {
    title: "Can I use a computer, or someone else's account?",
    text: [
      'Use a phone at the school: a computer usually does not know its location well. Log in with your own account and do not share your password.',
    ],
  },
  {
    title: 'I do not see School Capture in the menu',
    text: ['Check that you are logged in with your own staff account. If it is still missing, call for help.'],
  },
];
