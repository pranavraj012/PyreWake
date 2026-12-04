import colossus from '../../assets/music/blackmoor-colossus-loop.ogg?url';
import battle from '../../assets/music/the-final-battle.ogg?url';
import legno from '../../assets/music/col-legno.mp3?url';
import cathedral from '../../assets/music/cathedral.mp3?url';
import forest from '../../assets/music/cathedral-in-the-forest.ogg?url';
import city from '../../assets/music/empty-city.ogg?url';

const tracks = [
  { title: 'Colossal Boss Battle Theme', artist: 'Matthew Pablo', placement: 'The First Ember · Phase two', file: colossus, source: 'colossal-boss-battle-theme' },
  { title: 'The Final Battle', artist: 'skrjablin', placement: 'The Unburned · Boss fight', file: battle, source: 'the-final-battle' },
  { title: 'Col Legno', artist: 'Jan Schupke (Vehicle)', placement: 'The Hanged King · Transformation', file: legno, source: 'col-legno' },
  { title: 'Cathedral', artist: 'Umplix', placement: 'The Waiting House · Cutscene', file: cathedral, source: 'cathedral-0' },
  { title: 'Cathedral in the Forest', artist: 'congusbongus', placement: 'Hill Road · Exploration', file: forest, source: 'cathedral-in-the-forest-ambient-loop' },
  { title: 'EmptyCity', artist: 'yd', placement: 'Burning Street · Exploration', file: city, source: 'emptycity-background-music' },
];

export function mountMusicRoom(app: HTMLElement, menuUrl: string) {
  const room = document.createElement('main');
  room.className = 'dev-menu';
  room.innerHTML = `<div class="dev-shell">
    <header><div><h1>Music auditions</h1><p>Select a track to hear it. The locations below are suggested placements.</p></div><a data-menu>Dev menu</a></header>
    <div class="dev-auditions">
      <ul aria-label="Audition tracks"></ul>
      <section class="dev-player" aria-labelledby="audition-title">
        <h2 id="audition-title"></h2><p data-artist></p>
        <audio controls preload="none" aria-label="Music audition player"></audio>
        <label><input type="checkbox"> Loop track</label>
        <p role="status"></p>
        <div class="dev-credits"><a data-source>Source recording</a> · <a data-license></a><p data-edits></p></div>
      </section>
    </div></div>`;
  room.querySelector<HTMLAnchorElement>('[data-menu]')!.href = menuUrl;
  const audio = room.querySelector('audio')!;
  const status = room.querySelector('[role=status]')!;
  const buttons = tracks.map((track, index) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    const name = document.createElement('strong');
    name.textContent = track.title;
    const placement = document.createElement('span');
    placement.textContent = track.placement;
    button.append(name, placement);
    button.addEventListener('click', () => {
      select(index);
      void audio.play().catch((error: DOMException) => {
        if (error.name !== 'AbortError') status.textContent = 'Playback could not start. Try the audio controls.';
      });
    });
    item.append(button);
    room.querySelector('ul')!.append(item);
    return button;
  });

  function select(index: number) {
    const track = tracks[index], credited = track.file === colossus;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    if (audio.getAttribute('src') !== track.file) audio.setAttribute('src', track.file);
    status.textContent = '';
    room.querySelector('h2')!.textContent = track.title;
    room.querySelector('[data-artist]')!.textContent = track.artist;
    room.querySelector<HTMLAnchorElement>('[data-source]')!.href = 'https://opengameart.org/content/' + track.source;
    const license = room.querySelector<HTMLAnchorElement>('[data-license]')!;
    license.href = credited ? 'https://creativecommons.org/licenses/by/3.0/' : 'https://creativecommons.org/publicdomain/zero/1.0/';
    license.textContent = credited ? 'CC BY 3.0' : 'CC0 1.0';
    const edits = room.querySelector<HTMLElement>('[data-edits]')!;
    edits.replaceChildren();
    if (credited) {
      const author = document.createElement('a');
      author.href = 'https://www.matthewpablo.com/';
      author.textContent = 'Matthew Pablo';
      edits.append('“Blackmoor Colossus” vocal loop by ', author, '. Level adjusted and encoded to Ogg Vorbis.');
    }
  }
  room.querySelector('input')!.onchange = event => { audio.loop = (event.currentTarget as HTMLInputElement).checked; };
  audio.addEventListener('error', () => { status.textContent = 'The audio file could not be loaded.'; });
  select(0);
  app.append(room);
  document.body.classList.add('dev-index', 'ready');
}
