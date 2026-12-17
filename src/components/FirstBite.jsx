import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { FIRSTBITE_CONFIG } from '../config/fees.js';
import { getTasting } from '../data/restaurants.js';
import { tastingOptionsFor } from '../lib/firstbite.js';
import { formatINR, toPaise } from '../lib/billing.js';
import { Check, Plus, Sparkles, X } from 'lucide-react';
import { FoodImage, VegMark, useToast } from './common.jsx';

export const TastingTag = () => <span className="fbtag"><Sparkles size={10} aria-hidden="true" /> FirstBite · tasting portion</span>;

/**
 * Contextual, optional tasting choices for the ACTIVE participant.
 * Renders nothing until that participant has a regular meal from this restaurant.
 */
export function FirstBitePanel({ compact = false }) {
  const { state, dispatch, restaurant, active, isGroup } = useStore();
  const toast = useToast();
  const [skipped, setSkipped] = useState(false);
  const locked = state.session?.locked;

  const options = tastingOptionsFor({
    restaurant,
    cart: state.cart,
    ownerId: state.activeId,
    resolveTasting: (id) => getTasting(restaurant, id),
    config: FIRSTBITE_CONFIG,
  });
  if (options.length === 0) return null;

  const addedCount = options.filter((o) => o.status === 'added').length;
  const who = isGroup ? `${active?.name}’s` : 'your';

  if (skipped && addedCount === 0) {
    return (
      <div className="fbpanel fbpanel--collapsed">
        <span><Sparkles size={14} aria-hidden="true" /> FirstBite tastings skipped.</span>
        <button className="linkbtn" onClick={() => setSkipped(false)}>Show tasting options</button>
      </div>
    );
  }

  return (
    <section className={`fbpanel ${compact ? 'fbpanel--compact' : ''}`} aria-labelledby={`fb-title-${state.activeId}`}>
      <header className="fbpanel__head">
        <div>
          <h3 id={`fb-title-${state.activeId}`}><span className="fbpanel__mark" aria-hidden="true"><Sparkles size={16} /></span> FirstBite: add a tasting? <span className="optional">Optional</span></h3>
          <p className="muted small">
            Small tasting portions {restaurant.name} offers alongside {who} meal. Not full servings, not a discount. Added to {who} bill only if you choose.
          </p>
        </div>
        {addedCount === 0 && !locked && <button className="linkbtn" onClick={() => setSkipped(true)}>No thanks</button>}
      </header>
      <TastingList options={options} locked={locked} />
      <p className="fbpanel__note small muted">Illustrative mock portions, prices and stock. Limit {FIRSTBITE_CONFIG.maxPerPersonPerTasting} of each tasting per person.</p>
    </section>
  );
}

