(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const screens = [...document.querySelectorAll(".screen")];
  const dialogs = { pause: $("#pause-dialog"), win: $("#win-dialog"), help: $("#help-dialog") };
  // Resolve as URLs relative to this script, so the cards also work when the
  // project is hosted inside a subfolder (for example, GitHub Pages).
  const scriptSrc = (document.currentScript && document.currentScript.src) || document.baseURI;
  const cardsBase = new URL(document.currentScript ? "../assets/cartas/" : "assets/cartas/", scriptSrc);
  const cardUrl = (path) => new URL(path, cardsBase).href;
  const levelDecks = {
    1: ["formas_01_circulo.png", "formas_02_quadrado.png", "formas_03_triangulo.png", "formas_04_estrela.png", "formas_05_coracao.png", "formas_06_losango.png", "formas_07_hexagono.png", "formas_08_pentagono.png", "formas_09_cruz.png", "formas_10_oval.png", "formas_11_octogono.png", "formas_12_anel.png"].map(name => `1_formas/${name}`),
    2: Array.from({length: 12}, (_, i) => `2_gemas/gemas_${String(i + 1).padStart(2, "0")}.png`),
    3: Array.from({length: 12}, (_, i) => `3_numeros/numeros_${String(i + 1).padStart(2, "0")}.png`),
    4: Array.from({length: 12}, (_, i) => `4_simbolos/simbolos_${String(i + 1).padStart(2, "0")}.png`)
  };
  let level = 1, pairCount = 8, moves = 0, matched = 0, firstCard = null;
  let locked = false, startedAt = 0, elapsedBeforePause = 0, timerId = null, paused = false;
  let dealing = false, dealTimeout = null, audioContext = null, shuffleGain = null;

  function showScreen(name) {
    screens.forEach(s => s.classList.toggle("active", s.id === `${name}-screen`));
    $("#pause-button").hidden = name !== "game";
    if (name !== "game") { cancelShuffle(); stopTimer(); }
  }
  document.querySelectorAll("[data-screen]").forEach(btn => btn.addEventListener("click", () => showScreen(btn.dataset.screen)));
  document.querySelectorAll(".chapter-card").forEach(btn => btn.addEventListener("click", () => startGame(Number(btn.dataset.level))));
  // "Jogar" vai direto para uma partida com cartas de todos os níveis.
  $("#play-button").addEventListener("click", () => startGame("mix"));
  $("#game-back").addEventListener("click", () => { stopTimer(); showScreen("home"); });
  $("#restart-button").addEventListener("click", () => startGame(level));
  $("#pause-button").addEventListener("click", pauseGame);
  $("#resume-button").addEventListener("click", resumeGame);
  // Se a pausa for fechada de outra forma (tecla Esc), a partida continua.
  dialogs.pause.addEventListener("close", () => {
    if (paused && $("#game-screen").classList.contains("active")) resumeGame();
  });
  $("#quit-button").addEventListener("click", () => { dialogs.pause.close(); showScreen("home"); });
  $("#again-button").addEventListener("click", () => { dialogs.win.close(); startGame(level); });
  $("#chapters-button").addEventListener("click", () => { dialogs.win.close(); showScreen("chapters"); });
  $("#help-button").addEventListener("click", () => dialogs.help.showModal());
  $("#game-help").addEventListener("click", () => dialogs.help.showModal());
  $("#close-help").addEventListener("click", () => dialogs.help.close());

  function startGame(selectedLevel) {
    cancelShuffle(); stopTimer();
    level = selectedLevel;
    pairCount = Number($("#board-size").value);
    moves = 0; matched = 0; firstCard = null; locked = false; paused = false;
    elapsedBeforePause = 0; startedAt = Date.now();
    $("#level-label").textContent = level === "mix" ? "Misto" : level;
    updateStats(); buildBoard(); showScreen("game"); frameGame(); playShuffle();
  }
  // Enquadra a tela no celular: mostra a barra de informações + tabuleiro se couberem;
  // se não couberem, a prioridade é o tabuleiro inteiro visível.
  function frameGame() {
    const hud = $(".game-hud").getBoundingClientRect();
    const frame = $(".board-frame").getBoundingClientRect();
    const view = document.documentElement.clientHeight, gap = 8;
    const hudTop = hud.top + window.scrollY - gap;
    const boardTop = frame.top + window.scrollY - gap;
    const boardBottom = frame.bottom + window.scrollY + gap;
    let target;
    if (boardBottom - hudTop <= view) target = hudTop;            // cabe tudo
    else if (boardBottom - boardTop <= view) target = boardBottom - view; // só o tabuleiro
    else target = boardTop;                                       // tabuleiro maior que a tela
    window.scrollTo({ top: Math.max(0, target), behavior: "instant" });
  }
  // Embaralhamento Fisher-Yates.
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  // Divide os pares igualmente entre os baralhos (8 pares = 2 de cada).
  function mixedImages(count) {
    const decks = shuffle(Object.values(levelDecks).map(deck => shuffle([...deck])));
    return Array.from({ length: count }, (_, i) => decks[i % decks.length].pop());
  }
  function buildBoard() {
    // Sorteia quais figuras do nível entram nesta partida.
    const images = level === "mix" ? mixedImages(pairCount) : shuffle([...levelDecks[level]]).slice(0, pairCount);
    const deck = images.flatMap((image, index) => [
      { image, pair: index, id: `${index}-a` }, { image, pair: index, id: `${index}-b` }
    ]);
    shuffle(deck); // Sorteia a posição das cartas.
    const board = $("#game-board");
    board.style.gridTemplateColumns = `repeat(${pairCount === 8 ? 4 : 4}, minmax(0, 1fr))`;
    board.style.setProperty("--rows", Math.ceil(pairCount * 2 / 4));
    board.innerHTML = "";
    deck.forEach(item => {
      const button = document.createElement("button");
      button.className = "memory-card"; button.type = "button";
      button.setAttribute("aria-label", "Carta fechada");
      button.dataset.pair = item.pair;
      button.innerHTML = `<span class="card-inner"><span class="card-face card-back"><img alt="" draggable="false"></span><span class="card-face card-front" aria-hidden="true"><img alt="" draggable="false"></span></span>`;
      const backImage = button.querySelector(".card-back img");
      const frontImage = button.querySelector(".card-front img");
      backImage.src = cardUrl("card_back.png");
      frontImage.src = cardUrl(item.image);
      // Keep a visible fallback if an asset is missing instead of silently
      // rendering an empty card.
      [backImage, frontImage].forEach(img => img.addEventListener("error", () => {
        img.closest(".card-face").classList.add("image-error");
      }, { once: true }));
      button.addEventListener("click", () => flipCard(button));
      board.appendChild(button);
    });
  }
  // Embaralhamento inicial: junta o monte, mistura as duas metades e distribui.
  // O cronômetro e os cliques só são liberados quando a animação termina.
  function playShuffle() {
    const board = $("#game-board");
    const cards = [...board.children];
    const rate = .94 + Math.random() * .12;
    const split = 280, riffle = 940 / rate, travel = 420, step = 160;
    const deal = split + riffle + 120;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish = () => { dealing = false; startedAt = Date.now(); startTimer(); };
    // Espiada: vira todas as cartas, deixa 0,8 s à mostra e esconde de novo.
    // "flip" é a duração da virada definida no CSS (.card-inner).
    const flip = 420, show = 800;
    const preview = () => {
      cards.forEach(card => card.classList.add("flipped"));
      playPeekSound();
      dealTimeout = window.setTimeout(() => {
        cards.forEach(card => card.classList.remove("flipped"));
        playPeekSound();
        dealTimeout = window.setTimeout(finish, flip);
      }, flip + show);
    };
    playShuffleSound(cards.length, rate, split, deal + travel * .9, step);
    dealing = true;
    if (reduced) { preview(); return; }
    const area = board.getBoundingClientRect();
    const centers = cards.map(card => {
      const r = card.getBoundingClientRect();
      return [area.left + area.width / 2 - r.left - r.width / 2, area.top + area.height / 2 - r.top - r.height / 2, r.width];
    });
    cards.forEach((card, i) => {
      const [x, y, width] = centers[i];
      const side = i % 2 ? 1 : -1;
      // As duas metades soltam as cartas, alternadas, no ritmo dos estalos.
      const drop = split + riffle * (.12 + .78 * i / cards.length);
      const dealAt = deal + i * step, total = dealAt + travel;
      const stack = { transform: `translate(${x}px, ${y}px) rotate(0deg)` };
      const half = { transform: `translate(${x + side * width * .8}px, ${y}px) rotate(${side * 14}deg)` };
      card.animate([
        { ...stack, offset: 0 },
        { ...half, offset: split / total },
        { ...half, offset: drop / total },
        { ...stack, offset: (drop + 90) / total },
        { ...stack, offset: dealAt / total },
        { transform: "none", offset: 1 }
      ], { duration: total, easing: "linear" });
    });
    dealTimeout = window.setTimeout(preview, deal + cards.length * step + travel);
  }
  // Revelar e ocultar no início: o 1º som de carta da gravação (0,2 s).
  function playPeekSound() {
    const output = shuffleGain;
    if (!output || !clips) return;
    clips.then(([, dealClips]) => {
      if (shuffleGain !== output) return;
      const source = audioContext.createBufferSource();
      source.buffer = dealClips;
      source.connect(output);
      source.start(0, 0, .2);
    });
  }
  function cancelShuffle() {
    window.clearTimeout(dealTimeout); dealing = false;
    if (shuffleGain) { shuffleGain.disconnect(); shuffleGain = null; }
  }
  // Usa a gravação real (js/som.js) no volume de "Efeitos". "rate" varia a
  // velocidade e o tom a cada partida, para o som não ficar repetitivo.
  let lastDealSound = -1;
  let clips = null;
  function playShuffleSound(count, rate, riffleAt, dealAt, step) {
    const Context = window.AudioContext || window.webkitAudioContext;
    const volume = Number($("#effects-volume").value) / 100;
    if (!Context || !volume) return;
    audioContext = audioContext || new Context();
    audioContext.resume();
    if (!clips) {
      clips = Promise.all([window.SOM_CARTAS, window.SOM_DISTRIBUIR].map(data =>
        audioContext.decodeAudioData(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer)));
    }
    const output = shuffleGain = audioContext.createGain();
    output.gain.value = volume;
    output.connect(audioContext.destination);
    clips.then(([shuffleClip, dealClips]) => {
      if (shuffleGain !== output) return; // partida cancelada ou reiniciada
      const now = audioContext.currentTime;
      const play = (buffer, time, speed, offset = 0, duration, target = output) => {
        const source = audioContext.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = speed;
        source.connect(target);
        source.start(now + time / 1000, offset, duration);
      };
      play(shuffleClip, riffleAt, rate);
      // Distribuição: cada partida usa só UM dos 5 sons de carta. As gravações vêm em pares iguais (1-2,
      // 3-4...), por isso apenas a primeira de cada par é usada.
      // Sorteio igual entre os 5, sem repetir o da partida anterior.
      let sound;
      do { sound = Math.floor(Math.random() * 5); } while (sound === lastDealSound);
      lastDealSound = sound;
      // Volume da distribuição: 40% do volume do embaralhamento.
      const dealGain = audioContext.createGain();
      // O 4º e o 5º sons são os "tchih": tocam mais baixo que os outros.
      dealGain.gain.value = sound >= 3 ? .18 : .4;
      dealGain.connect(output);
      for (let i = 0; i < count; i++) {
        play(dealClips, dealAt + i * step, .97 + Math.random() * .06, sound * .4, .2, dealGain);
      }
    });
  }
  // Efeitos curtos (js/efeitos.js). Cada um tem um ganho próprio, que equilibra o
  // volume dos arquivos e define a escala: virar carta (som de fundo) < botões (baixo)
  // < par errado e par certo (médio, igual ao embaralhar) < vitória (um
  // pouco alto). O resultado é multiplicado pelo controle "Efeitos" das opções.
  const sfxGain = { clique: .308, virar: .14, errado: .43, certo: .49, vitoria: .54 };
  let sfxClips = null;
  function loadSfx() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context || !window.SOM_EFEITOS) return null;
    audioContext = audioContext || new Context();
    if (!sfxClips) {
      const names = Object.keys(window.SOM_EFEITOS);
      sfxClips = Promise.all(names.map(name =>
        audioContext.decodeAudioData(Uint8Array.from(atob(window.SOM_EFEITOS[name]), c => c.charCodeAt(0)).buffer)
      )).then(buffers => Object.fromEntries(names.map((name, i) => [name, buffers[i]])))
        .catch(() => null);
    }
    return sfxClips;
  }
  // "delay" (ms) deixa o som do resultado entrar quando a carta termina de virar.
  function playSfx(name, delay = 0) {
    const volume = Number($("#effects-volume").value) / 100;
    if (!volume) return;
    const clips = loadSfx();
    if (!clips) return;
    audioContext.resume();
    const when = audioContext.currentTime + delay / 1000;
    clips.then(buffers => {
      if (!buffers || !buffers[name]) return;
      const source = audioContext.createBufferSource();
      const gain = audioContext.createGain();
      source.buffer = buffers[name];
      gain.gain.value = volume * sfxGain[name];
      source.connect(gain); gain.connect(audioContext.destination);
      source.start(Math.max(when, audioContext.currentTime));
    });
  }
  // Som de clique em todos os botões (as cartas têm o próprio som de virar).
  document.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (button && !button.classList.contains("memory-card")) playSfx("clique");
  });
  // Prepara os sons no primeiro toque, para o primeiro clique já ser ouvido.
  document.addEventListener("pointerdown", loadSfx, { once: true });

  function flipCard(card) {
    if (locked || paused || dealing || card.classList.contains("flipped") || card.classList.contains("matched")) return;
    card.classList.add("flipped"); card.setAttribute("aria-label", `Carta ${Number(card.dataset.pair) + 1}`);
    playSfx("virar");
    if (!firstCard) { firstCard = card; return; }
    moves++; updateStats();
    if (firstCard.dataset.pair === card.dataset.pair) {
      firstCard.classList.add("matched"); card.classList.add("matched");
      firstCard.disabled = true; card.disabled = true;
      matched++; firstCard = null; updateStats();
      playSfx("certo", 330); // a virada dura 420 ms
      if (matched === pairCount) finishGame();
    } else {
      playSfx("errado", 330);
      locked = true;
      const previous = firstCard; firstCard = null;
      window.setTimeout(() => {
        previous.classList.remove("flipped"); card.classList.remove("flipped");
        previous.setAttribute("aria-label","Carta fechada"); card.setAttribute("aria-label","Carta fechada");
        locked = false;
      }, 850);
    }
  }
  function updateStats() {
    $("#moves").textContent = moves;
    $("#pairs").textContent = `${matched}/${pairCount}`;
  }
  function startTimer() {
    stopTimer();
    timerId = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt + elapsedBeforePause) / 1000);
      $("#timer").textContent = formatTime(seconds);
    }, 250);
  }
  function stopTimer() { if (timerId) window.clearInterval(timerId); timerId = null; }
  function formatTime(total) { return `${String(Math.floor(total/60)).padStart(2,"0")}:${String(total%60).padStart(2,"0")}`; }
  function pauseGame() {
    if (!$("#game-screen").classList.contains("active") || paused || dealing) return;
    elapsedBeforePause += Date.now() - startedAt; stopTimer(); paused = true; dialogs.pause.showModal();
  }
  function resumeGame() {
    if (dialogs.pause.open) dialogs.pause.close();
    paused = false; startedAt = Date.now(); startTimer();
  }
  function finishGame() {
    stopTimer();
    const seconds = Math.floor((Date.now() - startedAt + elapsedBeforePause) / 1000);
    $("#win-summary").textContent = `Você encontrou ${pairCount} pares em ${moves} viradas, no tempo de ${formatTime(seconds)}.`;
    // 600 ms: deixa o som do último par terminar antes da vitória.
    window.setTimeout(() => { playSfx("vitoria"); dialogs.win.showModal(); }, 600);
  }
  [["music-volume","music-value"],["effects-volume","effects-value"]].forEach(([input,output]) => {
    $("#"+input).addEventListener("input", e => $("#"+output).textContent = `${e.target.value}%`);
  });
  // Reinicia o contador visual quando a partida é iniciada.
  const originalStart = startGame;
  startGame = function(selectedLevel) { originalStart(selectedLevel); $("#timer").textContent = "00:00"; };
  showScreen("home");
})();