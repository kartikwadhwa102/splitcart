import { useEffect, useState } from 'react';
import { Bike, ChevronRight, Clock, KeyRound, QrCode, ScanLine, Sparkles, Star, Users, UtensilsCrossed, Wallet, X } from 'lucide-react';
import { useStore } from '../state/store.jsx';
import { getRestaurant, HERO_IMAGES, RESTAURANTS } from '../data/restaurants.js';
import { FEE_CONFIG } from '../config/fees.js';
import { normalizeCode, ROOM_CODE_LENGTH, validateName } from '../lib/room.js';
import { parseJoinPayload } from '../lib/joinLink.js';
import { FoodImage, Notice, QRScanner, useToast } from '../components/common.jsx';


export function HomeView() {
  const { state, dispatch, isGroup } = useStore();
  const open = state.session && !state.order?.delivered;
  return (
    <section className="home">
      <div className="homehead">
        <p className="eyebrow">Two new ways to order</p>
        <h1>Order together. <span>Taste something new.</span></h1>
        <p className="lead">SplitCart puts your whole group in one cart with separate bills. FirstBite lets you add a small tasting of a dish next to your meal.</p>
      </div>

      <div className="features">
        <article className="feature feature--sc">
          <div className="feature__copy">
            <span className="feature__badge"><Users size={14} aria-hidden="true" /> SplitCart</span>
            <h2>One cart for the group. Everyone pays their own bill.</h2>
            <p>Friends scan your QR, add their own food, and pay separately. The restaurant gets one order and one rider brings it.</p>
            <div className="feature__ctas">
              <button className="btn btn--white btn--lg" onClick={() => dispatch({ type: 'NAVIGATE', view: 'create' })}>Start a group order</button>
              <button className="btn btn--outline-light btn--lg" onClick={() => dispatch({ type: 'NAVIGATE', view: 'join' })}><QrCode size={18} aria-hidden="true" /> Join a room</button>
            </div>
          </div>
          <div className="feature__art" aria-hidden="true">
            <div className="scdemo">
              <div className="scdemo__row"><span className="scdemo__av" style={{ '--h': 24 }}>B</span><span>Bani</span><strong>₹358</strong><em>Paid</em></div>
              <div className="scdemo__row"><span className="scdemo__av" style={{ '--h': 200 }}>R</span><span>Riya</span><strong>₹212</strong><em>Paid</em></div>
              <div className="scdemo__row"><span className="scdemo__av" style={{ '--h': 280 }}>K</span><span>Kabir</span><strong>₹297</strong><em className="is-pending">Paying…</em></div>
              <div className="scdemo__order"><Bike size={16} /> 1 order · 1 delivery</div>
            </div>
          </div>
        </article>

        <article className="feature feature--fb">
          <div className="feature__copy">
            <span className="feature__badge"><Sparkles size={14} aria-hidden="true" /> FirstBite</span>
            <h2>Curious about a dish? Taste it first.</h2>
            <p>After you add a meal, restaurants offer small tasting portions. Liked it? Save the full dish for next time in one tap.</p>
            <div className="feature__ctas">
              <button className="btn btn--white btn--lg" onClick={() => dispatch({ type: 'START_SOLO' })}>Order for yourself</button>
            </div>
          </div>
          <div className="feature__art" aria-hidden="true">
            <div className="fbdemo">
              <FoodImage src={HERO_IMAGES[0]} alt="" className="fbdemo__img" w={480} eager />
              <div className="fbdemo__card"><Sparkles size={14} /> <span><strong>Tasting bowl</strong> · approx. 100 g</span><b>₹79</b></div>
            </div>
          </div>
        </article>
      </div>

      {open && (
        <Notice tone="info">
          You have an open {isGroup ? <>SplitCart room <strong>{state.session.code}</strong></> : 'solo order'}.{' '}
          <button className="linkbtn" onClick={() => dispatch({ type: 'NAVIGATE', view: state.order ? 'tracking' : isGroup ? 'waiting' : state.session.restaurantId ? 'menu' : 'restaurants' })}>Resume</button>
          <span className="small muted"> · Starting a new order will close it.</span>
        </Notice>
      )}

      {state.savedForNext.length > 0 && <SavedForNext />}

      <div className="sectionhead">
        <h2>Popular near you</h2>
        <button className="linkbtn" onClick={() => dispatch({ type: 'START_SOLO' })}>See all</button>
      </div>
      <ul className="rlist">
        {RESTAURANTS.map((r) => (
          <li key={r.id}><RestaurantTile r={r} onClick={() => dispatch({ type: 'START_SOLO', restaurantId: r.id })} /></li>
        ))}
      </ul>

      <div className="sectionhead"><h2>How a SplitCart order works</h2></div>
      <ol className="howto">
        {[
          [QrCode, 'Share the QR', 'Friends scan it with their phone camera and join your room.'],
          [UtensilsCrossed, 'Everyone adds food', 'Each person orders under their own name. Add a FirstBite tasting if you like.'],
          [Wallet, 'Pay separately', 'Each bill has your own items and tax, plus an equal share of one delivery fee.'],
          [Bike, 'One delivery', 'Once everyone has paid, the creator places one order for the restaurant.'],
        ].map(([Icon, t, d], i) => (
          <li key={t} className="howto__step">
            <span className="howto__num">{i + 1}</span>
            <Icon size={22} aria-hidden="true" />
            <strong>{t}</strong>
            <span className="muted small">{d}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function RestaurantTile({ r, onClick, current }) {
  const fbCount = (r.firstBite || []).filter((t) => t.available > 0).length;
  return (
    <button className={`rtile ${current ? 'is-current' : ''}`} onClick={onClick}>
      <span className="rtile__media">
        <FoodImage src={r.cover} alt={`Food at ${r.name}`} w={640} />
        <span className="rtile__shade" aria-hidden="true" />
        {fbCount > 0 && <span className="rtile__fb"><Sparkles size={13} aria-hidden="true" /> FirstBite · {fbCount} tasting{fbCount > 1 ? 's' : ''}</span>}
      </span>
      <span className="rtile__body">
        <strong className="rtile__name">{r.name}</strong>
        <span className="rtile__meta"><span className="rating"><Star size={12} fill="currentColor" aria-hidden="true" /> {r.rating}</span> <span className="dot" aria-hidden="true">•</span> <Clock size={13} aria-hidden="true" /> {r.eta}</span>
        <span className="muted small">{r.cuisine}</span>
        {current && <span className="tag tag--you">Your cart is here</span>}
      </span>
    </button>
  );
}

function SavedForNext() {
  const { state, dispatch } = useStore();
  return (
    <section className="card saved" aria-labelledby="saved-title">
      <h2 id="saved-title"><Sparkles size={18} className="fbicon" aria-hidden="true" /> Saved for your next order <span className="sim-tag">mock</span></h2>
      <p className="muted small">Full-size dishes saved after a FirstBite tasting.</p>
      <ul className="saved__list">
        {state.savedForNext.map((x) => (
          <li key={x.id}>
            <span><strong>{x.name}</strong> <span className="muted small">· {x.restaurantName}{x.forName !== 'You' ? ` · saved by ${x.forName}` : ''}</span></span>
            <span className="saved__actions">
              <button className="btn btn--primary btn--sm" onClick={() => dispatch({ type: 'START_FROM_SAVED', id: x.id })}>Order full dish</button>
              <button className="iconbtn" onClick={() => dispatch({ type: 'REMOVE_SAVED', id: x.id })} aria-label={`Remove ${x.name} from saved`}><X size={16} /></button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Solo: browse restaurants (same data as SplitCart rooms). */
export function RestaurantsView() {
  const { state, dispatch } = useStore();
  const [confirmFor, setConfirmFor] = useState(null);
  const current = state.session?.restaurantId;

  const pick = (id) => {
    if (current && id !== current && state.cart.length > 0) return setConfirmFor(id);
    dispatch({ type: 'SELECT_RESTAURANT', restaurantId: id });
  };

  return (
    <section>
      <div className="pagehead">
        <div>
          <p className="eyebrow">Order for yourself</p>
          <h1>Restaurants near you</h1>
          <p className="muted">Mock restaurants. Look for <span className="fbtag"><Sparkles size={11} aria-hidden="true" /> FirstBite</span> to try a small tasting portion with your meal.</p>
        </div>
      </div>
      {confirmFor && (
        <Notice tone="warn">
          Switching restaurants empties your cart, including any FirstBite tastings, because tastings must come from the same restaurant as your meal.{' '}
          <button className="linkbtn linkbtn--danger" onClick={() => { dispatch({ type: 'SELECT_RESTAURANT', restaurantId: confirmFor }); setConfirmFor(null); }}>Switch and clear cart</button>{' '}
          <button className="linkbtn" onClick={() => setConfirmFor(null)}>Keep my cart</button>
        </Notice>
      )}
      <ul className="rlist">
        {RESTAURANTS.map((r) => <li key={r.id}><RestaurantTile r={r} current={current === r.id} onClick={() => pick(r.id)} /></li>)}
      </ul>
    </section>
  );
}

export function CreateRoomView() {
  const { state, dispatch } = useStore();
  const [restaurantId, setRestaurantId] = useState(RESTAURANTS[0].id);
  const [name, setName] = useState('');
  const [error, setError] = useState(null);

  const submit = (e) => {
    e.preventDefault();
    const err = validateName(name);
    if (err) return setError(err);
    dispatch({ type: 'CREATE_ROOM', restaurantId, name: name.trim().replace(/\s+/g, ' ') });
  };

  return (
    <section className="panel narrow">
      <h1>Start a SplitCart group order</h1>
      <p className="muted">Pick one restaurant for the group. Everyone orders from this menu.</p>
      {state.session && !state.order?.delivered && <Notice tone="warn">Creating a room closes your current {state.session.mode === 'group' ? `room ${state.session.code}` : 'solo order'} in this demo.</Notice>}
      <form onSubmit={submit} noValidate>
        <fieldset className="restaurants">
          <legend>Restaurant</legend>
          {RESTAURANTS.map((r) => (
            <label key={r.id} className={`rcard ${restaurantId === r.id ? 'is-selected' : ''}`}>
              <input type="radio" name="restaurant" value={r.id} checked={restaurantId === r.id} onChange={() => setRestaurantId(r.id)} />
              <FoodImage src={r.cover} alt="" className="rcard__img" w={200} />
              <span className="rcard__body">
                <strong>{r.name}</strong>
                <span className="muted small">{r.cuisine}</span>
                <span className="rtile__meta"><span className="rating"><Star size={11} fill="currentColor" aria-hidden="true" /> {r.rating}</span> · {r.eta}{(r.firstBite || []).length > 0 && <> · <span className="fbtag fbtag--inline"><Sparkles size={10} aria-hidden="true" /> FirstBite</span></>}</span>
              </span>
              <span className="rcard__radio" aria-hidden="true" />
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label htmlFor="creator-name">Your name</label>
          <input id="creator-name" value={name} maxLength={24} autoComplete="given-name" placeholder="e.g. Dinkle"
            onChange={(e) => { setName(e.target.value); setError(null); }} aria-invalid={!!error} aria-describedby={error ? 'creator-err' : undefined} />
          {error && <p id="creator-err" className="field__error">{error}</p>}
        </div>
        <p className="muted small">The delivery fee (₹{FEE_CONFIG.deliveryFee}) is charged once for the whole group and split equally. Fees are illustrative prototype values.</p>
        <button className="btn btn--primary btn--block btn--lg" type="submit">Create room</button>
      </form>
    </section>
  );
}

export function JoinRoomView() {
  const { state, dispatch, server, joinRoom, lookupRoom } = useStore();
  const toast = useToast();
  const [code, setCode] = useState(state.joinPrefill || '');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState({});
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState({ code: null, room: null, loading: false });
  const alreadyIn = state.online && state.session?.code === code && !state.order;

  // Look the room up as soon as a full code is entered, so people see whose room they're joining.
  useEffect(() => {
    if (code.length !== ROOM_CODE_LENGTH || !server.available) { setPreview({ code: null, room: null, loading: false }); return; }
    let alive = true;
    setPreview({ code, room: null, loading: true });
    lookupRoom(code).then((room) => alive && setPreview({ code, room, loading: false }));
    return () => { alive = false; };
  }, [code, server.available, lookupRoom]);

  const pr = preview.room;
  const prRestaurant = pr ? getRestaurant(pr.session.restaurantId) : null;
  const prHost = pr?.participants.find((p) => p.id === pr.session.creatorId);

  const submit = async (e) => {
    e.preventDefault();
    const c = normalizeCode(code);
    const codeErr = !c ? 'Enter a room code.' : c.length !== ROOM_CODE_LENGTH ? `Room codes are ${ROOM_CODE_LENGTH} characters.` : null;
    const nameErr = codeErr ? null : validateName(name, pr?.participants.map((p) => p.name) || []);
    setErrors({ code: codeErr, name: nameErr });
    if (codeErr || nameErr) return;
    setBusy(true);
    const r = await joinRoom(c, name.trim().replace(/\s+/g, ' '));
    setBusy(false);
    if (r.error) setErrors(/name|already in this room|characters/i.test(r.error) ? { name: r.error } : { code: r.error });
  };

  const onScan = (text) => {
    setScanning(false);
    const payload = parseJoinPayload(text);
    if (!payload) { toast('That QR isn’t a SplitCart room code.', 'error'); return; }
    setCode(payload.code);
    setErrors({});
    toast(`Scanned room ${payload.code}`, 'success');
  };

  return (
    <section className="panel narrow joinpanel">
      <span className="sc-badge sc-badge--solid"><Users size={13} aria-hidden="true" /> SplitCart</span>
      <h1>Join a group order</h1>
      <p className="muted">Scan the host's QR with your phone camera, or type the 6-character room code.</p>

      {alreadyIn ? (
        <Notice tone="info">
          You're already in room <strong>{state.session.code}</strong> on this phone.{' '}
          <button className="linkbtn" onClick={() => dispatch({ type: 'NAVIGATE', view: 'waiting' })}>Open the room</button>
        </Notice>
      ) : (
        <>
          {pr && (
            <div className="joinpreview">
              <FoodImage src={prRestaurant?.cover} alt="" className="joinpreview__img" w={240} />
              <div>
                <strong>{prHost?.name}'s room</strong>
                <span className="muted small">{prRestaurant?.name} · {pr.participants.length} {pr.participants.length === 1 ? 'person' : 'people'} so far</span>
                {pr.session.locked && <span className="field__error small">Cart locked for payment. Ask {prHost?.name} to reopen it.</span>}
              </div>
            </div>
          )}
          {preview.code && !preview.loading && !pr && <Notice tone="error">No room found with code {preview.code}. Check it with the room creator.</Notice>}

          <form onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="room-code">Room code</label>
              <input id="room-code" className="input--code" value={code} maxLength={ROOM_CODE_LENGTH + 2} autoComplete="off" autoCapitalize="characters" placeholder="ABC123"
                onChange={(e) => { setCode(normalizeCode(e.target.value)); setErrors((x) => ({ ...x, code: null })); }}
                aria-invalid={!!errors.code} aria-describedby={errors.code ? 'code-err' : undefined} />
              {errors.code && <p id="code-err" className="field__error">{errors.code}</p>}
            </div>
            <div className="field">
              <label htmlFor="joiner-name">Your name</label>
              <input id="joiner-name" value={name} maxLength={24} placeholder="e.g. Riya" autoComplete="given-name"
                onChange={(e) => { setName(e.target.value); setErrors((x) => ({ ...x, name: null })); }}
                aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-err' : undefined} />
              {errors.name && <p id="name-err" className="field__error">{errors.name}</p>}
            </div>
            <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={busy}><KeyRound size={18} aria-hidden="true" /> {busy ? 'Joining…' : 'Join room'}</button>
          </form>

          <div className="divider"><span>no code? scan instead</span></div>
          {scanning ? (
            <QRScanner onResult={onScan} onClose={() => setScanning(false)} />
          ) : (
            <button type="button" className="scanbtn" onClick={() => setScanning(true)}>
              <span className="scanbtn__icon" aria-hidden="true"><ScanLine size={24} /></span>
              <span><strong>Scan QR code</strong><span className="muted small">Camera, or upload a photo of the QR</span></span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          )}
        </>
      )}
    </section>
  );
}
