import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { Bike, Check, ChefHat, House, Phone, Receipt, Sparkles, Star } from 'lucide-react';
import { Avatar, FoodImage, Money, Notice, StatusBadge, useToast, VegMark } from '../components/common.jsx';
import { TastingTag } from '../components/FirstBite.jsx';
import { formatINR } from '../lib/billing.js';
import { buildOrderSnapshot, newOrderId } from '../lib/order.js';
import { FEE_CONFIG } from '../config/fees.js';

const PAY_METHODS = [
  { id: 'upi', label: 'UPI', hint: 'Simulated UPI app handoff' },
  { id: 'card', label: 'Card', hint: 'Simulated, no card details asked' },
  { id: 'netbanking', label: 'Netbanking', hint: 'Simulated bank redirect' },
];
const randRef = (p) => `${p}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

/** Bill breakdown rows, shared by group bills and solo checkout. */
function BillRows({ b, n, isGroup }) {
  return (
    <dl className="bill__rows">
      <div><dt>Regular meals</dt><dd><Money paise={b.mealSubtotal} /></dd></div>
      {b.tastingSubtotal > 0 && <div><dt><Sparkles size={12} className="fbicon" aria-hidden="true" /> FirstBite tastings</dt><dd><Money paise={b.tastingSubtotal} /></dd></div>}
      <div><dt>Tax ({Math.round(FEE_CONFIG.taxRate * 100)}%)</dt><dd><Money paise={b.tax} /></dd></div>
      <div><dt>{isGroup ? `Delivery share (1/${n})` : 'Delivery fee'}</dt><dd><Money paise={b.deliveryShare} /></dd></div>
      <div><dt>{isGroup ? `Platform fee share (1/${n})` : 'Platform fee'}</dt><dd><Money paise={b.platformShare} /></dd></div>
      <div className="bill__total"><dt>{isGroup ? `${b.name} pays` : 'You pay'}</dt><dd><Money paise={b.total} /></dd></div>
    </dl>
  );
}

/* ============ Individual billing (group) ============ */
export function BillsView() {
  const { state, dispatch, bills, isCreator, creator, noMealParticipants } = useStore();
  const { group } = bills;
  const n = state.participants.length;
  const canLock = group.itemCount > 0 && noMealParticipants.length === 0 && bills.reconciles;

  return (
    <section>
      <div className="pagehead">
        <div>
          <p className="eyebrow">Individual bills</p>
          <h1>Who pays what</h1>
          <p className="muted">Each person pays for their own meals, their own FirstBite tastings and tax. Delivery and platform fees are charged once for the group and split equally among {n}.</p>
        </div>
      </div>

      {group.itemCount === 0 ? (
        <div className="empty">
          <span className="empty__icon" aria-hidden="true"><Receipt size={30} /></span>
          <h2>No bills yet</h2>
          <p className="muted">Add items to the group cart to see each person's bill.</p>
          <button className="btn btn--primary" onClick={() => dispatch({ type: 'NAVIGATE', view: 'menu' })}>Browse menu</button>
        </div>
      ) : (
        <>
          <h2 className="sectiontitle">Individual payments <span className="muted small">· each person pays separately</span></h2>
          <div className="bills">
            {bills.perParticipant.map((b, i) => (
              <article key={b.participantId} className={`bill ${b.participantId === state.activeId ? 'is-mine' : ''}`}>
                <header className="bill__head">
                  <Avatar name={b.name} index={i} creator={b.participantId === state.session.creatorId} />
                  <h3>{b.name}</h3>
                  <span className="muted small">{b.itemCount} item{b.itemCount === 1 ? '' : 's'}</span>
                </header>
                <BillRows b={b} n={n} isGroup />
                {b.mealCount === 0 && <p className="field__error small">No regular meal, so this person can't pay yet.</p>}
              </article>
            ))}
          </div>

          <div className="card summary summary--group">
            <h2>One consolidated group order</h2>
            <dl className="bill__rows">
              <div><dt>Regular meals (all)</dt><dd><Money paise={group.itemSubtotal - group.tastingSubtotal} /></dd></div>
              {group.tastingSubtotal > 0 && <div><dt>FirstBite tastings (all)</dt><dd><Money paise={group.tastingSubtotal} /></dd></div>}
              <div><dt>Total tax</dt><dd><Money paise={group.tax} /></dd></div>
              <div><dt>Delivery fee <span className="muted">(once, ₹{FEE_CONFIG.deliveryFee})</span></dt><dd><Money paise={group.delivery} /></dd></div>
              <div><dt>Platform fee <span className="muted">(once, ₹{FEE_CONFIG.platformFee})</span></dt><dd><Money paise={group.platform} /></dd></div>
              <div className="bill__total"><dt>Group order total</dt><dd><Money paise={group.total} /></dd></div>
            </dl>
            <p className={`reconcile ${bills.reconciles ? 'is-ok' : 'is-bad'}`}>
              {bills.reconciles ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : '✕'} The {n} individual bills add up to {formatINR(bills.perParticipant.reduce((s, b) => s + b.total, 0))}
              {bills.reconciles ? ', exactly the group total.' : ', which does not match the group total.'}
            </p>
            <p className="muted small">Rounding: everything is calculated in paise. When a fee doesn't divide evenly, the leftover paise go one each to the earliest joiners. Fees, tax and tasting prices are illustrative prototype values, not official rates.</p>
            {noMealParticipants.length > 0 && <Notice tone="warn">Waiting on {noMealParticipants.map((p) => p.name).join(', ')} to add a regular meal before payments can start.</Notice>}
            {isCreator ? (
              <>
                <button className="btn btn--primary btn--block" disabled={!canLock} onClick={() => dispatch({ type: 'LOCK_CART' })}>Lock cart & start payments</button>
                <p className="muted small center">Locking freezes the cart so everyone pays the amounts above.</p>
              </>
            ) : (
              <Notice tone="info">Waiting for <strong>{creator?.name}</strong> (creator) to lock the cart and start payments. Your phone will move to payment automatically.</Notice>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/* ============ Shared pay panel ============ */
function PayPanel({ bill, onPaid }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const pay = state.payments[bill.participantId];
  const [method, setMethod] = useState(pay.method || 'upi');
  const [forceFail, setForceFail] = useState(false);

  // The simulated gateway callback isn't cancelled on unmount: if you switch participant
  // mid-payment, the result still lands in the shared store (like a real webhook).
  const start = () => {
    dispatch({ type: 'PAY_START', id: bill.participantId, method });
    const fail = forceFail;
    setTimeout(() => {
      dispatch({ type: 'PAY_RESULT', id: bill.participantId, ok: !fail, ref: randRef('SIMPAY') });
      toast(fail ? `Payment failed for ${bill.name} (simulated). Try again.` : `${bill.name === 'You' ? 'You' : bill.name} paid ${formatINR(bill.total)} (simulated)`, fail ? 'error' : 'success');
      setForceFail(false);
      if (!fail) onPaid?.();
    }, 1400);
  };

  if (pay.status === 'paid') {
    return <p className="paid-note"><Check size={15} strokeWidth={3} aria-hidden="true" /> Paid {formatINR(bill.total)} via {PAY_METHODS.find((m) => m.id === pay.method)?.label} · ref {pay.ref}</p>;
  }
  const busy = pay.status === 'processing';
  return (
    <div className="paypanel">
      {pay.status === 'failed' && <Notice tone="error">The last attempt failed (simulated). Nothing was charged. You can retry with any method.</Notice>}
      <fieldset disabled={busy}>
        <legend>Payment method <span className="sim-tag">simulated</span></legend>
        <div className="methods">
          {PAY_METHODS.map((m) => (
            <label key={m.id} className={`method ${method === m.id ? 'is-on' : ''}`}>
              <input type="radio" name={`method-${bill.participantId}`} value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} />
              <span><strong>{m.label}</strong><span className="muted small">{m.hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="toggle small">
        <input type="checkbox" checked={forceFail} onChange={(e) => setForceFail(e.target.checked)} disabled={busy} />
        Demo: make this attempt fail
      </label>
      <button className="btn btn--primary btn--block" onClick={start} disabled={busy} aria-busy={busy}>
        {busy ? 'Processing…' : pay.status === 'failed' ? `Retry payment · ${formatINR(bill.total)}` : `Pay now · ${formatINR(bill.total)}`}
      </button>
      <p className="muted small center">No real payment details are requested or processed.</p>
    </div>
  );
}

/* ============ Payments + status (group) ============ */
export function PaymentView() {
  const { state, dispatch, bills, isCreator, creator, paidCount, allPaid, restaurant } = useStore();
  const toast = useToast();
  const n = state.participants.length;
  const [confirmUnlock, setConfirmUnlock] = useState(false);
  const anyProcessing = Object.values(state.payments).some((p) => p.status === 'processing');
  const blockers = state.participants.filter((p) => state.payments[p.id]?.status !== 'paid').map((p) => p.name);

  const placeOrder = () => {
    dispatch({ type: 'PLACE_ORDER', orderId: newOrderId(), snapshot: buildOrderSnapshot({ restaurant, bills, mode: 'group' }) });
    toast('Group order placed (simulated)', 'success');
  };

  return (
    <section>
      <div className="pagehead">
        <div>
          <p className="eyebrow">Separate payments</p>
          <h1>Everyone pays their own bill</h1>
          <p className="muted">Each person pays from their own phone. The single restaurant order goes out only after all {n} have paid.</p>
        </div>
      </div>

      <div className="paystatus card" aria-label="Payment status">
        <div className="paystatus__top">
          <h2>Payment status</h2>
          <span className="pill">{paidCount} of {n} paid</span>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={paidCount} aria-label="Participants paid">
          <span style={{ width: `${(paidCount / n) * 100}%` }} />
        </div>
        <ul className="paylist">
          {bills.perParticipant.map((b, i) => {
            const pay = state.payments[b.participantId];
            const mine = b.participantId === state.activeId;
            return (
              <li key={b.participantId} className={`payrow payrow--${pay.status} ${mine ? 'is-mine' : ''}`}>
                <div className="payrow__head">
                  <Avatar name={b.name} index={i} creator={b.participantId === state.session.creatorId} />
                  <span className="payrow__name">
                    {b.name}{mine && <span className="tag tag--you">You</span>}
                    <span className="muted small payrow__sub">{b.mealCount} meal{b.mealCount === 1 ? '' : 's'}{b.tastingSubtotal > 0 ? ` + ${b.itemCount - b.mealCount} tasting${b.itemCount - b.mealCount === 1 ? '' : 's'}` : ''}</span>
                  </span>
                  <Money paise={b.total} />
                  <StatusBadge status={pay.status} />
                </div>
                {mine ? <PayPanel bill={b} /> : pay.status !== 'paid' && (
                  <p className="payrow__wait small muted">
                    {state.participants.find((p) => p.id === b.participantId)?.demo
                      ? 'Demo friend: pays automatically in a moment…'
                      : pay.status === 'processing' ? `${b.name} is paying on their phone…`
                      : pay.status === 'failed' ? `${b.name}'s payment failed. They can retry on their phone.`
                      : `Waiting for ${b.name} to pay on their phone.`}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card placeorder">
        <p className="eyebrow">One group order</p>
        <h2>{formatINR(bills.group.total)} · {bills.group.itemCount} items · {restaurant.name}</h2>
        <p className="muted small">The restaurant receives one combined order. Individual payments above are what each person pays.</p>
        {isCreator ? (
          <>
            {!allPaid && <Notice tone="warn">Can't place the order yet. Still waiting on: {blockers.join(', ')}. Pending and failed payments don't count.</Notice>}
            <button className="btn btn--primary btn--block btn--lg" disabled={!allPaid || anyProcessing} onClick={placeOrder}>
              {allPaid ? 'Place group order' : `Place group order (${paidCount}/${n} paid)`}
            </button>
            {!confirmUnlock ? (
              <button className="linkbtn" onClick={() => setConfirmUnlock(true)} disabled={anyProcessing}>Reopen cart to make changes</button>
            ) : (
              <Notice tone="warn">
                Reopening the cart resets everyone's payment to Pending (any simulated payments would be refunded).{' '}
                <button className="linkbtn linkbtn--danger" onClick={() => dispatch({ type: 'UNLOCK_CART' })}>Reopen cart</button>{' '}
                <button className="linkbtn" onClick={() => setConfirmUnlock(false)}>Keep locked</button>
              </Notice>
            )}
          </>
        ) : (
          <Notice tone="info">Only <strong>{creator?.name}</strong> (creator) can place the order{allPaid ? '. Everyone has paid, so switch to them to place it.' : ' once everyone has paid.'}</Notice>
        )}
      </div>
    </section>
  );
}

