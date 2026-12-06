/**
 * Bootstrap Icons (https://icons.getbootstrap.com) wrapped as React components.
 * Size them with Tailwind h-* classes (h-4 = 16px, h-5 = 20px …) or text-* classes.
 */
const sizeFromClass = (cls = '') => {
  const m = /(?:^|\s)h-(\d+(?:\.\d+)?)(?:\s|$)/.exec(cls);
  return m ? `${Number(m[1]) * 0.25}rem` : undefined;
};

export function Icon({ name, className = '', style, ...rest }) {
  const size = sizeFromClass(className);
  return (
    <i
      aria-hidden="true"
      className={`bi bi-${name} inline-flex shrink-0 items-center justify-center leading-none ${className}`}
      style={{ fontSize: size, width: size, height: size, ...style }}
      {...rest}
    />
  );
}

const make = (name) => {
  const C = (props) => <Icon name={name} {...props} />;
  C.displayName = name;
  return C;
};

export const AlertOctagon = make('exclamation-octagon');
export const AlertTriangle = make('exclamation-triangle');
export const ArrowLeft = make('arrow-left');
export const ArrowRight = make('arrow-right');
export const Award = make('award');
export const BadgeCheck = make('patch-check');
export const Ban = make('slash-circle');
export const Bell = make('bell');
export const BellRing = make('bell');
export const Building2 = make('building');
export const CalendarDays = make('calendar3');
export const Check = make('check-lg');
export const CheckCircle2 = make('check-circle');
export const ChevronDown = make('chevron-down');
export const ChevronRight = make('chevron-right');
export const ClipboardList = make('clipboard-check');
export const Clock = make('clock');
export const Copy = make('copy');
export const CreditCard = make('credit-card');
export const Download = make('download');
export const ExternalLink = make('box-arrow-up-right');
export const Eye = make('eye');
export const EyeOff = make('eye-slash');
export const FileBarChart = make('bar-chart-line');
export const FileText = make('file-earmark-text');
export const Fingerprint = make('fingerprint');
export const Flag = make('flag');
export const Globe = make('globe2');
export const GraduationCap = make('mortarboard');
export const Inbox = make('inbox');
export const KeyRound = make('key');
export const LayoutDashboard = make('grid-1x2');
export const Lightbulb = make('lightbulb');
export const Link2 = make('link-45deg');
export const Loader2 = make('arrow-repeat');
export const Lock = make('lock');
export const LogOut = make('box-arrow-right');
export const LogIn = make('box-arrow-in-right');
export const Mail = make('envelope');
export const MapPin = make('geo-alt');
export const Megaphone = make('megaphone');
export const Menu = make('list');
export const MessageCircle = make('chat');
export const MessageSquareText = make('chat-square-text');
export const MessagesSquare = make('chat-square-dots');
export const Monitor = make('display');
export const Moon = make('moon-stars');
export const MoreHorizontal = make('three-dots');
export const Phone = make('telephone');
export const Pin = make('pin-angle');
export const Plus = make('plus-lg');
export const Printer = make('printer');
export const RefreshCw = make('arrow-clockwise');
export const ScrollText = make('journal-text');
export const Search = make('search');
export const SearchX = make('search');
export const Send = make('send');
export const Settings = make('gear');
export const SettingsIcon = Settings;
export const ShieldCheck = make('shield-check');
export const SlidersHorizontal = make('sliders');
export const Smartphone = make('phone');
export const Sparkles = make('stars');
export const Sun = make('sun');
export const Trash2 = make('trash3');
export const TrendingUp = make('graph-up-arrow');
export const UploadCloud = make('cloud-arrow-up');
export const User = make('person');
export const UserIcon = User;
export const UserPlus = make('person-plus');
export const UserCog = make('person-gear');
export const Users = make('people');
export const Wallet = make('wallet2');
export const X = make('x-lg');
export const XCircle = make('x-circle');
export const Shuffle = make('shuffle');
export const Info = make('info-circle');
export const Home = make('house');
export const Layers = make('layers');
export const Question = make('question-circle');
export const Keyboard = make('command');
export const Envelope = make('envelope-paper');
export const Clipboard = make('clipboard');
export const Receipt = make('receipt');
export const CashStack = make('cash-stack');
export const Diagram = make('diagram-3');
export const Bank = make('bank');
export const PersonBadge = make('person-badge');
export const Grid = make('grid-3x3-gap');
