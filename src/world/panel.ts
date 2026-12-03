// The world's on-screen bits: the interact prompt (the shared .prompt style, as the fight's prompts use), the reach and vitals,
// a line of words for a fall or a rest, and the black fade for a passage between reaches. DOM only; the rules are elsewhere.
import { label } from '../input/bindings.ts';

export class Panel {
  private prompt: HTMLElement;
  private kbd: HTMLElement;
  private text: HTMLElement;
  private placeName: HTMLElement;
  private healthValue: HTMLElement;
  private flaskValue: HTMLElement;
  private hpBar: HTMLElement;
  private hpFill: HTMLElement;
  private msg: HTMLElement;
  private fadeEl: HTMLElement;
  private msgT = 0;

  constructor(app: HTMLElement) {
    this.prompt = document.createElement('div');
    this.prompt.className = 'prompt white';
    this.kbd = document.createElement('kbd');
    this.text = document.createElement('span');
    this.prompt.append(this.kbd, this.text);
    const status = document.createElement('div');
    status.id = 'world-status';
    status.setAttribute('role', 'group');
    status.setAttribute('aria-label', 'Exploration status');
    status.innerHTML = `
      <p class="world-place"></p>
      <div class="world-vitals">
        <div class="world-health">
          <div class="world-health-label" aria-hidden="true"><span>Health</span><strong></strong></div>
          <div id="world-hp" role="meter" aria-label="Health" aria-valuemin="0"><i></i></div>
        </div>
        <div class="world-flasks"><span>Flasks</span><strong></strong></div>
      </div>`;
    this.placeName = status.querySelector('.world-place')!;
    this.healthValue = status.querySelector('.world-health-label strong')!;
    this.flaskValue = status.querySelector('.world-flasks strong')!;
    this.hpBar = status.querySelector('#world-hp')!;
    this.hpFill = this.hpBar.querySelector('i')!;
    this.msg = document.createElement('div');
    this.msg.id = 'world-msg';
    this.fadeEl = document.createElement('div');
    this.fadeEl.id = 'world-fade';
    app.append(this.prompt, status, this.msg, this.fadeEl);
  }

  /** The prompt shows the actual interaction control for the current input device. */
  setPrompt(verb: string | null, dev: 'keys' | 'pad' | 'touch' = 'keys') {
    if (!verb) { this.prompt.classList.remove('on'); return; }
    this.kbd.textContent = dev === 'touch' ? 'Interact' : label('interact', dev);
    this.text.textContent = verb;
    this.prompt.classList.add('on');
  }

  /** Health, flasks and the reach's name. */
  setStatus(reach: string, hp: number, max: number, flasks: number) {
    const health = Math.max(0, Math.min(hp, max));
    const ratio = max > 0 ? health / max : 0;
    const shown = Math.ceil(health), value = `${shown} / ${max}`, count = String(flasks);
    if (this.placeName.textContent !== reach) this.placeName.textContent = reach;
    if (this.healthValue.textContent !== value) {
      this.healthValue.textContent = value;
      this.hpBar.setAttribute('aria-valuenow', String(shown));
      this.hpBar.setAttribute('aria-valuemax', String(max));
    }
    if (this.flaskValue.textContent !== count) this.flaskValue.textContent = count;
    this.hpFill.style.transform = `scaleX(${ratio})`;
    this.hpBar.classList.toggle('low', ratio < 0.3);
  }

  /** A line in the middle of the screen for a few seconds. */
  say(text: string, secs = 2.6) {
    this.msg.textContent = text;
    this.msg.classList.add('on');
    this.msgT = secs;
  }

  /** Counts the line's time down (call each frame with dt seconds). */
  tick(dt: number) {
    if (this.msgT > 0 && (this.msgT -= dt) <= 0) this.msg.classList.remove('on');
  }

  /** 0 clear, 1 black. */
  fade(a: number) { this.fadeEl.style.opacity = String(Math.max(0, Math.min(1, a))); }
}