/* ============ Solo checkout ============ */
export function SoloCheckoutView() {
  const { state, dispatch, bills, restaurant } = useStore();
  const bill = bills.perParticipant[0];
  const busy = state.payments[bill.participantId]?.status === 'processing';

  // Solo: once the simulated payment succeeds, the order is placed automatically (prototype assumption).
  const latest = useRef({ bills, restaurant });
  latest.current = { bills, restaurant };
  const onPaid = () => {
    const { bills: b, restaurant: r } = latest.current;
    dispatch({ type: 'PLACE_ORDER', orderId: newOrderId(), snapshot: buildOrderSnapshot({ restaurant: r, bills: b, mode: 'solo' }) });
  };

  return (
    <section className="grid2">
      <div className="card">
        <p className="eyebrow">Checkout · {restaurant.name}</p>
        <h1 className="h2">Order summary</h1>
        <ul className="clines">
          {bill.lines.map((l) => (
            <li key={l.lineId} className={l.kind === 'tasting' ? 'is-tasting' : ''}>
              <FoodImage src={l.item?.img} alt="" className="clines__img" w={120} />
              <div className="clines__info">
                <span className="clines__name"><VegMark veg={l.item?.veg} /> {l.item?.name}</span>
                {l.kind === 'tasting' && <span className="small"><TastingTag /> {l.item?.portion}</span>}
                {l.choice && <span className="muted small">{l.choice}</span>}
              </div>
              <span className="qty qty--ro">× {l.qty}</span>
              <Money paise={l.linePaise} className="clines__total" />
            </li>
          ))}
        </ul>
        <BillRows b={bill} n={1} />
        <button className="linkbtn" disabled={busy} onClick={() => dispatch({ type: 'UNLOCK_CART' })}>← Edit order</button>
      </div>
      <div className="card">
        <h2>Pay</h2>
        <PayPanel bill={bill} onPaid={onPaid} />
      </div>
    </section>
  );
}

