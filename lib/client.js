/**
 * dsh-sidebar-panel-order — drag to reorder the left sidebar panel entries.
 *
 * How it works:
 *  - The sidebar sorts its panel rows by each registration's `order` option
 *    (slot `sidebar.panellist`). This plugin rewrites those `order` values in
 *    memory from a saved list, then nudges the slot so the sidebar re-reads it.
 *  - Rows are matched to panel ids through each registration's own label
 *    (resolved at call time), so every panel is draggable in any UI language —
 *    including panels added by other plugins later.
 *  - Dragging uses native HTML5 drag & drop on the row elements. The new order
 *    is stored in localStorage and re-applied on every start.
 *
 * Reset to default: run `localStorage.removeItem('dsh-sidebar-panel-order')`
 * in the browser console, then reload.
 */
window.__ModuleLoader__.load({
  id: 'dsh-sidebar-panel-order',
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

    var STORAGE_KEY = 'dsh-sidebar-panel-order';
    var SLOT = 'sidebar.panellist';
    var TICK_ID = 'dsh-sidebar-panel-order.tick';
    var TAG = '[sidebar-panel-order] ';

    // Prefer the host's own label resolver so row matching is identical to
    // what the sidebar renders; fall back to calling the label directly.
    var hostResolveLabel = null;
    try {
      hostResolveLabel = require('@deepseek-ai/dsh-client-ui-slots').resolveSlotLabel || null;
    } catch (e) { /* optional */ }

    function labelOf(entry) {
      try {
        if (hostResolveLabel) {
          var resolved = hostResolveLabel(entry.options.label);
          if (typeof resolved === 'string' && resolved) return resolved;
        }
      } catch (e) { /* fall through */ }
      try {
        var label = entry.options.label;
        var text = typeof label === 'function' ? label() : label;
        if (typeof text === 'string' && text) return text;
      } catch (e) { /* fall through */ }
      return String(entry.options.id || '');
    }

    function panelEntries(slots) {
      var all = slots.entriesOfSlot(SLOT) || [];
      var out = [];
      for (var i = 0; i < all.length; i++) {
        var e = all[i];
        if (e && e.options && e.options.id && e.options.id !== TICK_ID) out.push(e);
      }
      return out;
    }

    /** Saved order merged with newly appeared panel ids (appended at the end). */
    function currentOrder(slots) {
      var ids = panelEntries(slots).map(function (e) { return e.options.id; });
      var saved = null;
      try {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var arr = JSON.parse(raw);
          if (Array.isArray(arr)) saved = arr.filter(function (x) { return typeof x === 'string'; });
        }
      } catch (e) { /* corrupted storage: fall back to registration order */ }
      if (!saved) return ids;
      var known = {};
      ids.forEach(function (id) { known[id] = true; });
      var order = saved.filter(function (id) { return known[id]; });
      var seen = {};
      order.forEach(function (id) { seen[id] = true; });
      ids.forEach(function (id) { if (!seen[id]) order.push(id); });
      return order;
    }

    function saveOrder(order) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(order));
      } catch (e) {
        console.warn(TAG + 'failed to persist order', e);
      }
    }

    function apply(ctx) {
      var slots = ctx.slots;
      var running = false;

      /** Write the saved order into the slot registrations and re-notify. */
      function reconcile() {
        if (running) return;
        running = true;
        var changed = false;
        try {
          var order = currentOrder(slots);
          var entries = slots.entries(SLOT) || [];
          for (var i = 0; i < entries.length; i++) {
            var entry = entries[i];
            if (!entry || !entry.options) continue;
            var id = entry.options.id;
            if (id === TICK_ID) continue;
            var idx = order.indexOf(id);
            if (idx < 0) continue;
            var want = (idx + 1) * 10;
            if (entry.options.order === want) continue;
            entry.options.order = want;
            changed = true;
          }
        } catch (error) {
          console.warn(TAG + 'failed to rewrite order', error);
        } finally {
          running = false;
        }
        if (!changed) return;
        // Register + immediately dispose a throwaway entry so subscribers
        // (the sidebar's panel snapshot) recompute within the same task.
        try {
          var off = slots.register({ name: SLOT, id: TICK_ID, priority: 999 }, function Empty() {
            return null;
          });
          off();
        } catch (error) {
          console.warn(TAG + 'failed to trigger re-render', error);
        }
      }

      /** label → id map for the currently registered panels. */
      function labelMap() {
        var map = {};
        panelEntries(slots).forEach(function (e) {
          var label = labelOf(e);
          if (label) map[label] = e.options.id;
        });
        return map;
      }

      /** Locate the sidebar's panel <nav> by matching a row's aria-label. */
      function findNav() {
        var labels = labelMap();
        var navs = document.querySelectorAll('nav');
        for (var i = 0; i < navs.length; i++) {
          var nav = navs[i];
          var buttons = nav.querySelectorAll(':scope > div button[aria-label]');
          for (var j = 0; j < buttons.length; j++) {
            if (labels[buttons[j].getAttribute('aria-label')]) return nav;
          }
        }
        return null;
      }

      function rowId(row) {
        var labels = labelMap();
        var btn = row.querySelector('button[aria-label]');
        if (!btn) return null;
        return labels[btn.getAttribute('aria-label')] || null;
      }

      /** Walk up from an event target to the row that is a direct child of nav. */
      function rowOf(target, nav) {
        var el = target;
        while (el && el !== nav) {
          if (el.parentElement === nav && el.tagName === 'DIV') return el;
          el = el.parentElement;
        }
        return null;
      }

      function attach(nav) {
        if (!nav || nav.__dshPanelOrderAttached) return null;
        nav.__dshPanelOrderAttached = true;
        var dragEl = null;

        function rows() {
          return Array.prototype.slice.call(nav.querySelectorAll(':scope > div'));
        }

        function clearHints() {
          rows().forEach(function (r) { r.style.borderTop = ''; r.style.borderBottom = ''; });
        }

        function onDragStart(e) {
          var row = rowOf(e.target, nav);
          if (!row) return;
          var id = rowId(row);
          if (!id) { e.preventDefault(); return; }
          dragEl = row;
          row.style.opacity = '0.4';
          e.dataTransfer.effectAllowed = 'move';
          try { e.dataTransfer.setData('text/plain', id); } catch (err) { /* older engines */ }
        }

        function onDragEnd() {
          if (dragEl) dragEl.style.opacity = '';
          dragEl = null;
          clearHints();
        }

        function onDragOver(e) {
          if (!dragEl) return;
          var row = rowOf(e.target, nav);
          if (!row || row === dragEl || !rowId(row)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          clearHints();
          var rect = row.getBoundingClientRect();
          var mid = rect.top + rect.height / 2;
          var color = 'var(--dsw-alias-state-business-primary, #4a9eff)';
          if (e.clientY < mid) row.style.borderTop = '2px solid ' + color;
          else row.style.borderBottom = '2px solid ' + color;
        }

        function onDrop(e) {
          if (!dragEl) return;
          var target = rowOf(e.target, nav);
          if (!target || target === dragEl || !rowId(target)) { onDragEnd(); return; }
          e.preventDefault();
          var rect = target.getBoundingClientRect();
          var mid = rect.top + rect.height / 2;
          if (e.clientY < mid) nav.insertBefore(dragEl, target);
          else nav.insertBefore(dragEl, target.nextSibling);

          var visible = [];
          rows().forEach(function (r) {
            var id = rowId(r);
            if (id) visible.push(id);
          });
          if (visible.length > 0) {
            // Hidden (unpinned) panels keep their relative order at the end.
            var rest = currentOrder(slots).filter(function (id) {
              return visible.indexOf(id) < 0;
            });
            saveOrder(visible.concat(rest));
            reconcile();
          }
          onDragEnd();
        }

        function onDragLeave(e) {
          if (e.target === nav) clearHints();
        }

        nav.addEventListener('dragstart', onDragStart);
        nav.addEventListener('dragend', onDragEnd);
        nav.addEventListener('dragover', onDragOver);
        nav.addEventListener('drop', onDrop);
        nav.addEventListener('dragleave', onDragLeave);

        return function () {
          nav.removeEventListener('dragstart', onDragStart);
          nav.removeEventListener('dragend', onDragEnd);
          nav.removeEventListener('dragover', onDragOver);
          nav.removeEventListener('drop', onDrop);
          nav.removeEventListener('dragleave', onDragLeave);
          delete nav.__dshPanelOrderAttached;
        };
      }

      var attachedNav = null;
      var detach = null;
      var scheduled = false;

      /** Attach to the nav (or re-attach after React rebuilds it) and make
          every panel row draggable. Idempotent; safe to call often. */
      function ensureDom() {
        var nav = findNav();
        if (!nav) return;
        if (nav !== attachedNav) {
          if (detach) detach();
          attachedNav = nav;
          detach = attach(nav);
        }
        var rows = nav.querySelectorAll(':scope > div');
        for (var i = 0; i < rows.length; i++) {
          var row = rows[i];
          if (row.getAttribute('draggable') !== 'true' && rowId(row)) {
            row.setAttribute('draggable', 'true');
            row.style.cursor = 'grab';
          }
        }
      }

      function scheduleEnsure() {
        if (scheduled) return;
        scheduled = true;
        setTimeout(function () {
          scheduled = false;
          try { ensureDom(); } catch (e) { console.warn(TAG + 'dom sync failed', e); }
        }, 50);
      }

      ctx.effect(function () {
        return ctx.slots.inject(SLOT, function () {
          var off = slots.subscribe(SLOT, function () {
            reconcile();
            scheduleEnsure();
          });
          reconcile();
          var observer = new MutationObserver(scheduleEnsure);
          observer.observe(document.body, { childList: true, subtree: true });
          scheduleEnsure();
          return function () {
            off();
            observer.disconnect();
            if (detach) detach();
            attachedNav = null;
            detach = null;
          };
        });
      }, 'sidebar-panel-order: drag reorder');
    }

    exports.apply = apply;
    exports.inject = ['slots'];
    return module.exports;
  },
});
