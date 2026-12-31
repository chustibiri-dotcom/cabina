// Si al abrir falla algún archivo (un corte de conexión, una versión a medio cambiar), se vuelve a cargar solo, dos veces como mucho.
(function () {
  var KEY = 'cabina.otra-vez', started = false, tries = 0; try { tries = Number(sessionStorage.getItem(KEY)) || 0; } catch (e) { tries = 9; }
  function again() { if (started) return; started = true; if (tries >= 2) { var el = document.querySelector('.waking'); if (el) el.textContent = 'No he podido abrir la app. Revisa la conexión y vuelve a entrar.'; return; } try { sessionStorage.setItem(KEY, tries + 1); } catch (e) { return; } setTimeout(function () { location.reload(); }, 600 + 1500 * tries); }
  window.addEventListener('error', function (e) { if (e.target && e.target !== window && (e.target.src || e.target.href)) again(); }, true);
  window.addEventListener('unhandledrejection', function () { if (!window.cabinaLista) again(); }); window.addEventListener('error', function (e) { if (!window.cabinaLista && (!e.target || e.target === window)) again(); });
  setTimeout(function () { if (!window.cabinaLista) again(); }, 20000);
  window.cabinaAbierta = function () { window.cabinaLista = started = true; try { sessionStorage.removeItem(KEY); } catch (e) { /* da igual */ } };
})();
