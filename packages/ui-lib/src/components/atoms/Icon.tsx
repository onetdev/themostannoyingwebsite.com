import {
  faBitcoin,
  faEthereum,
  faFacebook,
  faPaypal,
  faXTwitter,
} from '@fortawesome/free-brands-svg-icons';
import {
  faArrowUp,
  faArrowUpRightFromSquare,
  faBars,
  faBrain,
  faBug,
  faCheck,
  faCheckCircle,
  faChevronDown,
  faChevronLeft,
  faChevronRight,
  faChevronUp,
  faCircle,
  faCircleExclamation,
  faCircleHalfStroke,
  faCircleInfo,
  faClapperboard,
  faClosedCaptioning,
  faCoins,
  faCommentDots,
  faCompress,
  faDisplay,
  faEnvelope,
  faExpand,
  faEyeDropper,
  faFingerprint,
  faFire,
  faFlask,
  faGear,
  faHandHoldingDollar,
  faHeart,
  faInfoCircle,
  faKey,
  faLock,
  faMagnifyingGlass,
  faMapMarkerAlt,
  faMoon,
  faMugHot,
  faPaperPlane,
  faPause,
  faPlay,
  faPlayCircle,
  faRotateRight,
  faSpinner,
  faSun,
  faTags,
  faTimes,
  faTriangleExclamation,
  faTrophy,
  faUser,
  faUserPlus,
  faUtensils,
  faVolumeHigh,
  faVolumeXmark,
  faXmarkCircle,
} from '@fortawesome/free-solid-svg-icons';
import {
  FontAwesomeIcon,
  type FontAwesomeIconProps,
} from '@fortawesome/react-fontawesome';

const iconMap = {
  alertTriangle: faTriangleExclamation,
  arrowUp: faArrowUp,
  bitcoin: faBitcoin,
  brain: faBrain,
  bug: faBug,
  captions: faClosedCaptioning,
  check: faCheck,
  checkCircle: faCheckCircle,
  chevronDown: faChevronDown,
  chevronLeft: faChevronLeft,
  chevronRight: faChevronRight,
  chevronUp: faChevronUp,
  circle: faCircle,
  clapperboard: faClapperboard,
  close: faTimes,
  coins: faCoins,
  colorPicker: faEyeDropper,
  commentDots: faCommentDots,
  compress: faCompress,
  email: faEnvelope,
  ethereum: faEthereum,
  expand: faExpand,
  facebook: faFacebook,
  failed: faCircleExclamation,
  fingerprint: faFingerprint,
  fire: faFire,
  flask: faFlask,
  handHoldingDollar: faHandHoldingDollar,
  heart: faHeart,
  info: faCircleInfo,
  infoCircle: faInfoCircle,
  key: faKey,
  lock: faLock,
  login: faUser,
  mapMarker: faMapMarkerAlt,
  menu: faBars,
  moon: faMoon,
  mugHot: faMugHot,
  pause: faPause,
  paypal: faPaypal,
  play: faPlayCircle,
  playSolid: faPlay,
  rotate: faRotateRight,
  search: faMagnifyingGlass,
  send: faPaperPlane,
  settings: faGear,
  share: faArrowUpRightFromSquare,
  spinner: faSpinner,
  sun: faSun,
  system: faDisplay,
  tags: faTags,
  theme: faCircleHalfStroke,
  trophy: faTrophy,
  userPlus: faUserPlus,
  utensils: faUtensils,
  volumeHigh: faVolumeHigh,
  volumeMute: faVolumeXmark,
  xTwitter: faXTwitter,
  xmarkCircle: faXmarkCircle,
};
export type IconAliaseKey = keyof typeof iconMap;

/** Readonly list of every supported icon alias, in display order. */
export const ICON_ALIASES = Object.freeze(
  Object.keys(iconMap) as IconAliaseKey[],
);

export type IconProps = Omit<
  FontAwesomeIconProps,
  'icon' | 'className' | 'size'
> & {
  icon: IconAliaseKey;
  className?: string;
};

export function Icon({ icon, className, ...rest }: IconProps) {
  const resolvedIcon = iconMap[icon];

  return (
    <FontAwesomeIcon
      icon={resolvedIcon}
      className={`${className ?? ''}`}
      {...rest}
    />
  );
}