/* ============ Confirmation (solo or group) ============ */
export function ConfirmationView() {
  const { state, dispatch } = useStore();
  const { order } = state;
  const snap = order.snapshot;
  const group = snap.mode === 'group';
  const allLines = snap.perParticipant.flatMap((p) => p.lines.map((l) => ({ ...l, owner: p.name })));

  return (
    <section className="narrow">
      <div className="confirm card">
        <div className="confirm__tick" aria-hidden="true"><Check size={34} strokeWidth={3} /></div>
        <p className="eyebrow">Order placed · simulated</p>
        <h1>{group ? 'One group order is on its way to the kitchen' : 'Your order is confirmed'}</h1>
        <dl className="confirm__meta">
          <div><dt>Order ID</dt><dd className="mono">{order.id}</dd></div>
          <div><dt>Restaurant</dt><dd>{snap.restaurantName}</dd></div>
          {group && <div><dt>Paid by</dt><dd>{snap.perParticipant.length} people, separately</dd></div>}
          <div><dt>Order total</dt><dd><Money paise={snap.total} /></dd></div>
        </dl>
        <h2 className="h3">{group ? 'Complete item list (one order)' : 'Items'}</h2>
        {group ? (
          snap.perParticipant.map((p) => (
            <div key={p.participantId} className="confgroup">
              <h3 className="confgroup__name">{p.name} <span className="muted small">· paid <Money paise={p.total} /></span></h3>
              <ConfLines lines={p.lines} />
            </div>
          ))
        ) : <ConfLines lines={allLines} />}
        {allLines.some((l) => l.kind === 'tasting') && <p className="muted small">You can rate your FirstBite tastings after the order is delivered.</p>}
        <button className="btn btn--primary btn--block btn--lg" onClick={() => dispatch({ type: 'NAVIGATE', view: 'tracking' })}>Track delivery</button>
      </div>
    </section>
  );
}

