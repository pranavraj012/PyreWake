import { describe, expect, it } from 'vitest';
import { Moment, Offer, Prompt, offerSpec, OFFER_SLOW } from '../src/game/moment.ts';
import { settings } from '../src/core/settings.ts';

/** Small DOM boundary; the production Prompt owns all countdown and offer behavior. */
class Element {
  className = ''; textContent = ''; dataset: Record<string, string> = {}; style: Record<string, string> = {};
  attrs: Record<string, string> = {}; children: Element[] = []; nodes = new Map<string, Element>();
  classList = { add: (...names: string[]) => names.forEach(n => this.classes.add(n)), remove: (...names: string[]) => names.forEach(n => this.classes.delete(n)), contains: (n: string) => this.classes.has(n), toggle: (n: string, on?: boolean) => { const yes = on ?? !this.classes.has(n); if (yes) this.classes.add(n); else this.classes.delete(n); return yes; } };
  classes = new Set<string>();
  set innerHTML(_html: string) {}
  appendChild(child: Element) { this.children.push(child); }
  querySelector(selector: string): Element { if (!this.nodes.has(selector)) this.nodes.set(selector, new Element()); return this.nodes.get(selector)!; }
  setAttribute(name: string, value: string) { this.attrs[name] = value; }
}
function setup() {
  Object.assign(globalThis, { document: { createElement: () => new Element() } });
  const parent = new Element(), prompt = new Prompt(parent as unknown as HTMLElement);
  return { prompt, el: parent.children[0] };
}
const shot = () => offerSpec({ x: 0, z: 0 }, () => ({ x: 0, y: 2.5, z: -4 }));

describe('cinematic quick-time prompts', () => {
  it('a prompt reused after expiry starts with a full visible timing rule', () => {
    const { prompt, el } = setup(); prompt.show('attack', 'Sever the rope', 2, 'keys'); prompt.step(2);
    prompt.show('attack', 'Sever the rope', 4, 'pad');
    expect(prompt.on).toBe(true); expect(el.querySelector('i').style.transform).toBe('scaleX(1)');
    expect(el.dataset.device).toBe('pad');
  });
  it('an offer removes its prompt as soon as the simulation closes the opportunity', () => {
    const { prompt } = setup(), moment = new Moment();
    const offer = new Offer(moment, shot(), (_reward, secs) => prompt.show('attack', 'Sever the rope', secs, 'keys'));
    offer.step(1, 'rope', 1.4, false); expect(prompt.on).toBe(true);
    offer.step(0.01, null, 0, false); expect(prompt.on).toBe(false); expect(moment.active).toBe(false);
  });
  it('the timer follows remaining simulation time even when a slow frame changes the window', () => {
    const { prompt, el } = setup();
    const offer = new Offer(new Moment(), shot(), (_reward, secs) => prompt.show('attack', 'Sever the rope', secs, 'keys'));
    offer.step(1, 'rope', 2 * OFFER_SLOW, false);
    offer.step(0.01, 'rope', 0.5 * OFFER_SLOW, false);
    expect(el.querySelector('i').style.transform).toBe('scaleX(0.25)');
  });
  it('an untimed ritual does not pretend it has a deadline', () => {
    const { prompt, el } = setup(); prompt.show('attack', 'Set the light', 1e9, 'touch'); prompt.step(80);
    expect(prompt.on).toBe(true); expect(el.dataset.timed).toBe('false');
  });
  it('empty or invalid windows never show a press', () => {
    const { prompt } = setup();
    for (const secs of [0, -1, NaN]) { prompt.show('attack', 'Sever the rope', secs, 'keys'); expect(prompt.on).toBe(false); }
  });
  it('an accepted press stops accepting input immediately and clears without a success on cancellation', () => {
    const { prompt, el } = setup(); prompt.show('attack', 'Sever the rope', 2, 'keys');
    expect(prompt.accept()).toBe(true); expect(prompt.on).toBe(false); expect(prompt.accept()).toBe(false);
    expect(el.dataset.state).toBe('accepted'); prompt.step(0.3); expect(el.classList.contains('accepted')).toBe(false);
    prompt.show('attack', 'Sever the rope', 2, 'keys'); prompt.hide();
    expect(el.dataset.state).toBe('hidden'); expect(el.classList.contains('accepted')).toBe(false); expect(prompt.accept()).toBe(false);
  });
  it('synchronizing a stopped simulation does not spend time in the real-time presentation step', () => {
    const { prompt, el } = setup(); prompt.show('attack', 'Climb her', 3, 'pad');
    prompt.sync(1.5); prompt.step(2); expect(prompt.on).toBe(true); expect(el.querySelector('.qte-time').textContent).toBe('1.5 s');
    prompt.sync(0); expect(prompt.on).toBe(false); expect(el.dataset.state).toBe('expired');
  });
  it('shows current keyboard and pad bindings, and the correct action on touch', () => {
    const { prompt, el } = setup(), old = settings.binds;
    try {
      settings.binds = { keys: { attack: ['KeyH'] }, pad: { attack: ['3'] } };
      prompt.show('attack', 'Sever the rope', 2, 'keys'); expect(el.querySelector('kbd').textContent).toBe('H');
      prompt.show('attack', 'Sever the rope', 2, 'pad'); expect(el.querySelector('kbd').textContent).toBe('Y');
      prompt.show('jump', 'Leap', 2, 'touch'); expect(el.querySelector('kbd').textContent).toBe('Jump'); expect(el.querySelector('small').textContent).toBe('Tap');
    } finally { settings.binds = old; }
  });
  it('reset clears a synchronized prompt without stopping a successor moment', () => {
    const { prompt } = setup(), moment = new Moment();
    const offer = new Offer(moment, shot(), (_reward, secs) => prompt.show('attack', 'Sever the rope', secs, 'keys'));
    offer.step(1, 'rope', 1, false); prompt.accept();
    const successor = { frame: () => 44 }; moment.start(successor); offer.step(0.01, null, 0, true);
    expect(moment.spec).toBe(successor); expect(prompt.on).toBe(false); offer.reset(); expect(offer.active).toBe(false);
  });
  it('a different reward gets its own settled shot before the new prompt', () => {
    const moment = new Moment(), shown: string[] = [], offer = new Offer(moment, shot(), r => { shown.push(r); });
    offer.step(1, 'rope', 2, false); offer.step(0.01, 'ride', 2, false);
    expect(shown).toEqual(['rope']); offer.step(0.9, 'ride', 1.6, false); expect(shown).toEqual(['rope', 'ride']);
  });
});
