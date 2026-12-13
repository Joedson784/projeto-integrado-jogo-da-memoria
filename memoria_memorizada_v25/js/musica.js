// Trilha de fundo (lo-fi/jazz). Volume: controle "Música" nas Opções.
(() => {
  "use strict";
  const slider = document.querySelector("#music-volume");
  const music = new Audio("assets/sons/trilha.wav");
  const FADE = 1.5;                // segundos para aumentar e diminuir o volume
  const pauses = [1500, 3000];     // intervalos alternados entre repetições (ms)
  let plays = 0, waiting = false, fadeStart = 0;
  // A música só começa quando o pop-up de boas-vindas é confirmado em "Certo"
  // (o navegador também exige um clique antes de liberar áudio).
  const welcome = document.querySelector("#welcome-dialog");
  let enabled = false;
  const fade = () => {
    const full = Number(slider.value) / 100; // volume máximo do arquivo no controle em 100%
    const rise = (performance.now() - fadeStart) / 1000 / FADE;
    const fall = music.duration ? (music.duration - music.currentTime) / FADE : 1;
    music.volume = full * Math.max(0, Math.min(1, rise, fall));
  };
  const update = () => {
    if (!enabled || !Number(slider.value) || document.hidden) { music.pause(); return; }
    if (music.paused && !waiting) {
      music.volume = 0; fadeStart = performance.now();
      music.play().catch(() => {});
    } else fade();
  };
  // Toda vez que a música começa (ou volta), o volume sobe em 1,5 segundo.
  music.addEventListener("playing", () => { fadeStart = performance.now(); });
  music.addEventListener("ended", () => {
    waiting = true;
    window.setTimeout(() => { waiting = false; music.currentTime = 0; update(); }, pauses[plays++ % 2]);
  });
  window.setInterval(() => { if (!music.paused) fade(); }, 40);
  ["pointerdown", "keydown"].forEach(type => document.addEventListener(type, update));
  document.querySelector("#welcome-button").addEventListener("click", () => {
    enabled = true; update(); welcome.close();
  });
  // Se o pop-up for fechado com Esc, a música começa no clique seguinte.
  welcome.addEventListener("close", () => { enabled = true; update(); });
  welcome.showModal();
  welcome.focus(); // foco no pop-up, sem contorno em volta do botão
  slider.addEventListener("input", update);
  document.addEventListener("visibilitychange", update);
})();
