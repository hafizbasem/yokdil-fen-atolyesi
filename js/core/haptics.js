window.Yokdil = window.Yokdil || {};

/**
 * Native Android Haptics (navigator.vibrate), Subtle Tactile Audio & Web Speech TTS (🔊 & 🎧)
 */
window.Yokdil.Haptics = (function () {
  let audioCtx = null;
  let audioLoopTimer = null;
  let audioLoopActive = false;

  function vibrate(pattern, enabled) {
    if (!enabled) return;
    try {
      if (navigator && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch (e) {}
  }

  function tone(type, enabled) {
    if (!enabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (type === "ok") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
        osc.start(now); osc.stop(now + 0.17);
      } else if (type === "err") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(155, now + 0.11);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.start(now); osc.stop(now + 0.15);
      } else if (type === "goal") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.08);
        osc.frequency.setValueAtTime(784, now + 0.16);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
        osc.start(now); osc.stop(now + 0.35);
      } else {
        osc.type = "sine";
        osc.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(0.02, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        osc.start(now); osc.stop(now + 0.05);
      }
    } catch (e) {}
  }

  function feedback(kind, opts) {
    const hOn = opts?.hapticsOn !== false;
    const sOn = opts?.soundOn !== false;
    if (kind === "ok") { vibrate([12, 32, 18], hOn); tone("ok", sOn); }
    else if (kind === "err") { vibrate([36, 26, 36], hOn); tone("err", sOn); }
    else if (kind === "strike") { vibrate(6, hOn); tone("click", sOn); }
    else if (kind === "goal") { vibrate([15, 40, 15, 40, 25], hOn); tone("goal", sOn); }
    else { vibrate(8, hOn); tone("click", sOn); }
  }

  function speak(text, lang, onEnd) {
    try {
      if (!("speechSynthesis" in window)) return false;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text || ""));
      u.lang = lang || "en-US";
      u.rate = lang === "tr-TR" ? 1.0 : 0.92;
      if (onEnd) u.onend = onEnd;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  function stopVocabRadio() {
    audioLoopActive = false;
    clearTimeout(audioLoopTimer);
    try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch (e) {}
  }

  function startVocabRadio(items, onStep, onStop) {
    stopVocabRadio();
    if (!items || !items.length || !("speechSynthesis" in window)) return false;
    audioLoopActive = true;
    let idx = 0;

    function next() {
      if (!audioLoopActive) { if (onStop) onStop(); return; }
      const item = items[idx % items.length];
      if (onStep) onStep(idx % items.length, item);
      speak(item.en, "en-US", () => {
        if (!audioLoopActive) return;
        audioLoopTimer = setTimeout(() => {
          if (!audioLoopActive) return;
          speak(item.tr, "tr-TR", () => {
            if (!audioLoopActive) return;
            idx++;
            audioLoopTimer = setTimeout(next, 900);
          });
        }, 900);
      });
    }
    next();
    return true;
  }

  function isRadioActive() { return audioLoopActive; }

  return { vibrate, tone, feedback, speak, startVocabRadio, stopVocabRadio, isRadioActive };
})();
