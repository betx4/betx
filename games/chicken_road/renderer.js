import { DIFFS } from './engine.js';

export function createRenderer({ stageEl, wrapEl, lanesEl, chickenEl }) {
  function renderLanes(state) {
    const mults = DIFFS[state.diff].mults;
    lanesEl.querySelectorAll('.lane').forEach(n => n.remove());

    mults.forEach((m, i) => {
      const lane = document.createElement('div');
      const isEgg = i === mults.length - 1;
      lane.className = 'lane'
        + (isEgg ? ' egg' : '')
        + (state.step > i ? ' passed' : '')
        + (state.inRound && state.step === i ? ' current' : '')
        + (state.burnedLane === i ? ' burned' : '');
      lane.innerHTML = `
        <div class="medallion">${isEgg ? '🥚 ' : ''}${m.toFixed(2)}x</div>
        <div class="flame"></div>
        <div class="grate"></div>
      `;
      lanesEl.appendChild(lane);
    });

    const targetX = 24 + Math.min(state.step, mults.length - 1) * 116;
    chickenEl.style.left = targetX + 'px';
    chickenEl.classList.toggle('burned', state.burnedLane >= 0);
  }

  function panToStep(idx) {
    const target = Math.max(0, idx * 116 - wrapEl.clientWidth * 0.35);
    wrapEl.scrollTo({ left: target, behavior: 'smooth' });
  }

  function animateHop() {
    chickenEl.classList.remove('hop', 'flap', 'land', 'celebrate');
    void chickenEl.offsetWidth;
    chickenEl.classList.add('hop', 'flap');
    setTimeout(() => {
      chickenEl.classList.remove('hop', 'flap');
      chickenEl.classList.add('land');
    }, 260);
  }

  function animateCelebrate() {
    chickenEl.classList.remove('hop', 'flap', 'land');
    chickenEl.classList.add('celebrate');
  }

  function shakeStage() {
    stageEl.classList.remove('shake');
    void stageEl.offsetWidth;
    stageEl.classList.add('shake');
  }

  function spawnPopup(text, laneIndex, isLoss = false) {
    const pop = document.createElement('div');
    pop.className = 'float-pop' + (isLoss ? ' loss' : '');
    pop.textContent = text;
    pop.style.left = (56 + Math.max(0, laneIndex) * 116) + 'px';
    lanesEl.appendChild(pop);
    setTimeout(() => pop.remove(), 900);
  }

  function spawnSparks(laneIndex) {
    const originX = 56 + Math.max(0, laneIndex) * 116;
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('span');
      const angle = (-Math.PI * 0.92) + Math.random() * (Math.PI * 0.84);
      const dist = 28 + Math.random() * 48;
      s.className = 'spark';
      s.style.left = originX + 'px';
      s.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
      lanesEl.appendChild(s);
      setTimeout(() => s.remove(), 620);
    }
  }

  return { renderLanes, panToStep, animateHop, animateCelebrate, shakeStage, spawnPopup, spawnSparks };
}
