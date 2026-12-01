/**
 * ajedrez_corona/js/juego.js
 * ============================================================================
 * CONTROLADOR PRINCIPAL: AJEDREZ DE LA CORONA (BATALLA MEDIEVAL TÁCTIL)
 * ============================================================================
 */
(function () {
  'use strict';

  const {
    ChessGame,
    FILES,
    PIECE_SYMBOLS,
    UNIT_INFO
  } = window.ChessEngine;

  const {
    ARMIES,
    BOARD_THEMES,
    drawPiece,
    renderPreviewCanvas,
    BattleVFX
  } = window.ChessPixelArt;

  const AudioFX = window.ChessAudio;

  const game = new ChessGame();
  const vfx = new BattleVFX();

  const ui = {
    canvas: document.getElementById('chessCanvas'),
    boardWrapper: document.getElementById('boardWrapper'),
    brandCrestCanvas: document.getElementById('brandCrestCanvas'),
    topPlayerBar: document.getElementById('topPlayerBar'),
    topPlayerAvatar: document.getElementById('topPlayerAvatar'),
    topPlayerName: document.getElementById('topPlayerName'),
    topPlayerSide: document.getElementById('topPlayerSide'),
    topCaptured: document.getElementById('topCaptured'),
    topMaterialAdv: document.getElementById('topMaterialAdv'),
    topTurnPill: document.getElementById('topTurnPill'),
    bottomPlayerBar: document.getElementById('bottomPlayerBar'),
    bottomPlayerAvatar: document.getElementById('bottomPlayerAvatar'),
    bottomPlayerName: document.getElementById('bottomPlayerName'),
    bottomPlayerSide: document.getElementById('bottomPlayerSide'),
    bottomCaptured: document.getElementById('bottomCaptured'),
    bottomMaterialAdv: document.getElementById('bottomMaterialAdv'),
    bottomTurnPill: document.getElementById('bottomTurnPill'),
    reviewBanner: document.getElementById('reviewBanner'),
    reviewBannerText: document.getElementById('reviewBannerText'),
    btnReturnLive: document.getElementById('btnReturnLive'),
    moveCountBadge: document.getElementById('moveCountBadge'),
    btnLangES: document.getElementById('btnLangES'),
    btnLangEN: document.getElementById('btnLangEN'),
    statusBanner: document.getElementById('statusBanner'),
    statusText: document.getElementById('statusText'),
    lastMoveSan: document.getElementById('lastMoveSan'),
    lastMoveDesc: document.getElementById('lastMoveDesc'),
    movesList: document.getElementById('movesList'),
    btnStepStart: document.getElementById('btnStepStart'),
    btnStepPrev: document.getElementById('btnStepPrev'),
    btnStepNext: document.getElementById('btnStepNext'),
    btnStepEnd: document.getElementById('btnStepEnd'),
    btnCopyPGN: document.getElementById('btnCopyPGN'),
    btnUndo: document.getElementById('btnUndo'),
    btnFlip: document.getElementById('btnFlip'),
    btnAutoFlip: document.getElementById('btnAutoFlip'),
    btnNewGame: document.getElementById('btnNewGame'),
    themeSelect: document.getElementById('themeSelect'),
    btnLegend: document.getElementById('btnLegend'),
    btnAudio: document.getElementById('btnAudio'),
    btnFullscreen: document.getElementById('btnFullscreen'),
    toast: document.getElementById('toast'),
    promoModal: document.getElementById('promoModal'),
    promoOptions: document.getElementById('promoOptions'),
    legendModal: document.getElementById('legendModal'),
    legendGrid: document.getElementById('legendGrid'),
    btnCloseLegend: document.getElementById('btnCloseLegend'),
    gameOverModal: document.getElementById('gameOverModal'),
    gameOverCanvas: document.getElementById('gameOverCanvas'),
    gameOverTitle: document.getElementById('gameOverTitle'),
    gameOverSubtitle: document.getElementById('gameOverSubtitle'),
    gameOverStats: document.getElementById('gameOverStats'),
    btnGameOverReview: document.getElementById('btnGameOverReview'),
    btnGameOverCopy: document.getElementById('btnGameOverCopy'),
    btnGameOverRematch: document.getElementById('btnGameOverRematch')
  };

  const ctx = ui.canvas.getContext('2d');

  let themeKey = 'piedra';
  let notationLang = 'es';
  let flipped = false;
  let autoFlip = false;

  let boardPixelSize = 560;
  let frameSize = 28;
  let tileSize = 63;

  let selectedSquare = null;
  let legalMovesForSelected = [];
  let wasAlreadySelectedOnDown = false;

  const drag = {
    active: false,
    pointerId: null,
    isTouch: false,
    from: null,
    piece: null,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    startedMoving: false,
    hoverSquare: null
  };

  let reviewIndex = null;
  let pendingPromotion = null;
  let activeAnims = [];
  let screenShake = 0;
  let toastTimer = null;
  let promoCanvases = [];
  let legendCanvases = [];

  function resizeCanvas() {
    const rect = ui.boardWrapper.getBoundingClientRect();
    const availW = Math.max(280, Math.floor(rect.width));
    const availH = window.innerWidth >= 1024 ? Math.max(280, Math.floor(rect.height)) : availW;

    const side = Math.max(280, Math.min(availW, availH, 720));
    boardPixelSize = side;
    frameSize = Math.max(22, Math.round(side * 0.052));
    tileSize = (side - frameSize * 2) / 8;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ui.canvas.style.width = `${side}px`;
    ui.canvas.style.height = `${side}px`;
    ui.canvas.width = Math.round(side * dpr);
    ui.canvas.height = Math.round(side * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function boardToView(row, col) {
    return { vRow: flipped ? 7 - row : row, vCol: flipped ? 7 - col : col };
  }

  function squareCenter(row, col) {
    const { vRow, vCol } = boardToView(row, col);
    return {
      x: frameSize + (vCol + 0.5) * tileSize,
      y: frameSize + (vRow + 0.5) * tileSize
    };
  }

  function clientToCanvas(clientX, clientY) {
    const rect = ui.canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  function canvasToSquare(x, y) {
    const bx = x - frameSize;
    const by = y - frameSize;
    if (bx < 0 || by < 0 || bx >= tileSize * 8 || by >= tileSize * 8) return null;
    const vCol = Math.floor(bx / tileSize);
    const vRow = Math.floor(by / tileSize);
    return { row: flipped ? 7 - vRow : vRow, col: flipped ? 7 - vCol : vCol };
  }

  function getDisplayedBoard() {
    if (reviewIndex === null) return game.board;
    if (reviewIndex === -1) return game.initialSnapshot;
    const rec = game.history[reviewIndex];
    return rec ? rec.boardSnapshot : game.board;
  }

  function getDisplayedLastMove() {
    if (reviewIndex === -1) return null;
    if (reviewIndex !== null) return game.history[reviewIndex] || null;
    return game.history.length > 0 ? game.history[game.history.length - 1] : null;
  }

  function showToast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.add('hidden'), 2400);
  }

  function tryMove(fromRow, fromCol, toRow, toCol, viaDrag) {
    if (reviewIndex !== null) {
      showToast('Pulsa "Volver al directo" para continuar jugando.');
      return false;
    }
    if (game.isGameOver()) return false;

    const legal = game.getLegalMovesForSquare(fromRow, fromCol);
    const matches = legal.filter((m) => m.to.row === toRow && m.to.col === toCol);
    if (matches.length === 0) return false;

    if (matches.some((m) => m.promotion)) {
      const movingPiece = game.getPiece(fromRow, fromCol);
      pendingPromotion = {
        fromRow, fromCol, toRow, toCol,
        color: movingPiece.color,
        viaDrag: Boolean(viaDrag)
      };
      openPromotionModal(movingPiece.color);
      return true;
    }

    commitMove(fromRow, fromCol, toRow, toCol, null, Boolean(viaDrag));
    return true;
  }

  function commitMove(fromRow, fromCol, toRow, toCol, promotionType, viaDrag) {
    const record = game.makeMove(fromRow, fromCol, toRow, toCol, promotionType);
    if (!record) return;

    selectedSquare = null;
    legalMovesForSelected = [];

    const destCenter = squareCenter(record.to.row, record.to.col);
    const isCapture = Boolean(record.captured);
    const san = notationLang === 'en' ? record.sanEN : record.sanES;

    activeAnims = [];
    if (!viaDrag || isCapture || record.castle) {
      const duration = isCapture
        ? 0.34
        : (record.piece.type === 'n' ? 0.30 : (viaDrag ? 0.14 : 0.24));

      activeAnims.push({
        piece: record.placedPiece,
        fromRow: viaDrag && !isCapture ? record.to.row : record.from.row,
        fromCol: viaDrag && !isCapture ? record.to.col : record.from.col,
        toRow: record.to.row,
        toCol: record.to.col,
        progress: 0,
        duration,
        isKnight: record.piece.type === 'n',
        isCapture,
        capturedPiece: record.captured,
        capturedPos: record.capturedPos,
        impactTriggered: false,
        attackerColor: record.color
      });
    } else {
      vfx.spawnDust(destCenter.x, destCenter.y, 7);
    }

    if (record.castle && record.rookFrom && record.rookTo) {
      const rookPiece = game.getPiece(record.rookTo.row, record.rookTo.col);
      if (rookPiece) {
        activeAnims.push({
          piece: rookPiece,
          fromRow: record.rookFrom.row,
          fromCol: record.rookFrom.col,
          toRow: record.rookTo.row,
          toCol: record.rookTo.col,
          progress: 0,
          duration: 0.30,
          isKnight: false,
          isCapture: false
        });
      }
    }

    if (record.promotion) {
      AudioFX.playPromotion();
      vfx.spawnPromotion(destCenter.x, destCenter.y);
    } else if (record.castle) {
      AudioFX.playCastle();
      vfx.spawnDust(destCenter.x, destCenter.y, 12);
    } else if (!isCapture) {
      AudioFX.playMove(record.piece.type);
    }

    if (record.isMate) {
      setTimeout(() => AudioFX.playVictory(), 260);
    } else if (record.isCheck) {
      setTimeout(() => AudioFX.playCheck(), 190);
    } else if (game.isGameOver()) {
      setTimeout(() => AudioFX.playDraw(), 240);
    }

    const floatColor = record.isMate
      ? '#34d399'
      : (record.isCheck ? '#fde047' : (isCapture ? '#fca5a5' : '#fef08a'));
    vfx.spawnFloat(destCenter.x, destCenter.y - tileSize * 0.25, isCapture ? `⚔️ ${san}` : san, floatColor);

    syncAllUI();

    if (autoFlip && !game.isGameOver()) {
      setTimeout(() => {
        flipped = game.turn === 'b';
        syncPlayerBars();
      }, 420);
    }

    if (game.isGameOver()) {
      setTimeout(() => openGameOverModal(), 620);
    }
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    if (!ui.promoModal.classList.contains('hidden')) return;
    if (!ui.legendModal.classList.contains('hidden')) return;

    e.preventDefault();
    const pos = clientToCanvas(e.clientX, e.clientY);
    const sq = canvasToSquare(pos.x, pos.y);
    if (!sq) {
      selectedSquare = null;
      legalMovesForSelected = [];
      return;
    }

    if (reviewIndex !== null) {
      showToast('Estás revisando el historial. Pulsa "Volver al directo" para jugar.');
      return;
    }

    if (game.isGameOver()) return;

    if (selectedSquare) {
      const isTargetLegal = legalMovesForSelected.some(
        (m) => m.to.row === sq.row && m.to.col === sq.col
      );
      if (isTargetLegal) {
        tryMove(selectedSquare.row, selectedSquare.col, sq.row, sq.col, false);
        return;
      }
    }

    const piece = game.getPiece(sq.row, sq.col);
    if (piece && piece.color === game.turn) {
      wasAlreadySelectedOnDown = Boolean(
        selectedSquare && selectedSquare.row === sq.row && selectedSquare.col === sq.col
      );
      selectedSquare = { row: sq.row, col: sq.col };
      legalMovesForSelected = game.getLegalMovesForSquare(sq.row, sq.col);
      AudioFX.playPickup();

      drag.active = true;
      drag.pointerId = e.pointerId;
      drag.isTouch = e.pointerType === 'touch';
      drag.from = { row: sq.row, col: sq.col };
      drag.piece = piece;
      drag.startX = pos.x;
      drag.startY = pos.y;
      drag.curX = pos.x;
      drag.curY = pos.y;
      drag.startedMoving = false;
      drag.hoverSquare = { row: sq.row, col: sq.col };

      if (ui.canvas.setPointerCapture) {
        try { ui.canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      return;
    }

    selectedSquare = null;
    legalMovesForSelected = [];
  }

  function onPointerMove(e) {
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    e.preventDefault();

    const pos = clientToCanvas(e.clientX, e.clientY);
    drag.curX = pos.x;
    drag.curY = pos.y;

    const dist = Math.hypot(pos.x - drag.startX, pos.y - drag.startY);
    if (!drag.startedMoving && dist > 7) {
      drag.startedMoving = true;
      ui.canvas.classList.add('is-dragging');
    }

    if (drag.startedMoving) {
      const touchLift = drag.isTouch ? tileSize * 0.45 : 0;
      drag.hoverSquare = canvasToSquare(pos.x, pos.y - touchLift);
    }
  }

  function finishDrag(e, canceled) {
    if (!drag.active || e.pointerId !== drag.pointerId) return;
    e.preventDefault();

    if (ui.canvas.releasePointerCapture) {
      try { ui.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    ui.canvas.classList.remove('is-dragging');

    const wasDragging = drag.startedMoving;
    const from = drag.from;
    const target = drag.hoverSquare;

    drag.active = false;
    drag.pointerId = null;
    drag.startedMoving = false;
    drag.hoverSquare = null;
    drag.piece = null;

    if (canceled) return;

    if (wasDragging && from && target) {
      if (target.row === from.row && target.col === from.col) return;
      const moved = tryMove(from.row, from.col, target.row, target.col, true);
      if (!moved) AudioFX.playInvalid();
    } else if (!wasDragging && wasAlreadySelectedOnDown) {
      selectedSquare = null;
      legalMovesForSelected = [];
    }
  }

  function drawBoardFrameAndSquares(theme, t) {
    const W = boardPixelSize;
    const F = frameSize;
    const S = tileSize;

    ctx.fillStyle = theme.frameOuter;
    ctx.fillRect(0, 0, W, W);

    ctx.strokeStyle = theme.frameInner;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, W - 4, W - 4);

    ctx.strokeStyle = theme.frameGold;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(F - 2, F - 2, S * 8 + 4, S * 8 + 4);

    ctx.save();
    ctx.fillStyle = theme.coord;
    ctx.font = `800 ${Math.max(11, Math.round(F * 0.5))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < 8; i++) {
      const fileChar = flipped ? FILES[7 - i] : FILES[i];
      const rankChar = flipped ? String(i + 1) : String(8 - i);
      const cx = F + (i + 0.5) * S;
      const cy = F + (i + 0.5) * S;

      ctx.globalAlpha = 0.92;
      ctx.fillText(fileChar, cx, W - F * 0.48);
      ctx.globalAlpha = 0.45;
      ctx.fillText(fileChar, cx, F * 0.5);

      ctx.globalAlpha = 0.92;
      ctx.fillText(rankChar, F * 0.5, cy);
      ctx.globalAlpha = 0.45;
      ctx.fillText(rankChar, W - F * 0.48, cy);
    }
    ctx.restore();

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const { vRow, vCol } = boardToView(r, c);
        const x = F + vCol * S;
        const y = F + vRow * S;
        const isLight = (r + c) % 2 === 0;

        ctx.fillStyle = isLight ? theme.light : theme.dark;
        ctx.fillRect(x, y, S + 0.5, S + 0.5);

        ctx.fillStyle = isLight ? theme.lightAccent : theme.darkAccent;
        ctx.fillRect(x, y + S - 3, S, 3);
        ctx.fillRect(x + S - 3, y, 3, S);
      }
    }

    const lastMove = getDisplayedLastMove();
    if (lastMove) {
      [lastMove.from, lastMove.to].forEach((sq, idx) => {
        const { vRow, vCol } = boardToView(sq.row, sq.col);
        ctx.fillStyle = idx === 1 ? 'rgba(245, 198, 70, 0.36)' : 'rgba(245, 198, 70, 0.20)';
        ctx.fillRect(F + vCol * S, F + vRow * S, S, S);
      });
    }

    const displayBoard = getDisplayedBoard();
    const checkColor = reviewIndex === null
      ? (game.status === 'check' || game.status === 'checkmate' ? game.turn : null)
      : (lastMove && (lastMove.isCheck || lastMove.isMate) ? (lastMove.color === 'w' ? 'b' : 'w') : null);

    if (checkColor) {
      const kPos = game.findKing(checkColor, displayBoard);
      if (kPos) {
        const { vRow, vCol } = boardToView(kPos.row, kPos.col);
        const x = F + vCol * S;
        const y = F + vRow * S;
        const pulse = 0.45 + 0.32 * Math.sin(t * 7);
        const grad = ctx.createRadialGradient(x + S / 2, y + S / 2, S * 0.1, x + S / 2, y + S / 2, S * 0.62);
        grad.addColorStop(0, `rgba(239, 68, 68, ${pulse})`);
        grad.addColorStop(1, 'rgba(185, 28, 28, 0.05)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, S, S);
        ctx.strokeStyle = `rgba(252, 165, 165, ${pulse + 0.2})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, S - 4, S - 4);
      }
    }

    if (selectedSquare && reviewIndex === null) {
      const { vRow, vCol } = boardToView(selectedSquare.row, selectedSquare.col);
      const sx = F + vCol * S;
      const sy = F + vRow * S;
      ctx.fillStyle = 'rgba(245, 204, 102, 0.34)';
      ctx.fillRect(sx, sy, S, S);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 2, sy + 2, S - 4, S - 4);

      const seenTargets = new Set();
      for (let i = 0; i < legalMovesForSelected.length; i++) {
        const m = legalMovesForSelected[i];
        const key = `${m.to.row}_${m.to.col}`;
        if (seenTargets.has(key)) continue;
        seenTargets.add(key);

        const tv = boardToView(m.to.row, m.to.col);
        const tx = F + tv.vCol * S;
        const ty = F + tv.vRow * S;
        const tcx = tx + S / 2;
        const tcy = ty + S / 2;

        const isHovered = Boolean(
          drag.active && drag.startedMoving && drag.hoverSquare &&
          drag.hoverSquare.row === m.to.row && drag.hoverSquare.col === m.to.col
        );

        if (isHovered) {
          ctx.fillStyle = m.capture ? 'rgba(239, 68, 68, 0.42)' : 'rgba(16, 185, 129, 0.36)';
          ctx.fillRect(tx, ty, S, S);
          ctx.strokeStyle = m.capture ? '#fca5a5' : '#6ee7b7';
          ctx.lineWidth = 3;
          ctx.strokeRect(tx + 2, ty + 2, S - 4, S - 4);
        }

        if (m.capture) {
          const corner = Math.max(10, S * 0.24);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(tx + 4, ty + corner); ctx.lineTo(tx + 4, ty + 4); ctx.lineTo(tx + corner, ty + 4);
          ctx.moveTo(tx + S - corner, ty + 4); ctx.lineTo(tx + S - 4, ty + 4); ctx.lineTo(tx + S - 4, ty + corner);
          ctx.moveTo(tx + 4, ty + S - corner); ctx.lineTo(tx + 4, ty + S - 4); ctx.lineTo(tx + corner, ty + S - 4);
          ctx.moveTo(tx + S - corner, ty + S - 4); ctx.lineTo(tx + S - 4, ty + S - 4); ctx.lineTo(tx + S - 4, ty + S - corner);
          ctx.stroke();
        } else if (m.castle) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(tcx, tcy, S * 0.24, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
          ctx.fill();
        } else {
          const rad = Math.max(6, S * 0.145);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
          ctx.beginPath();
          ctx.arc(tcx, tcy + 1, rad + 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isHovered ? '#34d399' : '#f5cc66';
          ctx.beginPath();
          ctx.arc(tcx, tcy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function renderFrame(ts, dt) {
    const t = ts / 1000;
    const theme = BOARD_THEMES[themeKey] || BOARD_THEMES.piedra;

    for (let i = activeAnims.length - 1; i >= 0; i--) {
      const a = activeAnims[i];
      a.progress += dt / a.duration;
      if (a.isCapture && !a.impactTriggered && a.progress >= 0.65) {
        a.impactTriggered = true;
        const cPos = a.capturedPos
          ? squareCenter(a.capturedPos.row, a.capturedPos.col)
          : squareCenter(a.toRow, a.toCol);
        vfx.spawnClash(cPos.x, cPos.y, a.attackerColor);
        AudioFX.playCapture();
        screenShake = 0.16;
      }
      if (a.progress >= 1) {
        if (!a.isCapture) {
          const dest = squareCenter(a.toRow, a.toCol);
          vfx.spawnDust(dest.x, dest.y, a.isKnight ? 10 : 5);
        }
        activeAnims.splice(i, 1);
      }
    }

    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt);
    vfx.update(dt);

    ctx.save();
    if (screenShake > 0) {
      const mag = screenShake * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawBoardFrameAndSquares(theme, t);

    const hiddenDestKeys = new Set();
    for (let i = 0; i < activeAnims.length; i++) {
      hiddenDestKeys.add(`${activeAnims[i].toRow}_${activeAnims[i].toCol}`);
    }

    const displayBoard = getDisplayedBoard();

    for (let vRow = 0; vRow < 8; vRow++) {
      for (let vCol = 0; vCol < 8; vCol++) {
        const r = flipped ? 7 - vRow : vRow;
        const c = flipped ? 7 - vCol : vCol;
        const piece = displayBoard[r][c];
        if (!piece) continue;
        if (drag.active && drag.startedMoving && drag.from && drag.from.row === r && drag.from.col === c) continue;
        if (reviewIndex === null && hiddenDestKeys.has(`${r}_${c}`)) continue;

        const center = squareCenter(r, c);
        const isSel = Boolean(reviewIndex === null && selectedSquare && selectedSquare.row === r && selectedSquare.col === c);

        drawPiece(ctx, piece, center.x, center.y, tileSize, {
          t,
          state: isSel ? 'selected' : 'idle',
          scale: isSel ? 1.07 : 1,
          liftY: isSel ? tileSize * 0.05 : 0
        });
      }
    }

    for (let i = 0; i < activeAnims.length; i++) {
      const a = activeAnims[i];
      const p = Math.min(1, a.progress);
      const ease = 1 - Math.pow(1 - p, 3);
      const fromPt = squareCenter(a.fromRow, a.fromCol);
      const toPt = squareCenter(a.toRow, a.toCol);

      if (a.isCapture && !a.impactTriggered && a.capturedPiece && a.capturedPos) {
        const defPt = squareCenter(a.capturedPos.row, a.capturedPos.col);
        drawPiece(ctx, a.capturedPiece, defPt.x, defPt.y, tileSize, {
          t,
          state: 'idle',
          alpha: p > 0.5 ? 1 - (p - 0.5) * 2.5 : 1
        });
      }

      const cx = fromPt.x + (toPt.x - fromPt.x) * ease;
      const cy = fromPt.y + (toPt.y - fromPt.y) * ease;
      const arcLift = a.isKnight
        ? Math.sin(p * Math.PI) * tileSize * 0.48
        : Math.sin(p * Math.PI) * tileSize * 0.14;

      const animState = a.isCapture && p > 0.35 ? 'attack' : 'move';
      drawPiece(ctx, a.piece, cx, cy, tileSize, {
        t,
        state: animState,
        liftY: arcLift,
        scale: a.isCapture && p > 0.4 && p < 0.8 ? 1.12 : 1.04,
        shadowScale: 1 - (arcLift / (tileSize * 1.1))
      });
    }

    if (drag.active && drag.startedMoving && drag.piece) {
      const touchLift = drag.isTouch ? tileSize * 0.45 : tileSize * 0.12;
      drawPiece(ctx, drag.piece, drag.curX, drag.curY, tileSize, {
        t,
        state: 'selected',
        scale: 1.16,
        liftY: touchLift,
        shadowScale: 0.72
      });
    }

    vfx.draw(ctx);
    ctx.restore();

    renderPreviewCanvas(ui.brandCrestCanvas, 'w', 'n', t, 'idle');
    const topColor = flipped ? 'w' : 'b';
    const bottomColor = flipped ? 'b' : 'w';
    renderPreviewCanvas(ui.topPlayerAvatar, topColor, 'k', t, game.turn === topColor ? 'selected' : 'idle');
    renderPreviewCanvas(ui.bottomPlayerAvatar, bottomColor, 'k', t, game.turn === bottomColor ? 'selected' : 'idle');

    if (!ui.promoModal.classList.contains('hidden')) {
      for (let i = 0; i < promoCanvases.length; i++) {
        renderPreviewCanvas(promoCanvases[i].canvas, promoCanvases[i].color, promoCanvases[i].type, t, 'selected');
      }
    }
    if (!ui.legendModal.classList.contains('hidden')) {
      for (let i = 0; i < legendCanvases.length; i++) {
        renderPreviewCanvas(legendCanvases[i].canvas, legendCanvases[i].color, legendCanvases[i].type, t, 'idle');
      }
    }
    if (!ui.gameOverModal.classList.contains('hidden')) {
      renderPreviewCanvas(ui.gameOverCanvas, game.winner || 'w', 'k', t, 'selected');
    }
  }

  function syncPlayerBars() {
    const cap = game.getCapturedSummary();
    const topColor = flipped ? 'w' : 'b';
    const botColor = flipped ? 'b' : 'w';

    applyBar(ui.topPlayerBar, ui.topPlayerName, ui.topPlayerSide, ui.topCaptured, ui.topMaterialAdv, ui.topTurnPill, topColor, cap);
    applyBar(ui.bottomPlayerBar, ui.bottomPlayerName, ui.bottomPlayerSide, ui.bottomCaptured, ui.bottomMaterialAdv, ui.bottomTurnPill, botColor, cap);
  }

  function applyBar(barEl, nameEl, sideEl, capEl, advEl, turnEl, color, capSummary) {
    const isWhite = color === 'w';
    barEl.dataset.color = color;
    nameEl.textContent = ARMIES[color].name;
    sideEl.textContent = isWhite ? 'Blancas' : 'Negras';
    sideEl.className = `side-tag ${isWhite ? 'light' : 'dark'}`;

    const isActive = !game.isGameOver() && game.turn === color && reviewIndex === null;
    const isInCheck = (game.status === 'check' || game.status === 'checkmate') && game.turn === color;

    barEl.classList.toggle('active-turn', isActive);
    barEl.classList.toggle('in-check', isInCheck);

    if (isInCheck) {
      turnEl.textContent = game.status === 'checkmate' ? '💀 MATE' : '⚠️ ¡JAQUE!';
      turnEl.className = 'turn-pill check';
    } else if (isActive) {
      turnEl.textContent = '⚔️ TURNO';
      turnEl.className = 'turn-pill';
    } else {
      turnEl.className = 'turn-pill hidden';
    }

    const capturedPieces = isWhite ? capSummary.capturedByWhite : capSummary.capturedByBlack;
    if (capturedPieces.length === 0) {
      capEl.innerHTML = '<span class="cap-empty">Sin capturas</span>';
    } else {
      capEl.innerHTML = capturedPieces
        .map((p) => `<span class="cap-piece" title="${UNIT_INFO[p.type].medieval}">${PIECE_SYMBOLS[p.color][p.type]}</span>`)
        .join('');
    }

    const adv = isWhite ? capSummary.advantageWhite : capSummary.advantageBlack;
    if (adv > 0) {
      advEl.textContent = `+${adv}`;
      advEl.classList.remove('hidden');
    } else {
      advEl.classList.add('hidden');
    }
  }

  function syncStatusBanner() {
    ui.statusBanner.className = 'status-banner';
    const turnName = game.turn === 'w' ? 'Blancas' : 'Negras';

    if (game.status === 'checkmate') {
      const winnerName = game.winner === 'w' ? 'las Blancas (Reino de Marfil)' : 'las Negras (Legión Obsidiana)';
      ui.statusBanner.classList.add('is-over');
      ui.statusText.textContent = `🏆 ¡Jaque Mate! Victoria para ${winnerName}`;
    } else if (game.status === 'stalemate') {
      ui.statusBanner.classList.add('is-over');
      ui.statusText.textContent = '🤝 Tablas por ahogado (sin jugadas legales)';
    } else if (game.status === 'draw_material') {
      ui.statusBanner.classList.add('is-over');
      ui.statusText.textContent = '🤝 Tablas por material insuficiente';
    } else if (game.status === 'draw_50') {
      ui.statusBanner.classList.add('is-over');
      ui.statusText.textContent = '🤝 Tablas por regla de 50 movimientos';
    } else if (game.status === 'draw_repetition') {
      ui.statusBanner.classList.add('is-over');
      ui.statusText.textContent = '🤝 Tablas por triple repetición';
    } else if (game.status === 'check') {
      ui.statusBanner.classList.add('is-check', `turn-${game.turn}`);
      ui.statusText.textContent = `⚠️ ¡JAQUE! Turno de ${turnName} · Jugada ${game.fullMoveNumber}`;
    } else {
      ui.statusBanner.classList.add(`turn-${game.turn}`);
      ui.statusText.textContent = `Turno de las ${turnName} · Jugada ${game.fullMoveNumber}`;
    }
  }

  function syncScoresheet() {
    const totalHalfMoves = game.history.length;
    ui.moveCountBadge.textContent = totalHalfMoves === 1 ? '1 jugada' : `${totalHalfMoves} jugadas`;

    const shownMove = getDisplayedLastMove();
    if (shownMove) {
      ui.lastMoveSan.textContent = notationLang === 'en' ? shownMove.sanEN : shownMove.sanES;
      ui.lastMoveDesc.textContent = `${shownMove.color === 'w' ? 'Blancas' : 'Negras'}: ${shownMove.description}`;
    } else {
      ui.lastMoveSan.textContent = '—';
      ui.lastMoveDesc.textContent = 'Mueve un Lancero o Caballero blanco para iniciar la partida.';
    }

    if (reviewIndex !== null) {
      ui.reviewBanner.classList.remove('hidden');
      if (reviewIndex === -1) {
        ui.reviewBannerText.textContent = '👁️ Posición inicial';
      } else {
        const m = game.history[reviewIndex];
        const san = notationLang === 'en' ? m.sanEN : m.sanES;
        ui.reviewBannerText.textContent = `👁️ Jugada ${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${san}`;
      }
    } else {
      ui.reviewBanner.classList.add('hidden');
    }

    if (totalHalfMoves === 0) {
      ui.movesList.innerHTML = `
        <div class="moves-empty">
          Los movimientos aparecerán aquí en notación algebraica estándar (ej. <code>1. e4 e5</code>, <code>2. Cf3 Cc6</code>).
        </div>
      `;
    } else {
      const activeIdx = reviewIndex === null ? totalHalfMoves - 1 : reviewIndex;
      let html = '';
      for (let i = 0; i < totalHalfMoves; i += 2) {
        const wMove = game.history[i];
        const bMove = game.history[i + 1] || null;
        html += `<div class="move-row">`;
        html += `<span class="move-num">${wMove.moveNumber}.</span>`;
        html += renderMoveCell(wMove, i, activeIdx === i);
        html += bMove ? renderMoveCell(bMove, i + 1, activeIdx === i + 1) : `<span class="move-placeholder">…</span>`;
        html += `</div>`;
      }
      ui.movesList.innerHTML = html;

      if (reviewIndex === null) {
        ui.movesList.scrollTop = ui.movesList.scrollHeight;
      } else {
        const activeBtn = ui.movesList.querySelector('.move-cell.is-active');
        if (activeBtn) activeBtn.scrollIntoView({ block: 'nearest' });
      }
    }

    ui.btnUndo.disabled = totalHalfMoves === 0;
    ui.btnCopyPGN.disabled = totalHalfMoves === 0;
    ui.btnStepStart.disabled = totalHalfMoves === 0 || reviewIndex === -1;
    ui.btnStepPrev.disabled = totalHalfMoves === 0 || reviewIndex === -1;
    ui.btnStepNext.disabled = reviewIndex === null;
    ui.btnStepEnd.disabled = reviewIndex === null;
  }

  function renderMoveCell(move, idx, isActive) {
    const san = notationLang === 'en' ? move.sanEN : move.sanES;
    const glyph = PIECE_SYMBOLS[move.color][move.piece.type];
    const cls = [
      'move-cell',
      isActive ? 'is-active' : '',
      move.captured ? 'is-capture' : '',
      move.isCheck && !move.isMate ? 'is-check' : '',
      move.isMate ? 'is-mate' : ''
    ].filter(Boolean).join(' ');

    return `
      <button type="button" class="${cls}" data-move-idx="${idx}" title="${move.description}">
        <span class="move-san">${san}</span>
        <span class="move-glyph" aria-hidden="true">${glyph}</span>
      </button>
    `;
  }

  function syncAllUI() {
    syncPlayerBars();
    syncStatusBanner();
    syncScoresheet();
  }

  function openPromotionModal(color) {
    const choices = ['q', 'r', 'b', 'n'];
    ui.promoOptions.innerHTML = '';
    promoCanvases = [];

    choices.forEach((type) => {
      const info = UNIT_INFO[type];
      const letter = notationLang === 'en' ? info.letterEN : info.letterES;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'promo-option';

      const cv = document.createElement('canvas');
      cv.width = 64;
      cv.height = 70;
      promoCanvases.push({ canvas: cv, color, type });

      const title = document.createElement('strong');
      title.textContent = info.medieval;

      const sub = document.createElement('span');
      sub.textContent = `${info.chess} (=${letter})`;

      btn.appendChild(cv);
      btn.appendChild(title);
      btn.appendChild(sub);

      btn.addEventListener('click', () => {
        ui.promoModal.classList.add('hidden');
        if (pendingPromotion) {
          const p = pendingPromotion;
          pendingPromotion = null;
          commitMove(p.fromRow, p.fromCol, p.toRow, p.toCol, type, p.viaDrag);
        }
      });

      ui.promoOptions.appendChild(btn);
    });

    ui.promoModal.classList.remove('hidden');
  }

  function buildLegendModal() {
    const order = ['k', 'q', 'r', 'b', 'n', 'p'];
    ui.legendGrid.innerHTML = '';
    legendCanvases = [];

    order.forEach((type) => {
      const info = UNIT_INFO[type];
      const item = document.createElement('div');
      item.className = 'legend-item';

      const sprites = document.createElement('div');
      sprites.className = 'legend-sprites';

      ['w', 'b'].forEach((col) => {
        const cv = document.createElement('canvas');
        cv.width = 44;
        cv.height = 48;
        sprites.appendChild(cv);
        legendCanvases.push({ canvas: cv, color: col, type });
      });

      const copy = document.createElement('div');
      copy.className = 'legend-copy';
      copy.innerHTML = `
        <strong>${info.medieval} (${info.chess})</strong>
        <span class="legend-code">Notación ES: ${info.letterES} · FIDE: ${info.letterEN}</span>
        <p>${info.desc}</p>
      `;

      item.appendChild(sprites);
      item.appendChild(copy);
      ui.legendGrid.appendChild(item);
    });
  }

  function openGameOverModal() {
    if (game.status === 'checkmate') {
      const wWin = game.winner === 'w';
      ui.gameOverTitle.textContent = '🏆 ¡JAQUE MATE!';
      ui.gameOverSubtitle.textContent = wWin
        ? 'El Reino de Marfil (Blancas) conquista la corona.'
        : 'La Legión Obsidiana (Negras) conquista la corona.';
    } else if (game.status === 'stalemate') {
      ui.gameOverTitle.textContent = '🤝 TABLAS POR AHOGADO';
      ui.gameOverSubtitle.textContent = 'El bando en turno no tiene movimientos legales y su Rey no está en jaque.';
    } else if (game.status === 'draw_material') {
      ui.gameOverTitle.textContent = '🤝 TABLAS';
      ui.gameOverSubtitle.textContent = 'Material insuficiente para dar jaque mate.';
    } else if (game.status === 'draw_repetition') {
      ui.gameOverTitle.textContent = '🤝 TABLAS';
      ui.gameOverSubtitle.textContent = 'La misma posición se ha repetido tres veces.';
    } else {
      ui.gameOverTitle.textContent = '🤝 TABLAS';
      ui.gameOverSubtitle.textContent = 'Se han alcanzado 50 movimientos sin capturas ni avances de peón.';
    }

    const totalMoves = game.history.length;
    const captures = game.history.filter((m) => m.captured).length;
    ui.gameOverStats.textContent = `Jugadas registradas: ${totalMoves} · Capturas totales: ${captures}`;
    ui.gameOverModal.classList.remove('hidden');
  }

  function setReviewIndex(idx) {
    if (game.history.length === 0) {
      reviewIndex = null;
    } else if (idx === null || idx >= game.history.length - 1) {
      reviewIndex = null;
    } else {
      reviewIndex = Math.max(-1, idx);
    }
    selectedSquare = null;
    legalMovesForSelected = [];
    syncAllUI();
  }

  function copyPGNToClipboard() {
    const pgn = game.getPGN(notationLang);
    if (!pgn) {
      showToast('Todavía no hay movimientos para copiar.');
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(pgn)
        .then(() => showToast('📋 Notación PGN copiada al portapapeles'))
        .catch(() => showToast(pgn));
    } else {
      showToast(pgn);
    }
  }

  function resetMatch() {
    game.reset();
    activeAnims = [];
    selectedSquare = null;
    legalMovesForSelected = [];
    reviewIndex = null;
    pendingPromotion = null;
    ui.promoModal.classList.add('hidden');
    ui.gameOverModal.classList.add('hidden');
    if (autoFlip) flipped = false;
    AudioFX.playClick();
    syncAllUI();
    showToast('⚔️ Nueva batalla iniciada · Mueven las Blancas');
  }

  function bindEvents() {
    ui.canvas.addEventListener('pointerdown', onPointerDown);
    ui.canvas.addEventListener('pointermove', onPointerMove);
    ui.canvas.addEventListener('pointerup', (e) => finishDrag(e, false));
    ui.canvas.addEventListener('pointercancel', (e) => finishDrag(e, true));

    ui.movesList.addEventListener('click', (e) => {
      const btn = e.target.closest('.move-cell');
      if (!btn) return;
      const idx = parseInt(btn.dataset.moveIdx, 10);
      if (Number.isNaN(idx)) return;
      AudioFX.playClick();
      setReviewIndex(idx === game.history.length - 1 ? null : idx);
    });

    ui.btnReturnLive.addEventListener('click', () => { AudioFX.playClick(); setReviewIndex(null); });
    ui.btnStepStart.addEventListener('click', () => { AudioFX.playClick(); setReviewIndex(-1); });
    ui.btnStepPrev.addEventListener('click', () => {
      AudioFX.playClick();
      const cur = reviewIndex === null ? game.history.length - 1 : reviewIndex;
      setReviewIndex(cur - 1);
    });
    ui.btnStepNext.addEventListener('click', () => {
      if (reviewIndex === null) return;
      AudioFX.playClick();
      setReviewIndex(reviewIndex + 1);
    });
    ui.btnStepEnd.addEventListener('click', () => { AudioFX.playClick(); setReviewIndex(null); });

    ui.btnLangES.addEventListener('click', () => {
      notationLang = 'es';
      ui.btnLangES.classList.add('active');
      ui.btnLangEN.classList.remove('active');
      AudioFX.playClick();
      syncScoresheet();
    });

    ui.btnLangEN.addEventListener('click', () => {
      notationLang = 'en';
      ui.btnLangEN.classList.add('active');
      ui.btnLangES.classList.remove('active');
      AudioFX.playClick();
      syncScoresheet();
    });

    ui.btnCopyPGN.addEventListener('click', () => { AudioFX.playClick(); copyPGNToClipboard(); });

    ui.btnUndo.addEventListener('click', () => {
      const undone = game.undo();
      if (!undone) return;
      reviewIndex = null;
      selectedSquare = null;
      legalMovesForSelected = [];
      activeAnims = [];
      ui.gameOverModal.classList.add('hidden');
      AudioFX.playUndo();
      if (autoFlip) flipped = game.turn === 'b';
      syncAllUI();
      showToast(`↩ Deshecha jugada ${notationLang === 'en' ? undone.sanEN : undone.sanES}`);
    });

    ui.btnFlip.addEventListener('click', () => { flipped = !flipped; AudioFX.playClick(); syncPlayerBars(); });

    ui.btnAutoFlip.addEventListener('click', () => {
      autoFlip = !autoFlip;
      ui.btnAutoFlip.classList.toggle('is-on', autoFlip);
      ui.btnAutoFlip.setAttribute('aria-pressed', String(autoFlip));
      ui.btnAutoFlip.textContent = autoFlip ? '🧭 Auto-giro: On' : '🧭 Auto-giro: Off';
      AudioFX.playClick();
      if (autoFlip) { flipped = game.turn === 'b'; syncPlayerBars(); }
    });

    ui.btnNewGame.addEventListener('click', resetMatch);
    ui.themeSelect.addEventListener('change', (e) => { themeKey = e.target.value; AudioFX.playClick(); });
    ui.btnAudio.addEventListener('click', () => { ui.btnAudio.textContent = AudioFX.toggle() ? '🔊' : '🔇'; });
    ui.btnLegend.addEventListener('click', () => { AudioFX.playClick(); ui.legendModal.classList.remove('hidden'); });
    ui.btnCloseLegend.addEventListener('click', () => { AudioFX.playClick(); ui.legendModal.classList.add('hidden'); });
    ui.legendModal.addEventListener('click', (e) => { if (e.target === ui.legendModal) ui.legendModal.classList.add('hidden'); });
    ui.btnGameOverReview.addEventListener('click', () => { AudioFX.playClick(); ui.gameOverModal.classList.add('hidden'); });
    ui.btnGameOverCopy.addEventListener('click', () => { AudioFX.playClick(); copyPGNToClipboard(); });
    ui.btnGameOverRematch.addEventListener('click', resetMatch);

    function syncFullscreen() {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      ui.btnFullscreen.textContent = isFs ? '🗗 Salir' : '⛶ Pantalla';
      setTimeout(resizeCanvas, 80);
    }

    ui.btnFullscreen.addEventListener('click', () => {
      const el = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        const fn = el.requestFullscreen || el.webkitRequestFullscreen;
        if (fn) Promise.resolve(fn.call(el)).catch(() => {});
      } else {
        const fn = document.exitFullscreen || document.webkitExitFullscreen;
        if (fn) Promise.resolve(fn.call(document)).catch(() => {});
      }
    });

    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);

    window.addEventListener('resize', resizeCanvas);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => resizeCanvas());
      ro.observe(ui.boardWrapper);
    }
  }

  function init() {
    buildLegendModal();
    bindEvents();
    resizeCanvas();
    syncAllUI();

    let lastTs = performance.now();
    function loop(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      renderFrame(ts, dt);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  init();
})();