function ConfLines({ lines }) {
  return (
    <ul className="combined">
      {lines.map((l) => (
        <li key={l.lineId} className={l.kind === 'tasting' ? 'is-tasting' : ''}>
          <FoodImage src={l.img} alt="" className="combined__img" w={120} />
          <span className="combined__qty">{l.qty}×</span>
          <span>
            <strong>{l.name}</strong>
            {(l.choice || l.addons.length > 0) && <span className="muted small"> · {[l.choice, ...l.addons].filter(Boolean).join(' · ')}</span>}
            {l.kind === 'tasting' && <span className="combined__who"><TastingTag /> <span className="small">{l.portion}</span></span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ============ Tracking (simulation) ============ */
const STAGES = [
  { t: 'Order confirmed', d: 'Restaurant accepted the order' },
  { t: 'Being prepared', d: 'Everything cooked and packed together' },
  { t: 'Picked up', d: 'Rider collected one bag' },
  { t: 'On the way', d: 'Heading to your drop location' },
  { t: 'Delivered', d: 'Enjoy your meal!' },
];

export function TrackingView() {
  const { state, dispatch, isCreator } = useStore();
  const toast = useToast();
  const stage = state.trackingStage;
  const max = STAGES.length - 1;
  const group = state.order.snapshot.mode === 'group';
  const hasTastings = state.order.snapshot.perParticipant.some((p) => p.lines.some((l) => l.kind === 'tasting'));

  useEffect(() => {
    if (stage >= max || !isCreator) return; // the creator's device drives the shared simulation
    const id = setTimeout(() => dispatch({ type: 'ADVANCE_TRACKING', max }), 4500);
    return () => clearTimeout(id);
  }, [stage, max, dispatch, isCreator]);

  const progress = [0, 0, 0.15, 0.6, 1][stage];
  const etaMin = [32, 24, 16, 8, 0][stage];

  return (
    <section className="grid2 grid2--track">
      <div className="card trackmap">
        <div className="trackmap__label"><span className="sim-tag">Prototype simulation · not live logistics data</span></div>
        <svg viewBox="0 0 320 220" role="img" aria-label={`Map illustration. Order status: ${STAGES[stage].t}.`}>
          <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#eee" /></pattern></defs>
          <rect width="320" height="220" fill="url(#grid)" />
          <path id="route" d="M40 180 C 90 180, 90 110, 150 110 S 230 40, 280 40" fill="none" stroke="#fde2cc" strokeWidth="10" strokeLinecap="round" />
          <path d="M40 180 C 90 180, 90 110, 150 110 S 230 40, 280 40" fill="none" stroke="#fc8019" strokeWidth="4" strokeLinecap="round"
            pathLength="1" strokeDasharray="1" strokeDashoffset={1 - progress} style={{ transition: 'stroke-dashoffset 1.2s ease' }} />
          <g transform="translate(40 180)"><circle r="13" fill="#3d4152" /><ChefHat x={-7} y={-7} width={14} height={14} color="#fff" /></g>
          <g transform="translate(280 40)"><circle r="13" fill="#1a8754" /><House x={-7} y={-7} width={14} height={14} color="#fff" /></g>
          <Rider progress={progress} />
        </svg>
        <div className="eta">{stage < max ? <><strong>{etaMin} min</strong> <span className="muted">estimated (simulated)</span></> : <strong>Delivered</strong>}</div>
      </div>

      <div className="card">
        <p className="eyebrow">Order {state.order.id}</p>
        <h1 className="h2">{group ? 'One delivery for the whole group' : 'Your delivery'}</h1>
        <div className="rider">
          <span className="rider__avatar" aria-hidden="true"><Bike size={22} /></span>
          <div>
            <strong>Ravi K.</strong> <span className="muted small">· mock delivery partner</span>
            <p className="muted small">{group ? `Carrying ${state.order.snapshot.perParticipant.length} people's food in one order` : 'Bringing your order'}</p>
          </div>
          <button className="btn btn--ghost" onClick={() => toast('Calling the rider is simulated in this prototype', 'info')}><Phone size={16} aria-hidden="true" /> Call</button>
        </div>
        <ol className="timeline">
          {STAGES.map((s, i) => (
            <li key={s.t} className={i < stage ? 'is-done' : i === stage ? 'is-current' : ''} aria-current={i === stage ? 'step' : undefined}>
              <strong>{s.t}</strong><span className="muted small">{s.d}</span>
            </li>
          ))}
        </ol>
        <div className="row-actions">
          {stage < max && isCreator && <button className="btn btn--ghost" onClick={() => dispatch({ type: 'ADVANCE_TRACKING', max })}>Skip ahead</button>}
          <button className="btn btn--ghost" onClick={() => dispatch({ type: 'NAVIGATE', view: 'confirmation' })}>View order</button>
          {stage === max && (
            <button className="btn btn--primary" onClick={() => dispatch({ type: 'NAVIGATE', view: 'feedback' })}>
              {hasTastings ? 'Rate your tastings' : 'Finish'}
            </button>
          )}
        </div>
        {group && <p className="muted small">Everyone in the room sees this same tracking screen.</p>}
      </div>
    </section>
  );
}

function Rider({ progress }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ x: 40, y: 180 });
  useEffect(() => {
    const path = document.getElementById('route');
    if (!path?.getTotalLength) return;
    const from = ref.current ?? 0;
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const k = Math.min((now - start) / 1200, 1);
      const p = from + (progress - from) * (1 - Math.pow(1 - k, 3));
      const pt = path.getPointAtLength(p * path.getTotalLength());
      setPos({ x: pt.x, y: pt.y });
      if (k < 1) raf = requestAnimationFrame(tick); else ref.current = progress;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [progress]);
  return (
    <g transform={`translate(${pos.x} ${pos.y})`}>
      <circle r="15" fill="#fff" stroke="#fc8019" strokeWidth="3" />
      <Bike x={-8} y={-8} width={16} height={16} color="#e46f0c" />
    </g>
  );
}

/* ============ Taste feedback (after delivery) ============ */
export function FeedbackView() {
  const { state, dispatch } = useStore();
  const snap = state.order.snapshot;
  const group = snap.mode === 'group';
  const owners = snap.perParticipant.map((p) => ({ ...p, tastings: p.lines.filter((l) => l.kind === 'tasting') })).filter((p) => p.tastings.length);

  return (
    <section className="narrow">
      <div className="pagehead">
        <div>
          <p className="eyebrow eyebrow--fb">FirstBite · taste feedback</p>
          <h1>How were your tastings?</h1>
          <p className="muted">Order {state.order.id} is delivered. Rate a tasting, and if you liked it, save the full-size dish for a future order in one tap. Feedback is simulated and stays in this browser.</p>
        </div>
      </div>
      {owners.length === 0 ? (
        <div className="empty">
          <span className="empty__icon empty__icon--fb" aria-hidden="true"><Sparkles size={30} /></span>
          <h2>No FirstBite tastings in this order</h2>
          <p className="muted">Next time, look for tasting options after adding a meal.</p>
          <button className="btn btn--primary" onClick={() => dispatch({ type: 'RESET', keepSaved: true })}>Start a new order</button>
        </div>
      ) : (
        <>
          {owners.map((p) => (
            <div key={p.participantId} className="fbgroup">
              {group && <h2 className="fbgroup__name">{p.name}’s tastings</h2>}
              {p.tastings.map((l) => <FeedbackCard key={l.lineId} line={l} owner={p} />)}
            </div>
          ))}
          <div className="row-actions">
            <button className="btn btn--ghost" onClick={() => dispatch({ type: 'RESET', keepSaved: true })}>Done · back to home</button>
          </div>
        </>
      )}
    </section>
  );
}

function FeedbackCard({ line, owner }) {
  const { state, dispatch } = useStore();
  const existing = state.feedback[line.lineId];
  const saved = state.savedForNext.some((x) => x.fromLine === line.lineId);
  const mine = owner.participantId === state.activeId;
  const [rating, setRating] = useState(existing?.rating || 0);
  const [comment, setComment] = useState(existing?.comment || '');
  const id = `fb-${line.lineId}`;

  return (
    <article className="fbcard card">
      <header className="fbcard__head">
        <FoodImage src={line.img} alt={line.name} className="fbcard__img" w={200} />
        <div className="fbcard__title">
          <h3><VegMark veg={line.veg} /> {line.name}</h3>
          <span className="small"><TastingTag /> {line.portion}</span>
        </div>
        {existing && <span className="badge badge--paid">Rated {existing.rating}★</span>}
      </header>
      {!mine ? (
        <p className="muted small">
          {existing ? `${owner.name} rated this ${existing.rating}★.` : state.participants.find((p) => p.id === owner.participantId)?.demo ? `${owner.name} is a demo friend, so there's no rating to give.` : `Waiting for ${owner.name} to rate this on their phone.`}
        </p>
      ) : existing ? (
        <p className="small">Thanks! You gave it {existing.rating}★{existing.comment ? `: “${existing.comment}”` : '.'}</p>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); dispatch({ type: 'SUBMIT_FEEDBACK', lineId: line.lineId, rating, comment }); }}>
          <fieldset className="stars">
            <legend>Your rating</legend>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className={`star ${rating >= n ? 'is-on' : ''}`}>
                <input type="radio" name={`${id}-rating`} value={n} checked={rating === n} onChange={() => setRating(n)} />
                <Star size={28} fill="currentColor" aria-hidden="true" /><span className="sr-only">{n} star{n > 1 ? 's' : ''}</span>
              </label>
            ))}
          </fieldset>
          <div className="field">
            <label htmlFor={`${id}-comment`}>Comment <span className="muted small">(optional)</span></label>
            <input id={`${id}-comment`} value={comment} maxLength={200} onChange={(e) => setComment(e.target.value)} placeholder="What did you think?" />
          </div>
          <button className="btn btn--primary" type="submit" disabled={!rating}>Submit rating</button>
        </form>
      )}
      {mine && (
        <div className="fbcard__reorder">
          {saved ? (
            <span className="paid-note paid-note--flush"><Check size={15} strokeWidth={3} aria-hidden="true" /> Full-size {line.name} saved to your next order (mock)</span>
          ) : (
            <button className="btn btn--ghost" onClick={() => dispatch({ type: 'SAVE_FULL_DISH', lineId: line.lineId })}><Sparkles size={16} aria-hidden="true" /> Add full-size {line.name} to my next order</button>
          )}
        </div>
      )}
    </article>
  );
}
