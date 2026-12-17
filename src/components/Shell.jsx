import { useState } from 'react';
import { ArrowLeft, ShoppingBag, Users } from 'lucide-react';
import { useStore } from '../state/store.jsx';
import { Avatar } from './common.jsx';

const GROUP_STEPS = [
  { view: 'waiting', label: 'Room' },
  { view: 'menu', label: 'Menu' },
  { view: 'cart', label: 'Group cart' },
  { view: 'bills', label: 'Bills' },
  { view: 'payment', label: 'Payments' },
  { view: 'confirmation', label: 'Order' },
  { view: 'tracking', label: 'Tracking' },
  { view: 'feedback', label: 'Feedback' },
];
const SOLO_STEPS = [
  { view: 'restaurants', label: 'Restaurants' },
  { view: 'menu', label: 'Menu' },
  { view: 'cart', label: 'Cart' },
  { view: 'checkout', label: 'Checkout' },
  { view: 'confirmation', label: 'Order' },
  { view: 'tracking', label: 'Tracking' },
  { view: 'feedback', label: 'Feedback' },
];
export const stepsFor = (mode) => (mode === 'group' ? GROUP_STEPS : mode === 'solo' ? SOLO_STEPS : []);
export const SESSION_VIEWS = ['restaurants', 'waiting', 'menu', 'cart', 'bills', 'payment', 'checkout', 'confirmation', 'tracking', 'feedback'];

const TITLES = {
  restaurants: 'Restaurants', create: 'New group order', join: 'Join a room', waiting: 'Room', menu: 'Menu', cart: 'Cart',
  bills: 'Individual bills', payment: 'Payments', checkout: 'Checkout', confirmation: 'Order placed', tracking: 'Track order', feedback: 'Taste feedback',
};

/** Which session views can be opened right now. */
export function reachable(view, state) {
  const s = state.session;
  if (!s) return false;
  const group = s.mode === 'group';
  switch (view) {
    case 'restaurants': return !group && !s.locked;
    case 'waiting': return group;
    case 'menu': case 'cart': return !!s.restaurantId;
    case 'bills': return group;
    case 'payment': return group && s.locked;
    case 'checkout': return !group && s.locked;
    case 'confirmation': case 'tracking': return !!state.order;
    case 'feedback': return !!state.order?.delivered;
    default: return false;
  }
}

/** Where the in-app back button goes from each screen. */
export function backTarget(view, state) {
  const s = state.session;
  const group = s?.mode === 'group';
  switch (view) {
    case 'restaurants': case 'create': case 'waiting': case 'confirmation': return 'home';
    case 'join': return group && !state.order ? 'waiting' : 'home';
    case 'menu': return group ? 'waiting' : s?.locked ? 'checkout' : 'restaurants';
    case 'cart': return 'menu';
    case 'bills': return 'cart';
    case 'payment': return 'bills';
    case 'checkout': return 'cart';
    case 'tracking': return 'confirmation';
    case 'feedback': return 'tracking';
    default: return 'home';
  }
}

export function Header() {
  const { state, dispatch, isGroup, active, isCreator } = useStore();
  const idx = state.participants.findIndex((p) => p.id === state.activeId);
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <button className="brand" onClick={() => dispatch({ type: 'NAVIGATE', view: 'home' })} aria-label="Go to home">
          <span className="brand__mark" aria-hidden="true"><ShoppingBag size={18} strokeWidth={2.4} /></span>
          <span className="brand__text">Swiggy <span>concept</span></span>
        </button>
        {state.session && (
          <span className={`modechip modechip--${state.session.mode}`}>
            {isGroup ? <><Users size={13} aria-hidden="true" /> SplitCart · {state.session.code}</> : 'Solo order'}
          </span>
        )}
        {isGroup && (
          <span className={`livechip ${state.online ? 'is-live' : ''}`} title={state.online ? 'This room is shared live with every phone that joins' : 'Room exists on this device only'}>
            <span className="livechip__dot" aria-hidden="true" />{state.online ? 'Live' : 'This device'}
          </span>
        )}
        {isGroup && active && (
          <span className="mechip">
            <Avatar name={active.name} index={Math.max(idx, 0)} size={28} creator={isCreator} />
            <span className="mechip__text"><span className="muted">You</span> <strong>{active.name}</strong></span>
          </span>
        )}
      </div>
    </header>
  );
}

/** Back button + page title + progress steps. Shown on every screen except Home. */
export function SubNav({ view }) {
  const { state, dispatch } = useStore();
  if (view === 'home') return null;
  const steps = stepsFor(state.session?.mode);
  const inFlow = steps.some((s) => s.view === view);
  const currentIdx = steps.findIndex((s) => s.view === view);
  const target = backTarget(view, state);
  const goBack = () => {
    // If the previous browser entry is the back target, step back through history so the
    // phone/browser Back and Forward buttons stay in sync; otherwise navigate directly.
    try {
      if (window.history.state?.prev === target) { window.history.back(); return; }
    } catch { /* ignore */ }
    dispatch({ type: 'NAVIGATE', view: target });
  };
  return (
    <div className="subnav">
      <div className="subnav__bar">
        <button className="backbtn" onClick={goBack} aria-label={`Back to ${target === 'home' ? 'home' : (TITLES[target] || target).toLowerCase()}`}>
          <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <h2 className="subnav__title">{TITLES[view] || ''}</h2>
        {inFlow && <span className="subnav__count">Step {currentIdx + 1} of {steps.length}</span>}
      </div>
      {inFlow && (
        <nav className="steps" aria-label="Order progress">
          <ol>
            {steps.map((s, i) => {
              const ok = reachable(s.view, state);
              const current = s.view === view;
              return (
                <li key={s.view} className={`${current ? 'is-current' : ''} ${i < currentIdx ? 'is-done' : ''}`}>
                  <button disabled={!ok} aria-current={current ? 'step' : undefined} onClick={() => dispatch({ type: 'NAVIGATE', view: s.view })}>
                    <span className="steps__num">{i + 1}</span>
                    <span className="steps__label">{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
    </div>
  );
}

export function SimFooter() {
  const { state, dispatch } = useStore();
  const [confirming, setConfirming] = useState(false);
  return (
    <footer className="simnote">
      <p>
        <strong>Prototype:</strong> restaurants, menus, FirstBite tastings, fees, room sharing, payments, feedback and tracking are simulated with local data in this browser.
        No real payments. Live rooms sync through the demo server on your Wi-Fi (npm run demo). Food photos from Unsplash. Hackathon concept, not an official Swiggy product.
      </p>
      {state.session && !confirming && <button className="linkbtn" onClick={() => setConfirming(true)}>Reset demo</button>}
      {confirming && (
        <span className="simnote__confirm">
          Clear this order and start over?{' '}
          <button className="linkbtn linkbtn--danger" onClick={() => { setConfirming(false); dispatch({ type: 'RESET', keepSaved: true }); }}>Yes, reset</button>{' '}
          <button className="linkbtn" onClick={() => setConfirming(false)}>Cancel</button>
        </span>
      )}
    </footer>
  );
}
