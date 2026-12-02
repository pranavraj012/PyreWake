// The world's on-screen bits: the interact prompt (the shared .prompt style, as the fight's prompts use), a line of health and flasks,
// a line of words for a fall or a rest, and the black fade for a passage between reaches. DOM only; the rules are elsewhere.
import { label } from '../input/bindings.ts';

export class Panel {
  private prompt: HTMLElement;
  private kbd: HTMLElement;
  private text: HTMLElement;
  private status: HTMLElement;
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
    this.status = document.createElement('div');
    this.status.id = 'world-status';
    this.hpBar = document.createElement('div'); this.hpBar.id = 'world-hp'; this.hpFill = document.createElement('i'); this.hpBar.append(this.hpFill);
    this.msg = document.createElement('div');
    this.msg.id = 'world-msg';
    this.fadeEl = document.createElement('div');
    this.fadeEl.id = 'world-fade';
    app.append(this.prompt, this.status, this.hpBar, this.msg, this.fadeEl);
  }

  /** The prompt for the thing in reach: its verb, and the key for it (`dev` picks the keyboard or pad name). */
  setPrompt(verb: string | null, dev: 'keys' | 'pad' = 'keys') {
    if (!verb) { this.prompt.classList.remove('on'); return; }
    this.kbd.textContent = label('interact', dev);
    this.text.textContent = verb;
    this.prompt.classList.add('on');
  }

  /** Health, flasks and the reach's name. */
  setStatus(reach: string, hp: number, max: number, flasks: number) {
    this.status.textContent = `${reach}   ${Math.ceil(Math.max(0, hp))} / ${max}   flasks ${flasks}`;
    this.hpFill.style.width = `${Math.max(0, Math.min(100, hp / max * 100))}%`;
    this.hpBar.classList.toggle('low', hp / max < 0.3);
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
