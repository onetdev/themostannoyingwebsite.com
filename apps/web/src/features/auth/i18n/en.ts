export default {
  common: {
    lookingForSignup: 'Sign up!',
    forgotPassword: 'Forgot password?',
    login: 'Login',
  },
  form: {
    login: {
      genericError: 'Login failed',
      callToAction: 'Login',
      otpInvalid: 'Enter all six digits.',
      startOver: 'Start over',
    },
    signup: {
      genericError: 'Signup failed',
      callToAction: 'Create my account',
    },
    passwordReminder: {
      genericError: 'Password reminder failed',
      callToAction: 'Send password reminder',
    },
  },
  login: {
    passwordlessTitle: 'Passwordless sign-in',
    passwordlessDescription:
      'Let your device vouch for you, or pick an account you already regret having.',
    credentials: {
      title: 'Sign in with your email',
      description:
        'Enter your email and the password field appears. One thing at a time.',
    },
    twoFactor: {
      title: 'Two-factor authentication',
      description: 'Enter the 6-digit code from your authenticator app.',
      label: 'Authentication code',
      placeholder: '000000',
    },
    captcha: {
      title: 'Final check',
      description:
        'Complete the captcha to finish signing in. It is impossible, of course.',
    },
    passkey: {
      cta: 'Sign in with a passkey',
      description: 'No password. Still two more factors.',
      dialogEyebrow: 'Passkey',
      dialogTitle: 'Use a passkey for The Most Annoying Website?',
      dialogDescription:
        'Your device will verify you with the passkey you do not remember creating.',
      deviceLabel: 'This device',
      usePasskey: 'Use a passkey',
      verifying: 'Verifying your device...',
      error:
        'Passkey verification failed. Your device is definitely the problem.',
      tryAgain: 'Try again',
    },
    oauth: {
      separator: 'Or continue with',
      more: 'More options',
      fewer: 'Fewer options',
      connecting: 'Connecting to {provider}...',
      error: '{provider} sign-in failed. Please try again later.',
    },
    providers: {
      geeglo: 'Geeglo',
      fakebrook: 'Fakebrook',
      aqqle: 'Aqqle',
      microsooft: 'Microsooft',
      githubb: 'GitHubb',
      discorrd: 'Discorrd',
      ticktock: 'TickTock',
      spootify: 'Spootify',
    },
  },
  signup: {
    title: 'Create your account',
    description: 'Every field is required, even the optional ones.',
  },
  passwordReminder: {
    title: 'Forgot your password?',
    description:
      'Enter your email and we will pretend to send you a reset link.',
  },
  profile: {
    notSupposedToBeHere: 'Hmm, you are not supposed to be here 😡',
  },
  admin: {
    terminal: {
      systemBoot: 'System booting...',
      systemReady: 'MAW admin secure connection established.',
      loginPrompt: 'login:',
      passwordPrompt: 'password:',
      invalidCredentials: 'Access denied. Invalid credentials.',
      accessGranted: 'Access granted. Welcome back {username}.',
      matrixQuote: 'Someone is watching you!!! Follow the white rabbit.',
      redirectingGeneric: 'Redirecting...',
      redirectingSafety: "I'm getting back you to safety...",
    },
  },
};
