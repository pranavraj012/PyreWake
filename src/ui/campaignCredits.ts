import './campaignCredits.css';

/** Credits are a dismissible epilogue. The caller owns campaign progress and the surrounding game state. */
export function openCampaignCredits(onClose?: () => void): HTMLDialogElement {
  const open = document.querySelector<HTMLDialogElement>('#campaign-credits[open]');
  if (open) return open;

  const dialog = document.createElement('dialog');
  dialog.id = 'campaign-credits';
  dialog.className = 'campaign-credits';
  dialog.setAttribute('aria-labelledby', 'campaign-credits-title');
  dialog.innerHTML = `
    <article>
      <header>
        <p>PYREWAKE</p>
        <h1 id="campaign-credits-title">Credits</h1>
      </header>
      <div class="campaign-credits-scroll" role="region" aria-label="Contributors" tabindex="0">
        <section>
          <h2>Music</h2>
          <dl>
            <dt>Juhani Junkala (SubspaceAudio)</dt>
            <dd>Epic Boss Battle, Army Approaching, Whispers From Beyond, Catacombs, Where Time Stands Still, Ancient Evil Awakens, Apocalypse, Sneaking Around, Home Town</dd>
            <dt>cesisco</dt><dd>Fantasy Choir 1 and 3</dd>
            <dt>Emma_MA</dt><dd>Determined Pursuit</dd>
            <dt>cynicmusic</dt><dd>Sinister Boss Appears!, Epic Endgame Cinematic</dd>
            <dt>nene</dt><dd>Evil Approach, Fall of Nightmares</dd>
            <dt>Helena Kesti and Matias Lindgren</dt><dd>Voices in Fall of Nightmares</dd>
            <dt>Wolfgang_</dt><dd>Battle Theme</dd>
          </dl>
        </section>
        <section>
          <h2>Sound recordings</h2>
          <p>rubberduck, artisticdude, StarNinjas, Vehicle, AntumDeluge, trazzz123, pauliuw, Ogrebane, Darsycho, Julien Matthey (submitted by diligentcircle) and qubodup</p>
          <p>Sunset Editorial and Red libraries, USC School of Cinematic Arts. Digitised by Craig Smith.</p>
        </section>
        <section>
          <h2>Textures and engine</h2>
          <p>ambientCG texture scans and three.js</p>
          <p>The campaign soundtrack, sound recordings and texture scans use CC0 1.0. three.js uses the MIT License.</p>
        </section>
      </div>
      <footer><form method="dialog"><button autofocus>Return to the Last Pyre</button></form></footer>
    </article>`;
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  }, { once: true });
  (document.fullscreenElement ?? document.body).append(dialog);
  dialog.showModal();
  return dialog;
}
