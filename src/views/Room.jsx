import { useCallback, useState } from 'react';
import { useStore } from '../state/store.jsx';
import { Bike, Copy, Link2, Lock, Minus, Plus, QrCode, Receipt, Share2, ShoppingBag, Sparkles, Star, Store, Clock, Trash2, UserPlus, Users, X } from 'lucide-react';
import { Avatar, FoodImage, Money, Notice, RoomQR, useToast, VegMark } from '../components/common.jsx';
import { FirstBiteModal, FirstBitePanel, TastingTag } from '../components/FirstBite.jsx';
import { formatINR, toPaise, unitPricePaise } from '../lib/billing.js';
import { FEE_CONFIG } from '../config/fees.js';

/* ============ Waiting room (group) ============ */
function JoinLinkPanel() {
  const { state, restaurant, joinUrl } = useStore();
  const toast = useToast();
  const { session } = state;
  const live = state.online && !!joinUrl;

  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); toast(`${what} copied`, 'success'); }
    catch { toast(`Copy this ${what.toLowerCase()}: ${text}`, 'info'); }
  };
  const share = async () => {
    const text = `Join my SplitCart room for ${restaurant.name}. Code: ${session.code}`;
    try {
      if (navigator.share) { await navigator.share({ title: 'SplitCart room', text, url: joinUrl || undefined }); return; }
      await copy(joinUrl || session.code, joinUrl ? 'Join link' : 'Room code');
    } catch { /* share sheet dismissed */ }
  };

  return (
    <div className={`roomcode ${live ? 'roomcode--live' : ''}`}>
      <div className="roomcode__qr">
        <RoomQR value={live ? joinUrl : session.code} size={188} label={live ? `QR code: scan with a phone camera to join room ${session.code}` : `QR code containing room code ${session.code}`} />
        <span className="roomcode__caption"><QrCode size={14} aria-hidden="true" /> {live ? 'Scan with your phone camera' : 'Scan to join'}</span>
      </div>
      <div className="roomcode__info">
        <span className="muted small">Room code</span>
        <strong className="roomcode__code" aria-label={`Room code ${session.code.split('').join(' ')}`}>{session.code}</strong>
        <div className="roomcode__btns">
          <button className="btn btn--primary btn--sm" onClick={share}><Share2 size={16} aria-hidden="true" /> Share</button>
          <button className="btn btn--ghost btn--sm" onClick={() => copy(session.code, 'Room code')}><Copy size={16} aria-hidden="true" /> Copy code</button>
          {live && <button className="btn btn--ghost btn--sm" onClick={() => copy(joinUrl, 'Join link')}><Link2 size={16} aria-hidden="true" /> Copy link</button>}
        </div>
        {live ? (
          <p className="roomcode__steps small">
            <strong>Friends on the same Wi-Fi:</strong> open the camera, scan the QR, enter your name, and you're in this room. Everyone's food shows up here live.
          </p>
        ) : (
          <p className="roomcode__steps small">
            <strong>Invite friends:</strong> share the room code or the QR, and everyone's food shows up here in one shared cart.
          </p>
        )}
      </div>
    </div>
  );
}

