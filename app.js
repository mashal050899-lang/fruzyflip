(() => {
  const STORAGE_KEY = 'fruzyflip-demo-v1';
  const defaultState = { balance: 1000, nickname: 'Guest', lastDaily: '', bestScore: 0 };
  let state;
  try { state = { ...defaultState, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }; }
  catch { state = { ...defaultState }; }
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const fmt = n => Math.max(0, Math.floor(n)).toLocaleString('en-US');
  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {} renderBalance(); };
  const toast = message => {
    const el = $('#toast'); el.textContent = message; el.classList.add('show');
    clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
  };
  function renderBalance() {
    $('#balance').textContent = fmt(state.balance);
    $('#balanceSecondary').textContent = fmt(state.balance);
    $$('.balance-inline').forEach(el => el.textContent = fmt(state.balance));
    $('#profileName').textContent = state.nickname || 'Guest';
    $('.avatar').textContent = (state.nickname || 'G').slice(0, 1).toUpperCase();
    const today = new Date().toISOString().slice(0, 10);
    const daily = $('#dailyButton');
    if (daily) { daily.disabled = state.lastDaily === today; daily.textContent = daily.disabled ? 'Claimed today ✓' : 'Claim 250 →'; }
  }
  function navigate(view) {
    const target = document.getElementById(`view-${view}`) || $('#view-home');
    $$('.view').forEach(el => el.classList.toggle('active-view', el === target));
    $$('.nav-item[data-view]').forEach(el => el.classList.toggle('active', el.dataset.view === (target.id.replace('view-', ''))));
    const names = { home: 'LOBBY', coinflip: 'COINFLIP', mines: 'MINES', leaderboard: 'LEADERBOARD', about: 'ABOUT & SAFETY' };
    $('#pageLabel').textContent = names[target.id.replace('view-', '')] || 'LOBBY';
    $('#sidebar').classList.remove('open');
    if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (view === 'leaderboard') renderLeaderboard();
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('[data-view]');
    if (!link) return;
    event.preventDefault(); navigate(link.dataset.view);
  });
  $('#menuToggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  $('#profileButton').addEventListener('click', () => {
    const answer = prompt('Set a nickname for this browser demo (no account is created):', state.nickname);
    if (answer !== null) { state.nickname = answer.trim().slice(0, 18) || 'Guest'; save(); }
  });
  $('#dailyButton').addEventListener('click', () => {
    const today = new Date().toISOString().slice(0, 10);
    if (state.lastDaily === today) return toast('Your daily demo boost is already claimed.');
    state.balance += 250; state.lastDaily = today; save(); toast('250 demo credits added. Have fun!');
  });

  let coinSide = 'heads';
  $$('.choice-button').forEach(button => button.addEventListener('click', () => {
    coinSide = button.dataset.side; $$('.choice-button').forEach(el => el.classList.toggle('selected', el === button));
  }));
  $$('.quick-bets button').forEach(button => button.addEventListener('click', () => { $('#coinBet').value = button.dataset.bet; }));
  $('#flipButton').addEventListener('click', () => {
    const amount = Math.floor(Number($('#coinBet').value));
    if (!Number.isFinite(amount) || amount < 10) return toast('Enter at least 10 demo credits.');
    if (amount > state.balance) return toast('Not enough demo credits. Claim your daily boost or lower the amount.');
    const button = $('#flipButton'), coin = $('#flipCoin'), result = $('#flipResult');
    button.disabled = true; button.textContent = 'Flipping…'; result.textContent = 'THE COIN IS IN THE AIR';
    coin.classList.remove('flipping'); void coin.offsetWidth; coin.classList.add('flipping');
    const outcome = Math.random() < .5 ? 'heads' : 'tails';
    setTimeout(() => {
      coin.classList.remove('flipping'); coin.querySelector('span').textContent = outcome === 'heads' ? 'F' : '✦';
      if (outcome === coinSide) { state.balance += amount; result.textContent = `IT'S ${outcome.toUpperCase()} — YOU WON ${fmt(amount)}!`; toast(`Nice call! +${fmt(amount)} demo credits.`); }
      else { state.balance -= amount; result.textContent = `IT'S ${outcome.toUpperCase()} — TRY AGAIN`; toast(`${fmt(amount)} demo credits used for this round.`); }
      save(); button.disabled = false; button.innerHTML = 'Flip coin <span>→</span>';
    }, 850);
  });

  const grid = $('#minesGrid');
  let round = null;
  function initMinesBoard() {
    grid.innerHTML = '';
    for (let i = 0; i < 25; i++) {
      const cell = document.createElement('button'); cell.className = 'mines-cell'; cell.type = 'button'; cell.dataset.index = String(i); cell.setAttribute('aria-label', `Hidden tile ${i + 1}`); cell.textContent = '?';
      cell.addEventListener('click', () => revealCell(cell)); grid.appendChild(cell);
    }
  }
  function endMines(won) {
    if (!round) return;
    $$('.mines-cell', grid).forEach(cell => {
      cell.disabled = true;
      if (round.bombs.has(Number(cell.dataset.index))) { cell.textContent = '✹'; cell.classList.add('mine'); }
    });
    $('#startMines').classList.remove('hidden'); $('#cashOut').classList.add('hidden');
    $('#minesStatus').textContent = won ? `CASHED OUT · +${fmt(round.payout - round.bet)} CREDITS` : 'MINE HIT · ROUND OVER';
    if (!won) toast('Mine hit — start another demo round when ready.');
    round = null;
  }
  function revealCell(cell) {
    if (!round || cell.disabled) return;
    const index = Number(cell.dataset.index); cell.disabled = true;
    if (round.bombs.has(index)) { cell.textContent = '✹'; cell.classList.add('mine'); endMines(false); return; }
    cell.textContent = '✦'; cell.classList.add('gem'); round.safe++;
    round.multiplier = 1 + round.safe * (0.18 + round.bombCount * 0.012);
    round.payout = Math.floor(round.bet * round.multiplier);
    $('#multiplier').textContent = `${round.multiplier.toFixed(2)}×`;
    $('#minesStatus').textContent = `${round.safe} GEM${round.safe === 1 ? '' : 'S'} FOUND · ${fmt(round.payout)} CREDIT PAYOUT`;
    $('#cashOut').classList.remove('hidden');
    if (round.safe >= 25 - round.bombCount) { state.balance += round.payout; save(); toast(`Board cleared! +${fmt(round.payout - round.bet)} demo credits.`); endMines(true); }
  }
  $('#startMines').addEventListener('click', () => {
    const bet = Math.floor(Number($('#minesBet').value)); const bombCount = Number($('#mineCount').value);
    if (!Number.isFinite(bet) || bet < 10) return toast('Enter at least 10 demo credits.');
    if (bet > state.balance) return toast('Not enough demo credits.');
    state.balance -= bet; save();
    const bombs = new Set(); while (bombs.size < bombCount) bombs.add(Math.floor(Math.random() * 25));
    round = { bet, bombCount, bombs, safe: 0, multiplier: 1, payout: bet };
    $('#minesStatus').textContent = 'PICK A TILE'; $('#multiplier').textContent = '1.00×';
    $$('.mines-cell', grid).forEach(cell => { cell.disabled = false; cell.className = 'mines-cell'; cell.textContent = '?'; });
    $('#startMines').classList.add('hidden'); $('#cashOut').classList.add('hidden');
  });
  $('#cashOut').addEventListener('click', () => {
    if (!round || round.safe < 1) return;
    state.balance += round.payout; save(); toast(`Cashed out ${fmt(round.payout)} demo credits.`); endMines(true);
  });
  function renderLeaderboard() {
    const rows = [
      { name: 'BlueComet', score: 8420 }, { name: 'pixelPilot', score: 7160 }, { name: 'FrostByte', score: 6095 },
      { name: 'luna_arcade', score: 5340 }, { name: 'CloudNine', score: 4280 }, { name: state.nickname || 'Guest', score: Math.max(state.bestScore, 1200), you: true }
    ].sort((a, b) => b.score - a.score);
    $('#leaderRows').innerHTML = rows.map((row, i) => `<div class="leader-row"><span class="rank">${String(i + 1).padStart(2, '0')}</span><span class="player-cell"><span class="player-avatar">${escapeHtml(row.name.slice(0, 1).toUpperCase())}</span>${escapeHtml(row.name)}${row.you ? ' <small style="color:#68c6ff">(you)</small>' : ''}</span><span class="score">${fmt(row.score)} ✦</span></div>`).join('');
  }
  function escapeHtml(value) { return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
  initMinesBoard(); renderBalance(); renderLeaderboard();
  const initialView = location.hash.slice(1);
  if (initialView && document.getElementById(`view-${initialView}`)) navigate(initialView);
})();
