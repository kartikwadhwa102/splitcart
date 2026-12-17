import { useEffect, useRef } from 'react';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/plus-jakarta-sans/latin-800.css';
import { StoreProvider, useStore } from './state/store.jsx';
import { ToastProvider, useToast } from './components/common.jsx';
import { Header, SubNav, SimFooter, reachable, SESSION_VIEWS } from './components/Shell.jsx';
import { HomeView, RestaurantsView, CreateRoomView, JoinRoomView } from './views/Entry.jsx';
import { WaitingRoomView, MenuView, CartView } from './views/Room.jsx';
import { BillsView, PaymentView, SoloCheckoutView, ConfirmationView, TrackingView, FeedbackView } from './views/Checkout.jsx';
import { parseJoinPayload } from './lib/joinLink.js';

const VIEWS = {
  home: HomeView,
  restaurants: RestaurantsView,
  create: CreateRoomView,
  join: JoinRoomView,
  waiting: WaitingRoomView,
  menu: MenuView,
  cart: CartView,
  bills: BillsView,
  payment: PaymentView,
  checkout: SoloCheckoutView,
  confirmation: ConfirmationView,
  tracking: TrackingView,
  feedback: FeedbackView,
};

function fallbackView(state) {
  if (!state.session) return 'home';
  if (state.order) return 'confirmation';
  return state.session.mode === 'group' ? 'waiting' : state.session.restaurantId ? 'menu' : 'restaurants';
}

function Router() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const mainRef = useRef(null);
  const firstRender = useRef(true);
  const viewRef = useRef(null);

  let view = state.view;
  if (SESSION_VIEWS.includes(view) && !reachable(view, state)) view = fallbackView(state);
  const View = VIEWS[view] || HomeView;
  viewRef.current = view;

  // Opened via a QR / join link (?join=CODE&r=RESTAURANT&host=NAME): pre-fill the Join screen.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('join')) {
        const payload = parseJoinPayload(window.location.href);
        if (payload) dispatch({ type: 'SET_JOIN_PREFILL', code: payload.code });
        window.history.replaceState({ view: 'join' }, '', window.location.pathname);
      }
    } catch { /* ignore */ }
  }, [dispatch]);

  // Keep the browser / phone back button in step with in-app navigation.
  useEffect(() => {
    try {
      // Push a history entry for each new screen, unless we got here via Back/Forward (entry already matches).
      if (firstRender.current) { firstRender.current = false; window.history.replaceState({ view, prev: null }, ''); }
      else if (window.history.state?.view !== view) window.history.pushState({ view, prev: window.history.state?.view || null }, '');
    } catch { /* history unavailable (sandboxed frame) */ }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [view]);

  useEffect(() => {
    const onPop = (e) => {
      const target = e.state?.view || 'home';
      if (target === viewRef.current) return;
      dispatch({ type: 'NAVIGATE', view: target });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [dispatch]);

  useEffect(() => {
    if (state.flash) toast(state.flash.msg, state.flash.tone);
  }, [state.flash?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="appbar">
        <Header />
        <SubNav view={view} />
      </div>
      <main ref={mainRef} tabIndex={-1} className={`main view-${view}`} key={view}>
        <View />
      </main>
      <SimFooter />
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Router />
      </ToastProvider>
    </StoreProvider>
  );
}
