window.Yokdil = window.Yokdil || {};

/**
 * Native Android Gestures & System Integration:
 * - Real-time finger-tracking swipe-to-next/prev card
 * - Swipe-to-Strike left-drag on option rows to eliminate distractors on touchscreens
 * - History API Android Back-button handler (closes sheets or navigates back cleanly)
 * - Screen Wake Lock API (keeps Android screen awake while reading long passages)
 */
window.Yokdil.Gestures = (function () {
  let wakeLock = null;
  let backHandlers = [];

  async function setWakeLock(on) {
    try {
      if (on && "wakeLock" in navigator) {
        wakeLock = await navigator.wakeLock.request("screen");
        return true;
      }
      if (!on && wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (e) {}
    return false;
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && window.Yokdil.Store?.state.wakeLockOn) {
      setWakeLock(true);
    }
  });

  function pushBackLayer() {
    try { history.pushState({ studioLayer: Date.now() }, ""); } catch (e) {}
  }

  function registerBackHandler(fn) {
    backHandlers.push(fn);
  }

  window.addEventListener("popstate", () => {
    for (let i = backHandlers.length - 1; i >= 0; i--) {
      if (backHandlers[i]()) {
        // Keep history guard alive while still inside inner views
        return;
      }
    }
  });

  function bindTouchGestures(root, store) {
    let startX = 0, startY = 0, mode = null;
    let activeOpt = null, activeCard = null;

    root.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || store.state.scratchOn) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      mode = null;
      activeOpt = e.target.closest(".option-row:not(.locked)");
      activeCard = e.target.closest("[data-swipe-card]");
    }, { passive: true });

    root.addEventListener("touchmove", (e) => {
      if (e.touches.length !== 1 || store.state.scratchOn) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!mode && (Math.abs(dx) > 12 || Math.abs(dy) > 12)) {
        if (Math.abs(dx) > Math.abs(dy) * 1.35) {
          // Left drag on an unanswered option row -> Swipe-to-Strike!
          if (activeOpt && dx < -10) mode = "strike";
          else if (activeCard) mode = "card";
        } else {
          mode = "scroll";
        }
      }
      if (mode === "strike" && activeOpt) {
        const clamped = Math.max(-68, Math.min(0, dx));
        activeOpt.style.transform = `translate3d(${clamped}px,0,0)`;
      } else if (mode === "card" && activeCard) {
        const clamped = Math.max(-72, Math.min(72, dx * 0.45));
        activeCard.style.transform = `translate3d(${clamped}px,0,0)`;
      }
    }, { passive: true });

    root.addEventListener("touchend", (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - startX;
      if (mode === "strike" && activeOpt) {
        activeOpt.style.transform = "";
        if (dx < -46) {
          store.toggleEliminate(activeOpt.getAttribute("data-qid"), activeOpt.getAttribute("data-opt"));
        }
      } else if (mode === "card" && activeCard) {
        activeCard.style.transform = "";
        if (dx < -58) store.navigate("next");
        else if (dx > 58) store.navigate("prev");
      }
      mode = null; activeOpt = null; activeCard = null;
    }, { passive: true });
  }

  return { setWakeLock, pushBackLayer, registerBackHandler, bindTouchGestures };
})();
