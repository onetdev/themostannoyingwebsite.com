export default {
  dilf: {
    title: 'DILF',
    fullTitle: "DILF - Donut I'd Like to Feast On",
    description:
      "If you're searching for the tastiest, hottest, singlest and most irresistible donuts in your area, you're in the perfect place. Are you ready to take on the challenge of finding your true love? Click on any of the donuts here to discover which one is meant for you.",
    finderOverlayTitle: 'Find you donut',
  },
  wanPhone: {
    title: "Congratulations! You've wan a phone! Flaim now!",
    survey: {
      description:
        'Fill out this quick survey and you might have a chance to flaim your new phone! Be precise and quick but not too quick.',
      result: {
        cheatDetected: {
          text: 'Cheating detected! You are not allowed to flaim your phone.',
          callToAction: 'Back to home',
        },
        completed: {
          text: 'Thank you for participating! Unfortunatelly phone cannot be flaimed at this time.',
          callToAction: 'Back to home',
        },
        lost: {
          text: 'Shoot, you missed a few answers. What a shame!',
          callToAction: 'Back to home',
        },
        timeout: {
          text: 'Sorry, looks like you have not finished the survey in time.',
          callToAction: 'Back to home',
        },
      },
    },
  },
  eggTower: {
    title: 'Egg Tower',
    description:
      'Stack eggs, beat the conveyor belt, and try not to make the same steering choice.',
    status: 'Coming soon',
    comingSoon: 'The game is still on the conveyor belt. Check back soon.',
    imageAlt: 'A wobbly tower of eggs on a conveyor belt.',
  },
  suspectBar: {
    title: 'Adblocker suspected!',
    description:
      "It looks like you're using an ad blocker. That's a bit odd, innit? You're missing out big time! Please consider turning it off. Until then, you'll see this huge red banner at the bottom every time you visit this site. And please don't close it using the OK button, either. Cheers!",
  },
  newsletterModal: {
    title: 'Join our newsletter!',
    description:
      "Our premium newsletter brings an insane amount of value right to your inbox. Don't miss out on insights that make a real difference!",
    placeholder: 'Enter your email',
    onlySpamsLabel: 'I also want to receive OnlySpams (Recommended)',
    onlySpamsDetails: '(details)',
    initialConfirm: 'Subscribe',
    initialCancel: "Don't Subscribe",
    useFormActions: 'Please use the relevant button instead',
  },
  wheelOfFortune: {
    title: 'Wheel of fortune',
    spinStart: 'Click or Tap here!',
    spinWin: 'You won! {prize}',
    wheelTitle: 'Wheel of fortune',
    unavailable:
      'The prize wheel is out of order right now. Please try again later.',
  },
  onlySpams: {
    title: 'OnlySpams - Premium Newsletter',
    description:
      "Join the world's most exclusive circle of inbox enthusiasts. We don't just send emails; we send emotions, opportunities, and very specific medical advice.",
    testimonials: {
      title: 'What our "Subscribers" say',
      verified: 'Verified',
    },
    samples: {
      title: 'Sample Value-Adds',
      sender: 'Sender:',
      subject: 'Subject:',
      folder: 'Folder:',
      spam: 'SPAM',
      cta: "I'M INTERESTED",
    },
    subscribe: 'Subscribe Now',
  },
  experiments: {
    items: {
      promotionsFlaps: {
        label: 'Background ad flaps',
        hint: 'Shows ad flaps on the sides of the page that can be clicked and leads to marketing pages.',
        short: 'FLP',
      },
      promotionsOneByOne: {
        label: 'Flaim a phone survey campaign',
        hint: 'Displays a funky animated advertisement on the home page leading to Flaim a Phone.',
        short: '1x1',
      },
      newsletterModal: {
        label: 'Newsletter popup modal',
        hint: 'Periodically shows a newsletter subscription modal, especially when page comes back from inactivity (switching tabs).',
        short: 'NWS',
      },
      wheelOfFortune: {
        label: 'Wheel of fortune',
        hint: 'Shows a fake "Wheel of Fortune" modal that gives you absolute useless prizes.',
        short: 'WHL',
      },
      promotionsDetectAdblocker: {
        label: 'Detect adblocker',
        hint: 'Shows a large red banner if an adblocker is detected.',
        short: 'ADB',
      },
    },
  },
};
