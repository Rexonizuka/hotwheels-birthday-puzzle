(() => {
  const IMG_URL = "./photo.png";
  const COLS = 3;
  const ROWS = 2;
  const TOTAL = COLS * ROWS;

  const board = /** @type {HTMLElement|null} */ (document.getElementById("board"));
  const resetBtn = /** @type {HTMLButtonElement|null} */ (document.getElementById("resetBtn"));
  const movesValue = /** @type {HTMLElement|null} */ (document.getElementById("movesValue"));

  const winModal = /** @type {HTMLElement|null} */ (document.getElementById("winModal"));
  const winText = /** @type {HTMLElement|null} */ (document.getElementById("winText"));
  const playAgainBtn = /** @type {HTMLButtonElement|null} */ (document.getElementById("playAgainBtn"));
  const closeModalBtn = /** @type {HTMLButtonElement|null} */ (document.getElementById("closeModalBtn"));

  function fail(msg) {
    const el = document.createElement("div");
    el.style.cssText =
      "margin:14px auto 0;max-width:640px;padding:12px 14px;border-radius:14px;border:1px solid rgba(255,61,46,.35);background:rgba(0,0,0,.35);color:rgba(255,255,255,.9);";
    el.textContent = msg;
    document.body.appendChild(el);
    throw new Error(msg);
  }

  if (!board) fail("No se encontró el tablero (#board).");
  if (!resetBtn) fail("No se encontró el botón Reiniciar (#resetBtn).");
  if (!movesValue) fail("No se encontró el contador (#movesValue).");
  if (!winModal || !winText || !playAgainBtn || !closeModalBtn) fail("Faltan elementos del popup de victoria.");

  /** @type {HTMLDivElement[]} */
  const slots = [...board.querySelectorAll(".slot")];
  if (slots.length !== TOTAL) fail(`Se esperaban ${TOTAL} slots, pero hay ${slots.length}.`);

  let moves = 0;
  /** @type {HTMLDivElement | null} */
  let draggingPiece = null;
  /** @type {HTMLDivElement | null} */
  let dragPreview = null;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  /** @type {HTMLDivElement | null} */
  let lastTargetSlot = null;
  /** @type {HTMLDivElement | null} */
  let dragFromSlot = null;

  function setMoves(next) {
    moves = next;
    movesValue.textContent = String(moves);
  }

  function invitationHtml() {
    // Text taken from the image.
    return `
      <div style="display:grid; gap:10px; line-height:1.35">
        <div style="font-size:20px; font-weight:900; letter-spacing:.2px">Jan Enric</div>
        <div style="color:rgba(255,255,255,.85)">
          En el <strong>jardínet</strong> a las <strong>11 de la mañana</strong><br/>
          del <strong>domingo 26 de abril</strong><br/>
          en <strong>Carrer Artesanía 88</strong>.
        </div>
        <div style="color:rgba(255,255,255,.72); font-size:13px">
          Tema: Hot Wheels
        </div>
      </div>
    `;
  }

  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function buildPiece(pieceId) {
    // pieceId is 0..5 for a 3x2 grid (row-major).
    const piece = document.createElement("div");
    piece.className = "piece";
    piece.setAttribute("role", "img");
    piece.setAttribute("aria-label", `Pieza ${pieceId + 1}`);

    piece.dataset.pieceId = String(pieceId);
    piece.style.setProperty("--img", `url("${IMG_URL}")`);

    const col = pieceId % COLS;
    const row = Math.floor(pieceId / COLS);
    const x = COLS === 1 ? 0 : (col / (COLS - 1)) * 100;
    const y = ROWS === 1 ? 0 : (row / (ROWS - 1)) * 100;
    piece.style.backgroundPosition = `${x}% ${y}%`;

    piece.addEventListener("pointerdown", (e) => startDrag(e, piece));

    return piece;
  }

  function clearTarget() {
    if (lastTargetSlot) lastTargetSlot.classList.remove("isTarget");
    lastTargetSlot = null;
  }

  function slotAtPoint(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    const slot = el.closest?.(".slot");
    return slot && slot instanceof HTMLDivElement ? slot : null;
  }

  function startDrag(e, piece) {
    if (winModal.hidden === false) return;
    e.preventDefault();
    draggingPiece = piece;
    dragFromSlot = /** @type {HTMLDivElement|null} */ (piece.closest(".slot"));
    piece.setPointerCapture(e.pointerId);

    const rect = piece.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;

    dragPreview = /** @type {HTMLDivElement} */ (piece.cloneNode(false));
    dragPreview.className = "piece isFloating";
    dragPreview.dataset.pieceId = piece.dataset.pieceId ?? "";
    dragPreview.style.setProperty("--img", piece.style.getPropertyValue("--img"));
    dragPreview.style.backgroundPosition = piece.style.backgroundPosition;
    dragPreview.style.setProperty("--floatW", `${rect.width}px`);
    dragPreview.style.setProperty("--floatH", `${rect.height}px`);
    document.body.appendChild(dragPreview);
    piece.style.opacity = "0.35";

    moveDrag(e);

    window.addEventListener("pointermove", moveDrag);
    window.addEventListener("pointerup", endDrag, { once: true });
    window.addEventListener("pointercancel", endDrag, { once: true });
  }

  function moveDrag(e) {
    if (!draggingPiece || !dragPreview) return;
    const x = e.clientX - dragOffsetX;
    const y = e.clientY - dragOffsetY;
    dragPreview.style.left = `${x}px`;
    dragPreview.style.top = `${y}px`;

    const slot = slotAtPoint(e.clientX, e.clientY);
    if (slot !== lastTargetSlot) {
      clearTarget();
      if (slot) {
        slot.classList.add("isTarget");
        lastTargetSlot = slot;
      }
    }
  }

  function endDrag(e) {
    window.removeEventListener("pointermove", moveDrag);
    clearTarget();
    if (!draggingPiece) return;

    const piece = draggingPiece;
    draggingPiece = null;

    const pieceId = Number(piece.dataset.pieceId);
    const target = slotAtPoint(e.clientX, e.clientY);
    const fromSlot = dragFromSlot;
    dragFromSlot = null;

    piece.style.opacity = "";
    if (dragPreview) {
      dragPreview.remove();
      dragPreview = null;
    }

    if (!target || !fromSlot) {
      // Snap back where it was.
      if (fromSlot) fromSlot.appendChild(piece);
      return;
    }

    // Swap with target slot's piece (kid friendly: always does something)
    const targetPiece = target.querySelector(".piece");
    if (!targetPiece) {
      // If somehow empty, just move
      target.appendChild(piece);
      setMoves(moves + 1);
      maybeWin();
      return;
    }

    fromSlot.appendChild(targetPiece);
    target.appendChild(piece);
    setMoves(moves + 1);
    maybeWin();
  }

  function maybeWin() {
    const placed = slots.map((s) => s.querySelector(".piece"));
    if (placed.some((p) => !p)) return;

    const correct = placed.every((p, idx) => Number(p.dataset.pieceId) === idx);
    if (!correct) return;

    winText.innerHTML = invitationHtml();
    winModal.hidden = false;
  }

  function resetGame() {
    winModal.hidden = true;
    setMoves(0);

    // Clear slots
    slots.forEach((s) => (s.innerHTML = ""));

    const idsBase = Array.from({ length: TOTAL }, (_, i) => i);
    const isSolved = (arr) => arr.every((v, idx) => v === idx);
    let ids = shuffleArray(idsBase);
    while (isSolved(ids)) ids = shuffleArray([...idsBase]);

    ids.forEach((id, idx) => {
      const slot = slots[idx];
      if (!slot) return;
      slot.appendChild(buildPiece(id));
    });
  }

  resetBtn.addEventListener("click", () => resetGame());

  playAgainBtn.addEventListener("click", () => resetGame());
  closeModalBtn.addEventListener("click", () => (winModal.hidden = true));
  winModal.addEventListener("click", (e) => {
    if (e.target === winModal) winModal.hidden = true;
  });

  resetGame();
})();
