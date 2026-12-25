const Sfx = (() => {
  const last = {};
  return name => {
    const now = performance.now();
    if (now - (last[name] || 0) < 90) return;
    last[name] = now;
    new Audio(`../Audio/${name}.wav`).play().catch(() => {});
  };
})();

const SurpriseBgm = (() => {
  let audio = null;
  let active = false;
  let playsLeft = 0;
  let timer = 0;
  let playing = false;

  function stop() {
    active = false;
    playsLeft = 0;
    timer = 0;
    playing = false;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
  }

  function startAttempt() {
    stop();
    active = true;
    playsLeft = 1; // once per gameplay attempt
    timer = 3.0 + Math.random() * 4.0;
    if (!audio) {
      audio = new Audio('../Audio/gameplay_surprise_bgm.mp3');
      audio.addEventListener('ended', () => {
        playing = false;
      });
      audio.addEventListener('error', () => {
        playing = false;
      });
    }
  }

  function step(dtSec) {
    if (!active || playing || playsLeft <= 0) return;
    timer -= dtSec;
    if (timer > 0) return;
    playsLeft = 0;
    playing = true;
    audio.currentTime = 0;
    audio.play().catch(() => {
      playing = false;
    });
  }

  return { startAttempt, stop, step };
})();