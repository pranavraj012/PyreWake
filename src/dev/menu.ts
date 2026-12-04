import { BOSSES } from '../bosses/index.ts';
import { CAMPAIGN_REGIONS } from '../world/regions/index.ts';
import { devHref } from './routes.ts';
import './menu.css';

function link(label: string, href: string, context?: string): HTMLAnchorElement {
  const el = document.createElement('a');
  el.textContent = label;
  el.href = href;
  if (context) el.setAttribute('aria-label', `${label}, ${context}`);
  return el;
}

export async function mountDevMenu(app: HTMLElement, query: URLSearchParams) {
  if (query.has('music')) {
    const { mountMusicRoom } = await import('./musicRoom.ts');
    mountMusicRoom(app, devHref(query));
    return;
  }
  const menu = document.createElement('main');
  menu.className = 'dev-menu';
  menu.innerHTML = `<div class="dev-shell">
    <header><div><h1>Pyrewake Dev Menu</h1><p>Jump to a campaign location, a boss fight, or a cutscene. Progress in this session is temporary.</p></div></header>
    <section aria-labelledby="dev-world"><h2 id="dev-world">Campaign locations</h2><div class="dev-grid" data-regions></div></section>
    <section aria-labelledby="dev-bosses"><h2 id="dev-bosses">Boss fights and cutscenes</h2><div class="dev-grid" data-bosses></div></section>
    <section aria-labelledby="dev-ending"><h2 id="dev-ending">Campaign ending</h2><div class="dev-links" data-epilogue></div></section>
  </div>`;
  const navigation = document.createElement('nav');
  navigation.className = 'dev-links';
  navigation.append(link('Audition music', devHref(query, { music: 1 })), link('Character viewer', devHref(query, { bench: 'player' })), link('Game title', location.pathname));
  menu.querySelector('header')!.append(navigation);

  function card(name: string, container: string) {
    const el = document.createElement('article');
    el.innerHTML = '<h3></h3><div class="dev-links"></div>';
    el.querySelector('h3')!.textContent = name;
    menu.querySelector(container)!.append(el);
    return el;
  }
  for (const region of CAMPAIGN_REGIONS) {
    const places = card(region.name, '[data-regions]').querySelector('.dev-links')!;
    for (const reach of Object.values(region.reaches)) {
      places.append(link(reach.name, devHref(query, { region: region.id, reach: reach.id })));
    }
  }
  for (const boss of BOSSES) {
    const el = card(boss.id === 'hours' ? `${boss.name} · The Waiting House` : boss.name, '[data-bosses]');
    const scenes = el.querySelector('.dev-links')!;
    scenes.append(link('Fight', devHref(query, { boss: boss.n }), boss.name),
      link('Phase two', devHref(query, { boss: boss.n, round2: 1 }), boss.name));
    const previews = boss.id === 'king' ? [['prologue', 'Prologue']] : [];
    previews.push(['intro', 'Arrival'], ['turn', 'Transformation'], ['ending', 'Ending']);
    for (const [scene, label] of previews) scenes.append(link(label, devHref(query, { boss: boss.n, scene }), boss.name));

    const details = document.createElement('details');
    details.innerHTML = '<summary>Encounter moments</summary><div class="dev-links"></div>';
    const moments = details.querySelector('.dev-links')!;
    for (const moment of boss.moments.filter(name => name !== 'turn' && name !== 'ending')) {
      moments.append(link(moment[0].toUpperCase() + moment.slice(1), devHref(query, { boss: boss.n, moment }), boss.name));
    }
    el.append(details);
  }
  menu.querySelector('[data-epilogue]')!.append(link('Dawn at the Last Pyre and credits', devHref(query, { region: 'hub', arrive: 'ember' })));
  app.append(menu);
  document.body.classList.add('dev-index', 'ready');
}

export function mountDevNav(app: HTMLElement, query: URLSearchParams) {
  const nav = document.createElement('nav');
  nav.className = 'dev-nav';
  nav.setAttribute('aria-label', 'Developer preview');
  nav.append(link('Dev menu', devHref(query)));
  if (query.has('scene') || query.has('moment') || query.get('arrive') === 'ember') {
    nav.append(link('Replay', location.search));
  }
  app.append(nav);
}