/** The tasting cards: add / remove, with portion, price and live stock. */
export function TastingList({ options, locked, large = false }) {
  const { dispatch, restaurant } = useStore();
  const toast = useToast();
  return (
    <ul className={`fblist ${large ? 'fblist--large' : ''}`}>
      {options.map((o) => {
        const unavailable = o.status === 'soldout' || o.status === 'limit';
        const low = o.remaining <= FIRSTBITE_CONFIG.lowStockThreshold;
        const stock = o.status === 'soldout' ? 'Sold out' : o.status === 'limit' ? 'All claimed by your group' : low ? `Only ${o.remaining} left` : `${o.remaining} available`;
        return (
          <li key={o.id} className={`fbitem ${o.status === 'added' ? 'is-added' : ''} ${unavailable ? 'is-unavailable' : ''}`}>
            <FoodImage src={o.img} alt={`${o.name} tasting portion`} className="fbitem__img" w={large ? 320 : 160} />
            <div className="fbitem__body">
              <span className="fbitem__name"><VegMark veg={o.veg} /> {o.name}</span>
              <span className="small"><strong>{o.portion}</strong> · tasting portion</span>
              <span className="small muted">
                <strong className="fbitem__price">{formatINR(toPaise(o.price))}</strong>
                {o.fullPrice ? <> · full dish {formatINR(toPaise(o.fullPrice))}</> : null}
                {' · '}<span className={unavailable ? 'stock stock--out' : low ? 'stock stock--low' : 'stock'}>{o.status === 'added' ? 'Added' : stock}</span>
              </span>
            </div>
            {o.status === 'added' ? (
              <button className="btn btn--fb is-added" disabled={locked}
                onClick={() => { dispatch({ type: 'REMOVE_TASTING', tastingId: o.id }); toast(`Removed ${o.name} tasting`, 'info'); }}
                aria-label={`Remove ${o.name} tasting`}><Check size={14} strokeWidth={3} aria-hidden="true" /> Added · Remove</button>
            ) : unavailable ? (
              <span className="btn btn--fb is-disabled" aria-disabled="true">{o.status === 'soldout' ? 'Sold out' : 'Unavailable'}</span>
            ) : (
              <button className="btn btn--fb" disabled={locked}
                onClick={() => { dispatch({ type: 'ADD_TASTING', tastingId: o.id }); toast(`Added ${o.name} tasting from ${restaurant.name}`, 'success'); }}
                aria-label={`Add ${o.name} tasting portion for ${formatINR(toPaise(o.price))}`}><Plus size={14} strokeWidth={3} aria-hidden="true" /> Add tasting</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Pop-up offered right after a meal is added: optional FirstBite tastings, never added automatically. */
export function FirstBiteModal({ open, onClose, mealName }) {
  const { state, restaurant } = useStore();
  const dialogRef = useRef(null);
  const options = open ? tastingOptionsFor({
    restaurant, cart: state.cart, ownerId: state.activeId,
    resolveTasting: (id) => getTasting(restaurant, id), config: FIRSTBITE_CONFIG,
  }) : [];
  const added = options.filter((o) => o.status === 'added');
  const addedTotal = added.reduce((s, o) => s + toPaise(o.price), 0);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && dialogRef.current) {
        const f = [...dialogRef.current.querySelectorAll('button:not([disabled]), [href], input')];
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    setTimeout(() => dialogRef.current?.querySelector('.fbmodal__close')?.focus(), 30);
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('modal-open'); prevFocus?.focus?.(); };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fbmodal" role="dialog" aria-modal="true" aria-labelledby="fbmodal-title" ref={dialogRef}>
        <div className="fbmodal__hero">
          <button className="fbmodal__close iconbtn" onClick={onClose} aria-label="Close FirstBite"><X size={20} /></button>
          <span className="fbmodal__badge"><Sparkles size={14} aria-hidden="true" /> FirstBite</span>
          <h2 id="fbmodal-title">Taste something new with your meal?</h2>
          <p>{mealName ? <><strong>{mealName}</strong> is in your cart. </> : null}{restaurant.name} offers small tasting portions you can add alongside it. Optional, and only if you choose.</p>
        </div>
        <div className="fbmodal__body">
          {options.length === 0 ? (
            <p className="muted center fbmodal__wait">Loading tasting options…</p>
          ) : (
            <TastingList options={options} locked={state.session?.locked} large />
          )}
          <p className="fbpanel__note small muted">Tasting portions, not full servings, and not a discount. Illustrative prices and stock. Limit {FIRSTBITE_CONFIG.maxPerPersonPerTasting} of each per person.</p>
        </div>
        <div className="fbmodal__foot">
          <button className="btn btn--ghost" onClick={onClose}>{added.length ? 'Close' : 'No thanks'}</button>
          <button className="btn btn--fbsolid" onClick={onClose} disabled={!added.length}>
            {added.length ? <>Continue with {added.length} tasting{added.length > 1 ? 's' : ''} · {formatINR(addedTotal)}</> : 'Pick a tasting to add'}
          </button>
        </div>
      </div>
    </div>
  );
}