export function WaitingRoomView() {
  const { state, dispatch, restaurant, creator, isCreator, bills } = useStore();
  const { session, participants } = state;
  const full = participants.length >= FEE_CONFIG.maxParticipants;

  return (
    <section className="grid2">
      <div className="card card--flush">
        <div className="rbanner rbanner--sm">
          <FoodImage src={restaurant.cover} alt={`Food at ${restaurant.name}`} w={900} eager />
          <div className="rbanner__shade" aria-hidden="true" />
          <div className="rbanner__text">
            <p className="sc-badge"><Users size={13} aria-hidden="true" /> SplitCart group order</p>
            <h1>{restaurant.name}</h1>
            <p>{restaurant.cuisine} · <Star size={13} fill="currentColor" aria-hidden="true" /> {restaurant.rating} · {restaurant.eta}</p>
          </div>
        </div>
        <div className="card__pad">
          <JoinLinkPanel />
          <ul className="sc-promise" aria-label="How this room works">
            <li><Store size={15} aria-hidden="true" /> One restaurant</li>
            <li><ShoppingBag size={15} aria-hidden="true" /> Shared cart</li>
            <li><Receipt size={15} aria-hidden="true" /> Own bill each</li>
            <li><Bike size={15} aria-hidden="true" /> One delivery</li>
          </ul>
          {session.locked && <Notice tone="warn">The cart is locked for payment. New people can't join until the creator reopens it.</Notice>}
        </div>
      </div>

      <div className="card">
        <div className="cardhead">
          <h2>People in this room</h2>
          <span className="pill">{participants.length} {participants.length === 1 ? 'person' : 'people'}</span>
        </div>
        <ul className="plist">
          {participants.map((p, i) => {
            const b = bills.perParticipant.find((x) => x.participantId === p.id);
            return (
              <li key={p.id} className={`${p.id === state.activeId ? 'is-active' : ''} plist__row`}>
                <Avatar name={p.name} index={i} creator={p.id === session.creatorId} />
                <span className="plist__name">
                  {p.name}
                  {p.id === session.creatorId && <span className="tag">Creator</span>}
                  {p.demo && <span className="tag tag--demo">Demo friend</span>}
                  {p.id === state.activeId && <span className="tag tag--you">You</span>}
                  <span className="plist__sub muted small">{b?.itemCount ? `${b.itemCount} item${b.itemCount > 1 ? 's' : ''} · ${formatINR(b.itemSubtotal)}` : 'Choosing food…'}</span>
                </span>
                {isCreator && p.id !== session.creatorId && !session.locked && (
                  <button className="iconbtn" onClick={() => dispatch({ type: 'REMOVE_PARTICIPANT', id: p.id })} aria-label={`Remove ${p.name} from room`}><X size={16} /></button>
                )}
              </li>
            );
          })}
        </ul>
        {isCreator && !session.locked && (
          <button className="btn btn--ghost btn--block demo-btn" onClick={() => dispatch({ type: 'ADD_DEMO_FRIEND' })} disabled={full}>
            <UserPlus size={18} aria-hidden="true" /> Add a demo friend
            <span className="muted small">joins, picks food and pays automatically</span>
          </button>
        )}
        <p className="muted small">Created by <strong>{creator?.name}</strong>. Only the creator can lock the cart and place the final order.</p>
        <button className="btn btn--primary btn--block btn--lg" onClick={() => dispatch({ type: 'NAVIGATE', view: 'menu' })}>{bills.perParticipant.find((b) => b.participantId === state.activeId)?.itemCount ? 'Add more food' : 'Start adding food'}</button>
      </div>
    </section>
  );
}

/* ============ Menu (shared by solo + group) ============ */
function MenuItemCard({ item, restaurant, locked, myQty, hasTasting, onMealAdded }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const needsConfig = !!(item.choice || item.addons?.length);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState(item.choice?.options[0] || null);
  const [addons, setAddons] = useState([]);

  const add = (opts = {}) => {
    dispatch({ type: 'ADD_ITEM', itemId: item.id, choice: opts.choice ?? null, addons: opts.addons ?? [] });
    toast(`Added ${item.name}`, 'success');
    setOpen(false);
    onMealAdded?.(item);
  };

  return (
    <li className="mitem">
      <div className="mitem__body">
        <div className="mitem__title"><VegMark veg={item.veg} /><h3>{item.name}</h3></div>
        <Money paise={toPaise(item.price)} className="mitem__price" />
        <p className="muted small">{item.desc}</p>
        {needsConfig && <p className="mitem__custom">Customisable</p>}
        {hasTasting && <p className="mitem__fb"><Sparkles size={12} aria-hidden="true" /> FirstBite tasting available with a meal</p>}
      </div>
      <div className="mitem__side">
        <span className="mitem__media">
          <FoodImage src={item.img} alt={item.name} className="mitem__img" w={320} />
          {hasTasting && <span className="mitem__ribbon"><Sparkles size={11} aria-hidden="true" /> Tasting</span>}
        </span>
        <button className="btn btn--add" disabled={locked} aria-expanded={needsConfig ? open : undefined}
          onClick={() => (needsConfig ? setOpen((o) => !o) : add())}>
          {myQty > 0 ? `ADD · ${myQty} in cart` : 'ADD'}
        </button>
      </div>
      {open && (
        <div className="customize" role="group" aria-label={`Customise ${item.name}`}>
          {item.choice && (
            <fieldset>
              <legend>{item.choice.label}</legend>
              <div className="chips">
                {item.choice.options.map((o) => (
                  <label key={o} className={`chip ${choice === o ? 'is-on' : ''}`}>
                    <input type="radio" name={`${item.id}-choice`} checked={choice === o} onChange={() => setChoice(o)} />{o}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {item.addons?.length > 0 && (
            <fieldset>
              <legend>Add-ons</legend>
              <div className="chips">
                {item.addons.map((a) => (
                  <label key={a.id} className={`chip ${addons.includes(a.id) ? 'is-on' : ''}`}>
                    <input type="checkbox" checked={addons.includes(a.id)}
                      onChange={(e) => setAddons((s) => (e.target.checked ? [...s, a.id] : s.filter((x) => x !== a.id)))} />
                    {a.name} +₹{a.price}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="customize__foot">
            <button className="linkbtn" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn--primary" onClick={() => add({ choice, addons })}>Add for {formatINR(unitPricePaise(item, addons))}</button>
          </div>
        </div>
      )}
    </li>
  );
}

/** Active participant's own lines (meals then tastings) with controls. Used on the menu and in the cart. */
function OwnLines({ bill, editable }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const meals = bill.lines.filter((l) => l.kind !== 'tasting');
  const tastings = bill.lines.filter((l) => l.kind === 'tasting');
  return (
    <ul className="clines">
      {[...meals, ...tastings].map((l) => <CartLine key={l.lineId} line={l} editable={editable} ownerName={bill.name}
        onRemove={() => { dispatch({ type: 'REMOVE_LINE', lineId: l.lineId }); toast(`Removed ${l.item?.name}${l.kind === 'tasting' ? ' tasting' : ''}`, 'info'); }} />)}
    </ul>
  );
}

function CartLine({ line: l, editable, ownerName, onRemove }) {
  const { dispatch } = useStore();
  const tasting = l.kind === 'tasting';
  const addonNames = (l.item?.addons || []).filter((a) => (l.addons || []).includes(a.id)).map((a) => a.name);
  const custom = [l.choice, ...addonNames].filter(Boolean).join(' · ');
  return (
    <li className={tasting ? 'is-tasting' : ''}>
      <FoodImage src={l.item?.img} alt="" className="clines__img" w={120} />
      <div className="clines__info">
        <span className="clines__name"><VegMark veg={l.item?.veg} /> {l.item?.name}</span>
        {tasting && <span className="small"><TastingTag /> {l.item?.portion}</span>}
        {custom && <span className="muted small">{custom}</span>}
        <span className="muted small">{formatINR(l.unitPaise)} each</span>
      </div>
      {editable && !tasting ? (
        <div className="qty" role="group" aria-label={`Quantity of ${l.item?.name}`}>
          <button onClick={() => dispatch({ type: 'SET_QTY', lineId: l.lineId, qty: l.qty - 1 })} aria-label={l.qty === 1 ? `Remove ${l.item?.name}` : `Decrease ${l.item?.name}`}><Minus size={14} strokeWidth={3} /></button>
          <span aria-live="polite">{l.qty}</span>
          <button onClick={() => dispatch({ type: 'SET_QTY', lineId: l.lineId, qty: l.qty + 1 })} disabled={l.qty >= 20} aria-label={`Increase ${l.item?.name}`}><Plus size={14} strokeWidth={3} /></button>
        </div>
      ) : (
        <span className="qty qty--ro" title={editable ? 'One tasting per person' : `Only ${ownerName} can change this`}>× {l.qty}</span>
      )}
      <Money paise={l.linePaise} className="clines__total" />
      {editable ? <button className="iconbtn" onClick={onRemove} aria-label={`Remove ${l.item?.name}${tasting ? ' tasting' : ''}`}><Trash2 size={16} /></button> : <span className="iconbtn-spacer" aria-hidden="true" />}
    </li>
  );
}

export function MenuView() {
  const { state, dispatch, restaurant, active, bills, isGroup } = useStore();
  const [vegOnly, setVegOnly] = useState(false);
  const locked = state.session.locked;
  const myBill = bills.perParticipant.find((b) => b.participantId === state.activeId);
  const myQty = (itemId) => state.cart.filter((l) => l.ownerId === state.activeId && l.kind !== 'tasting' && l.itemId === itemId).reduce((s, l) => s + l.qty, 0);
  const tastingDishes = new Set((restaurant.firstBite || []).filter((t) => t.available > 0).map((t) => t.dishId));
  const items = restaurant.menu.filter((m) => !vegOnly || m.veg);
  const offersFirstBite = (restaurant.firstBite || []).some((t) => t.available > 0);
  const myTastings = state.cart.filter((l) => l.ownerId === state.activeId && l.kind === 'tasting').length;
  const [fb, setFb] = useState({ open: false, meal: null });
  const closeFb = useCallback(() => setFb({ open: false, meal: null }), []);

  // FirstBite pop-up: offered once per order, right after the first meal is added (never auto-adds anything).
  const onMealAdded = (item) => {
    if (!offersFirstBite || state.fbPromptSeen || myTastings > 0) return;
    dispatch({ type: 'FB_PROMPT_SEEN' });
    setTimeout(() => setFb({ open: true, meal: item.name }), 350);
  };

  return (
    <section>
      <FirstBiteModal open={fb.open} onClose={closeFb} mealName={fb.meal} />
      <div className="rbanner">
        <FoodImage src={restaurant.cover} alt={`Food at ${restaurant.name}`} w={1200} eager />
        <div className="rbanner__shade" aria-hidden="true" />
        <div className="rbanner__text">
          {isGroup ? <p className="sc-badge"><Users size={13} aria-hidden="true" /> SplitCart group menu · {state.session.code}</p> : <p className="eyebrow eyebrow--light">{restaurant.cuisine}</p>}
          <h1>{restaurant.name}</h1>
          <p className="rbanner__meta"><span className="rating rating--light"><Star size={12} fill="currentColor" aria-hidden="true" /> {restaurant.rating}</span> <Clock size={14} aria-hidden="true" /> {restaurant.eta}{offersFirstBite && <span className="fbtag fbtag--light"><Sparkles size={11} aria-hidden="true" /> FirstBite tastings</span>}</p>
        </div>
      </div>
      <div className="menutools">
        <p className="muted">
          {isGroup
            ? <>Adding to <strong>your</strong> part of the shared cart. Everyone in the room orders from this menu on their own phone.</>
            : <>Add a meal, then choose an optional FirstBite tasting. {!locked && <button className="linkbtn" onClick={() => dispatch({ type: 'NAVIGATE', view: 'restaurants' })}>Change restaurant</button>}</>}
        </p>
        <label className="toggle"><input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} /> <span className="vegmark vegmark--veg" aria-hidden="true" /> Veg only</label>
      </div>
      {locked && <Notice tone="warn">{isGroup ? 'The cart is locked while people pay, so items can’t be added right now.' : 'You’re at checkout. Edit your order from the checkout screen to make changes.'}</Notice>}

      <div className="menulayout">
        <ul className="menu">
          {items.map((item) => <MenuItemCard key={item.id} item={item} restaurant={restaurant} locked={locked} myQty={myQty(item.id)} hasTasting={tastingDishes.has(item.id)} onMealAdded={onMealAdded} />)}
        </ul>
        <aside className="selection card" aria-label="Your selection">
          <h2>Your selection{isGroup && <span className="muted small"> · {active?.name}</span>}</h2>
          {!myBill || myBill.lines.length === 0 ? (
            <div className="selection__empty">
              <ShoppingBag size={26} aria-hidden="true" />
              <p className="muted small">Nothing added yet. Add a meal from the menu and any FirstBite tasting options will appear here.</p>
            </div>
          ) : (
            <>
              <OwnLines bill={myBill} editable={!locked} />
              <div className="selection__total"><span>Items</span><Money paise={myBill.itemSubtotal} /></div>
            </>
          )}
          <FirstBitePanel compact />
          {offersFirstBite && myBill?.mealCount > 0 && !locked && (
            <button className="btn btn--fbghost btn--block" onClick={() => setFb({ open: true, meal: null })}><Sparkles size={16} aria-hidden="true" /> {myTastings ? 'Change FirstBite tastings' : 'Explore FirstBite tastings'}</button>
          )}
          {myBill?.lines.length > 0 && (
            <button className="btn btn--primary btn--block" onClick={() => dispatch({ type: 'NAVIGATE', view: 'cart' })}>
              {isGroup ? 'View group cart' : 'Review cart'}
            </button>
          )}
        </aside>
      </div>
      {bills.group.itemCount > 0 && (
        <div className={`cartbar ${isGroup ? '' : 'cartbar--solo'}`}>
          <span><strong>{bills.group.itemCount} item{bills.group.itemCount > 1 ? 's' : ''}</strong> {isGroup ? 'in group cart' : 'in your cart'} · {formatINR(bills.group.itemSubtotal)}</span>
          <button className="btn btn--light" onClick={() => dispatch({ type: 'NAVIGATE', view: 'cart' })}>{isGroup ? 'View group cart' : 'Review cart'}</button>
        </div>
      )}
    </section>
  );
}

/* ============ Cart: solo cart or live group cart ============ */
export function CartView() {
  const { state, dispatch, restaurant, bills, isGroup, isCreator, noMealParticipants } = useStore();
  const locked = state.session.locked;
  const { group } = bills;

  return (
    <section>
      <div className="pagehead">
        <div>
          <p className="eyebrow">{isGroup ? 'Live group cart' : 'Your cart'} · {restaurant.name}</p>
          <h1>{isGroup ? 'Everyone’s order' : 'Review your order'}</h1>
        </div>
        <div className="stats" aria-label="Cart summary">
          {isGroup && <span><strong>{state.participants.length}</strong> people</span>}
          <span><strong>{group.itemCount}</strong> items</span>
          <span><strong>{formatINR(group.total)}</strong> {isGroup ? 'group total' : 'total'}</span>
        </div>
      </div>

      {group.itemCount === 0 ? (
        <div className="empty">
          <span className="empty__icon" aria-hidden="true"><ShoppingBag size={30} /></span>
          <h2>{isGroup ? 'The group cart is empty' : 'Your cart is empty'}</h2>
          <p className="muted">Add a regular meal from the menu.{isGroup ? ' Each person’s items appear here under their name.' : ''}</p>
          <button className="btn btn--primary" onClick={() => dispatch({ type: 'NAVIGATE', view: 'menu' })}>Browse menu</button>
        </div>
      ) : (
        <div className="cartgroups">
          {bills.perParticipant.map((b, i) => {
            const mine = b.participantId === state.activeId;
            return (
              <article key={b.participantId} className={`cgroup ${mine && isGroup ? 'is-mine' : ''}`} aria-label={`${b.name}'s items`}>
                {isGroup && (
                  <header className="cgroup__head">
                    <Avatar name={b.name} index={i} size={32} creator={b.participantId === state.session.creatorId} />
                    <h2>{b.name}{mine && <span className="tag tag--you">You</span>}</h2>
                    <Money paise={b.itemSubtotal} className="cgroup__sub" />
                  </header>
                )}
                {b.lines.length === 0 ? (
                  <p className="muted small cgroup__empty">No items yet.{mine && <> <button className="linkbtn" onClick={() => dispatch({ type: 'NAVIGATE', view: 'menu' })}>Add from menu</button></>}</p>
                ) : (
                  <OwnLines bill={b} editable={mine && !locked} />
                )}
                {mine && !locked && <FirstBitePanel />}
                {!mine && b.lines.length > 0 && !locked && <p className="cgroup__lock small"><Lock size={13} aria-hidden="true" /> Only {b.name} can edit these items.</p>}
              </article>
            );
          })}
        </div>
      )}

      {group.itemCount > 0 && (
        <div className="cartfoot card">
          <div className="cartfoot__row"><span>Regular meals</span><Money paise={group.itemSubtotal - group.tastingSubtotal} /></div>
          {group.tastingSubtotal > 0 && <div className="cartfoot__row"><span>FirstBite tastings</span><Money paise={group.tastingSubtotal} /></div>}
          <div className="cartfoot__row"><span>Taxes ({Math.round(FEE_CONFIG.taxRate * 100)}%, illustrative)</span><Money paise={group.tax} /></div>
          <div className="cartfoot__row"><span>Delivery fee {isGroup && '(charged once)'}</span><Money paise={group.delivery} /></div>
          <div className="cartfoot__row"><span>Platform fee {isGroup && '(charged once)'}</span><Money paise={group.platform} /></div>
          <div className="cartfoot__row cartfoot__total"><span>{isGroup ? 'Group total' : 'To pay'}</span><Money paise={group.total} /></div>
          {isGroup && noMealParticipants.length > 0 && (
            <Notice tone="warn">
              {noMealParticipants.map((p) => p.name).join(', ')} {noMealParticipants.length === 1 ? 'has' : 'have'} no regular meal yet. Everyone in the room needs one{isCreator ? ', or you can remove them on the Room screen.' : '.'}
            </Notice>
          )}
          <div className="cartfoot__actions">
            <button className="btn btn--ghost" onClick={() => dispatch({ type: 'NAVIGATE', view: 'menu' })} disabled={locked}>Add more</button>
            {isGroup ? (
              <button className="btn btn--primary" onClick={() => dispatch({ type: 'NAVIGATE', view: 'bills' })}>See individual bills</button>
            ) : locked ? (
              <button className="btn btn--primary" onClick={() => dispatch({ type: 'NAVIGATE', view: 'checkout' })}>Back to checkout</button>
            ) : (
              <button className="btn btn--primary" onClick={() => dispatch({ type: 'LOCK_CART' })}>Proceed to checkout</button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
