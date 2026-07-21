(function () {
  "use strict";

  var STORAGE_KEY = "notepad.notes.v1";
  var notes = [];
  var activeId = null;
  var saveTimer = null;

  var listView = document.getElementById("listView");
  var editorView = document.getElementById("editorView");
  var notesList = document.getElementById("notesList");
  var noteCount = document.getElementById("noteCount");
  var searchInput = document.getElementById("searchInput");
  var newNoteBtn = document.getElementById("newNoteBtn");
  var backBtn = document.getElementById("backBtn");
  var deleteBtn = document.getElementById("deleteBtn");
  var titleInput = document.getElementById("titleInput");
  var bodyInput = document.getElementById("bodyInput");
  var editedMeta = document.getElementById("editedMeta");
  var toastEl = document.getElementById("toast");

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function loadNotes() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      notes = raw ? JSON.parse(raw) : [];
    } catch (e) {
      notes = [];
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch (e) {
      showToast("Couldn't save — storage full?");
    }
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 1600);
  }

  function fmtDate(ts) {
    var d = new Date(ts);
    var now = new Date();
    var sameDay = d.toDateString() === now.toDateString();
    var opts = sameDay
      ? { hour: "numeric", minute: "2-digit" }
      : { month: "short", day: "numeric" };
    return d.toLocaleString(undefined, opts);
  }

  function escapeHtml(s) {
    var div = document.createElement("div");
    div.textContent = s;
    return div.innerHTML;
  }

  function render() {
    var q = searchInput.value.trim().toLowerCase();
    var sorted = notes.slice().sort(function (a, b) {
      return b.updatedAt - a.updatedAt;
    });
    var filtered = q
      ? sorted.filter(function (n) {
          return (
            (n.title + " " + n.body).toLowerCase().indexOf(q) !== -1
          );
        })
      : sorted;

    noteCount.textContent =
      notes.length + (notes.length === 1 ? " note" : " notes");

    if (filtered.length === 0) {
      notesList.innerHTML =
        '<div class="empty-state"><div class="big">🗒️</div>' +
        (q
          ? "<p>No notes match your search.</p>"
          : "<p>No notes yet.<br>Tap the + button to write your first one.</p>") +
        "</div>";
      return;
    }

    var html = "";
    filtered.forEach(function (n) {
      var title = n.title.trim() || "Untitled";
      var preview = n.body.trim().replace(/\s+/g, " ").slice(0, 90);
      html +=
        '<div class="note-card" data-id="' +
        n.id +
        '">' +
        '<div class="note-title">' +
        escapeHtml(title) +
        "</div>" +
        (preview
          ? '<div class="note-preview">' + escapeHtml(preview) + "</div>"
          : "") +
        '<div class="note-meta">' +
        fmtDate(n.updatedAt) +
        "</div>" +
        "</div>";
    });
    notesList.innerHTML = html;
  }

  function openEditor(id) {
    activeId = id;
    var n = notes.find(function (x) {
      return x.id === id;
    });
    if (!n) return;
    titleInput.value = n.title;
    bodyInput.value = n.body;
    editedMeta.textContent = "Edited " + fmtDate(n.updatedAt);
    editorView.classList.add("open");
    setTimeout(function () {
      if (!n.title) titleInput.focus();
    }, 220);
  }

  function closeEditor() {
    editorView.classList.remove("open");
    activeId = null;
    render();
  }

  function createNote() {
    var n = {
      id: uid(),
      title: "",
      body: "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    notes.push(n);
    persist();
    openEditor(n.id);
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveActive, 250);
  }

  function saveActive() {
    if (!activeId) return;
    var n = notes.find(function (x) {
      return x.id === activeId;
    });
    if (!n) return;
    n.title = titleInput.value;
    n.body = bodyInput.value;
    n.updatedAt = Date.now();
    editedMeta.textContent = "Edited " + fmtDate(n.updatedAt);
    persist();
  }

  function deleteActive() {
    if (!activeId) return;
    var idx = notes.findIndex(function (x) {
      return x.id === activeId;
    });
    if (idx === -1) return;
    if (
      (notes[idx].title || notes[idx].body).trim() &&
      !confirm("Delete this note?")
    ) {
      return;
    }
    notes.splice(idx, 1);
    persist();
    closeEditor();
    showToast("Note deleted");
  }

  // Events
  newNoteBtn.addEventListener("click", createNote);
  backBtn.addEventListener("click", function () {
    saveActive();
    closeEditor();
  });
  deleteBtn.addEventListener("click", deleteActive);
  titleInput.addEventListener("input", scheduleSave);
  bodyInput.addEventListener("input", scheduleSave);
  searchInput.addEventListener("input", render);

  notesList.addEventListener("click", function (e) {
    var card = e.target.closest(".note-card");
    if (card) openEditor(card.getAttribute("data-id"));
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) saveActive();
  });

  // Android hardware back button support (when wrapped as APK)
  window.addEventListener("popstate", function () {
    if (editorView.classList.contains("open")) {
      saveActive();
      closeEditor();
      history.pushState(null, "", location.href);
    }
  });
  history.pushState(null, "", location.href);

  // Init
  loadNotes();
  render();

  // Register service worker for offline use
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }
})();
