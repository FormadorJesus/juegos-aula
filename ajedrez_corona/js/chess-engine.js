/**
 * ajedrez_corona/js/chess-engine.js
 * ============================================================================
 * MOTOR COMPLETO DE AJEDREZ LEGAL + NOTACIÓN ALGEBRAICA (ESPAÑOL E INTERNACIONAL)
 * ============================================================================
 */
(function (root) {
  'use strict';

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  const PIECE_LETTERS_ES = { k: 'R', q: 'D', r: 'T', b: 'A', n: 'C', p: '' };
  const PIECE_LETTERS_EN = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: '' };

  const PIECE_SYMBOLS = {
    w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
    b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
  };

  const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  const UNIT_INFO = {
    p: {
      medieval: 'Lancero',
      chess: 'Peón',
      letterES: 'Peón',
      letterEN: 'Pawn',
      desc: 'Avanza 1 casilla (o 2 desde su posición inicial) y ataca en diagonal. Al llegar al extremo corona.'
    },
    n: {
      medieval: 'Caballero',
      chess: 'Caballo',
      letterES: 'C',
      letterEN: 'N',
      desc: 'Salta en forma de L (2+1 casillas). Es la única unidad capaz de saltar sobre otras tropas.'
    },
    b: {
      medieval: 'Alfil Mago',
      chess: 'Alfil',
      letterES: 'A',
      letterEN: 'B',
      desc: 'Se desliza cualquier número de casillas libres en diagonal, siempre sobre el mismo color.'
    },
    r: {
      medieval: 'Torre Bastión',
      chess: 'Torre',
      letterES: 'T',
      letterEN: 'R',
      desc: 'Avanza en línea recta por filas y columnas. Participa en el enroque junto al Rey.'
    },
    q: {
      medieval: 'Reina Guerrera',
      chess: 'Dama',
      letterES: 'D',
      letterEN: 'Q',
      desc: 'Combina el poder de la Torre y el Alfil: domina filas, columnas y diagonales.'
    },
    k: {
      medieval: 'Rey Comandante',
      chess: 'Rey',
      letterES: 'R',
      letterEN: 'K',
      desc: 'Se mueve 1 casilla en cualquier dirección (o 2 en el enroque). Protegerlo decide la batalla.'
    }
  };

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function opponent(color) {
    return color === 'w' ? 'b' : 'w';
  }

  function toAlgebraic(row, col) {
    return FILES[col] + String(8 - row);
  }

  function fromAlgebraic(sq) {
    if (!sq || sq.length !== 2) return null;
    const col = FILES.indexOf(sq[0]);
    const row = 8 - parseInt(sq[1], 10);
    if (!inBounds(row, col)) return null;
    return { row, col };
  }

  function clonePiece(p) {
    return p ? { color: p.color, type: p.type, id: p.id } : null;
  }

  function cloneBoard(board) {
    const copy = new Array(8);
    for (let r = 0; r < 8; r++) {
      copy[r] = new Array(8);
      for (let c = 0; c < 8; c++) {
        copy[r][c] = clonePiece(board[r][c]);
      }
    }
    return copy;
  }

  class ChessGame {
    constructor() {
      this.nextPieceId = 1;
      this.reset();
    }

    reset() {
      this.nextPieceId = 1;
      this.board = Array.from({ length: 8 }, () => new Array(8).fill(null));
      const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
      for (let c = 0; c < 8; c++) {
        this.board[0][c] = { color: 'b', type: backRank[c], id: this.nextPieceId++ };
        this.board[1][c] = { color: 'b', type: 'p', id: this.nextPieceId++ };
        this.board[6][c] = { color: 'w', type: 'p', id: this.nextPieceId++ };
        this.board[7][c] = { color: 'w', type: backRank[c], id: this.nextPieceId++ };
      }

      this.turn = 'w';
      this.castling = { wK: true, wQ: true, bK: true, bQ: true };
      this.enPassant = null;
      this.halfMoveClock = 0;
      this.fullMoveNumber = 1;
      this.history = [];
      this.initialSnapshot = cloneBoard(this.board);
      this.positionCounts = new Map();
      this.status = 'playing';
      this.winner = null;

      this._recordPosition();
    }

    getPiece(row, col) {
      if (!inBounds(row, col)) return null;
      return this.board[row][col];
    }

    getPositionKey() {
      let key = '';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          key += p ? (p.color + p.type) : '..';
        }
      }
      const cast = (this.castling.wK ? 'K' : '') +
                   (this.castling.wQ ? 'Q' : '') +
                   (this.castling.bK ? 'k' : '') +
                   (this.castling.bQ ? 'q' : '');
      const ep = this.enPassant ? toAlgebraic(this.enPassant.row, this.enPassant.col) : '-';
      return `${key}|${this.turn}|${cast}|${ep}`;
    }

    _recordPosition() {
      const key = this.getPositionKey();
      this.positionCounts.set(key, (this.positionCounts.get(key) || 0) + 1);
      return key;
    }

    _unrecordPosition(key) {
      const count = this.positionCounts.get(key) || 0;
      if (count <= 1) {
        this.positionCounts.delete(key);
      } else {
        this.positionCounts.set(key, count - 1);
      }
    }

    findKing(color, board) {
      const b = board || this.board;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = b[r][c];
          if (p && p.color === color && p.type === 'k') {
            return { row: r, col: c };
          }
        }
      }
      return null;
    }

    isSquareAttacked(row, col, byColor, board) {
      const b = board || this.board;

      const pawnSourceRow = byColor === 'w' ? row + 1 : row - 1;
      if (inBounds(pawnSourceRow, col - 1)) {
        const p = b[pawnSourceRow][col - 1];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
      if (inBounds(pawnSourceRow, col + 1)) {
        const p = b[pawnSourceRow][col + 1];
        if (p && p.color === byColor && p.type === 'p') return true;
      }

      const knightOffsets = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
      ];
      for (let i = 0; i < knightOffsets.length; i++) {
        const nr = row + knightOffsets[i][0];
        const nc = col + knightOffsets[i][1];
        if (inBounds(nr, nc)) {
          const p = b[nr][nc];
          if (p && p.color === byColor && p.type === 'n') return true;
        }
      }

      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = row + dr;
          const nc = col + dc;
          if (inBounds(nr, nc)) {
            const p = b[nr][nc];
            if (p && p.color === byColor && p.type === 'k') return true;
          }
        }
      }

      const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let d = 0; d < 4; d++) {
        let nr = row + ortho[d][0];
        let nc = col + ortho[d][1];
        while (inBounds(nr, nc)) {
          const p = b[nr][nc];
          if (p) {
            if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
            break;
          }
          nr += ortho[d][0];
          nc += ortho[d][1];
        }
      }

      const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      for (let d = 0; d < 4; d++) {
        let nr = row + diag[d][0];
        let nc = col + diag[d][1];
        while (inBounds(nr, nc)) {
          const p = b[nr][nc];
          if (p) {
            if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
            break;
          }
          nr += diag[d][0];
          nc += diag[d][1];
        }
      }

      return false;
    }

    isInCheck(color, board) {
      const b = board || this.board;
      const king = this.findKing(color, b);
      if (!king) return false;
      return this.isSquareAttacked(king.row, king.col, opponent(color), b);
    }

    _generatePseudoMovesForSquare(row, col) {
      const piece = this.board[row][col];
      if (!piece) return [];
      const moves = [];
      const color = piece.color;
      const opp = opponent(color);

      if (piece.type === 'p') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        const promoRow = color === 'w' ? 0 : 7;

        const r1 = row + dir;
        if (inBounds(r1, col) && !this.board[r1][col]) {
          if (r1 === promoRow) {
            ['q', 'r', 'b', 'n'].forEach((prom) => {
              moves.push({ from: { row, col }, to: { row: r1, col }, promotion: prom });
            });
          } else {
            moves.push({ from: { row, col }, to: { row: r1, col } });
          }

          const r2 = row + dir * 2;
          if (row === startRow && inBounds(r2, col) && !this.board[r2][col]) {
            moves.push({ from: { row, col }, to: { row: r2, col }, doublePawn: true });
          }
        }

        [-1, 1].forEach((dc) => {
          const nc = col + dc;
          if (!inBounds(r1, nc)) return;
          const target = this.board[r1][nc];
          if (target && target.color === opp) {
            if (r1 === promoRow) {
              ['q', 'r', 'b', 'n'].forEach((prom) => {
                moves.push({ from: { row, col }, to: { row: r1, col: nc }, promotion: prom, capture: true });
              });
            } else {
              moves.push({ from: { row, col }, to: { row: r1, col: nc }, capture: true });
            }
          } else if (this.enPassant && this.enPassant.row === r1 && this.enPassant.col === nc) {
            moves.push({
              from: { row, col },
              to: { row: r1, col: nc },
              capture: true,
              enPassantCapture: true,
              capturedPos: { row, col: nc }
            });
          }
        });
      } else if (piece.type === 'n') {
        const offsets = [
          [-2, -1], [-2, 1], [-1, -2], [-1, 2],
          [1, -2], [1, 2], [2, -1], [2, 1]
        ];
        for (let i = 0; i < offsets.length; i++) {
          const nr = row + offsets[i][0];
          const nc = col + offsets[i][1];
          if (!inBounds(nr, nc)) continue;
          const target = this.board[nr][nc];
          if (!target) {
            moves.push({ from: { row, col }, to: { row: nr, col: nc } });
          } else if (target.color === opp) {
            moves.push({ from: { row, col }, to: { row: nr, col: nc }, capture: true });
          }
        }
      } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
        const dirs = [];
        if (piece.type === 'b' || piece.type === 'q') {
          dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        }
        if (piece.type === 'r' || piece.type === 'q') {
          dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        }
        for (let d = 0; d < dirs.length; d++) {
          let nr = row + dirs[d][0];
          let nc = col + dirs[d][1];
          while (inBounds(nr, nc)) {
            const target = this.board[nr][nc];
            if (!target) {
              moves.push({ from: { row, col }, to: { row: nr, col: nc } });
            } else {
              if (target.color === opp) {
                moves.push({ from: { row, col }, to: { row: nr, col: nc }, capture: true });
              }
              break;
            }
            nr += dirs[d][0];
            nc += dirs[d][1];
          }
        }
      } else if (piece.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = row + dr;
            const nc = col + dc;
            if (!inBounds(nr, nc)) continue;
            const target = this.board[nr][nc];
            if (!target) {
              moves.push({ from: { row, col }, to: { row: nr, col: nc } });
            } else if (target.color === opp) {
              moves.push({ from: { row, col }, to: { row: nr, col: nc }, capture: true });
            }
          }
        }

        const homeRow = color === 'w' ? 7 : 0;
        if (row === homeRow && col === 4 && !this.isInCheck(color)) {
          const canK = color === 'w' ? this.castling.wK : this.castling.bK;
          const rookK = this.board[homeRow][7];
          if (
            canK &&
            rookK && rookK.color === color && rookK.type === 'r' &&
            !this.board[homeRow][5] && !this.board[homeRow][6] &&
            !this.isSquareAttacked(homeRow, 5, opp) &&
            !this.isSquareAttacked(homeRow, 6, opp)
          ) {
            moves.push({
              from: { row: homeRow, col: 4 },
              to: { row: homeRow, col: 6 },
              castle: 'K',
              rookFrom: { row: homeRow, col: 7 },
              rookTo: { row: homeRow, col: 5 }
            });
          }

          const canQ = color === 'w' ? this.castling.wQ : this.castling.bQ;
          const rookQ = this.board[homeRow][0];
          if (
            canQ &&
            rookQ && rookQ.color === color && rookQ.type === 'r' &&
            !this.board[homeRow][1] && !this.board[homeRow][2] && !this.board[homeRow][3] &&
            !this.isSquareAttacked(homeRow, 3, opp) &&
            !this.isSquareAttacked(homeRow, 2, opp)
          ) {
            moves.push({
              from: { row: homeRow, col: 4 },
              to: { row: homeRow, col: 2 },
              castle: 'Q',
              rookFrom: { row: homeRow, col: 0 },
              rookTo: { row: homeRow, col: 3 }
            });
          }
        }
      }

      return moves;
    }

    _wouldLeaveKingInCheck(move, color) {
      const sim = cloneBoard(this.board);
      const piece = sim[move.from.row][move.from.col];
      sim[move.from.row][move.from.col] = null;
      if (move.enPassantCapture && move.capturedPos) {
        sim[move.capturedPos.row][move.capturedPos.col] = null;
      }
      if (move.castle) {
        const rook = sim[move.rookFrom.row][move.rookFrom.col];
        sim[move.rookFrom.row][move.rookFrom.col] = null;
        sim[move.rookTo.row][move.rookTo.col] = rook;
      }
      sim[move.to.row][move.to.col] = move.promotion
        ? { color: piece.color, type: move.promotion, id: piece.id }
        : piece;
      return this.isInCheck(color, sim);
    }

    getLegalMovesForSquare(row, col) {
      const piece = this.getPiece(row, col);
      if (!piece || piece.color !== this.turn) return [];
      const pseudo = this._generatePseudoMovesForSquare(row, col);
      return pseudo.filter((m) => !this._wouldLeaveKingInCheck(m, piece.color));
    }

    getAllLegalMoves(color) {
      const targetColor = color || this.turn;
      const all = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.color === targetColor) {
            const pseudo = this._generatePseudoMovesForSquare(r, c);
            for (let i = 0; i < pseudo.length; i++) {
              if (!this._wouldLeaveKingInCheck(pseudo[i], targetColor)) {
                all.push(pseudo[i]);
              }
            }
          }
        }
      }
      return all;
    }

    isPromotionMove(fromRow, fromCol, toRow, toCol) {
      const legal = this.getLegalMovesForSquare(fromRow, fromCol);
      return legal.some((m) => m.to.row === toRow && m.to.col === toCol && Boolean(m.promotion));
    }

    _isInsufficientMaterial() {
      const pieces = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = this.board[r][c];
          if (p && p.type !== 'k') {
            pieces.push({ ...p, sqColor: (r + c) % 2 });
          }
        }
      }
      if (pieces.length === 0) return true;
      if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
      if (
        pieces.length === 2 &&
        pieces[0].type === 'b' &&
        pieces[1].type === 'b' &&
        pieces[0].sqColor === pieces[1].sqColor
      ) {
        return true;
      }
      return false;
    }

    _buildNotation(piece, move, allLegalBefore) {
      const destSq = toAlgebraic(move.to.row, move.to.col);
      const isCapture = Boolean(move.capture);

      if (move.castle === 'K') {
        return { baseES: 'O-O', baseEN: 'O-O', desc: 'Enroque corto (flanco de Rey)' };
      }
      if (move.castle === 'Q') {
        return { baseES: 'O-O-O', baseEN: 'O-O-O', desc: 'Enroque largo (flanco de Dama)' };
      }

      if (piece.type === 'p') {
        const filePrefix = isCapture ? FILES[move.from.col] + 'x' : '';
        const promES = move.promotion ? '=' + PIECE_LETTERS_ES[move.promotion] : '';
        const promEN = move.promotion ? '=' + PIECE_LETTERS_EN[move.promotion] : '';
        const baseES = filePrefix + destSq + promES;
        const baseEN = filePrefix + destSq + promEN;
        let desc = isCapture
          ? `Lancero captura en ${destSq}`
          : `Lancero avanza a ${destSq}`;
        if (move.enPassantCapture) desc += ' (al paso)';
        if (move.promotion) desc += ` y corona a ${UNIT_INFO[move.promotion].medieval}`;
        return { baseES, baseEN, desc };
      }

      const contenders = allLegalBefore.filter((m) => {
        if (m.to.row !== move.to.row || m.to.col !== move.to.col) return false;
        if (m.from.row === move.from.row && m.from.col === move.from.col) return false;
        const other = this.board[m.from.row][m.from.col];
        return other && other.color === piece.color && other.type === piece.type;
      });

      let disambig = '';
      if (contenders.length > 0) {
        const sameFile = contenders.some((m) => m.from.col === move.from.col);
        const sameRank = contenders.some((m) => m.from.row === move.from.row);
        if (!sameFile) {
          disambig = FILES[move.from.col];
        } else if (!sameRank) {
          disambig = String(8 - move.from.row);
        } else {
          disambig = toAlgebraic(move.from.row, move.from.col);
        }
      }

      const capSym = isCapture ? 'x' : '';
      const baseES = PIECE_LETTERS_ES[piece.type] + disambig + capSym + destSq;
      const baseEN = PIECE_LETTERS_EN[piece.type] + disambig + capSym + destSq;
      const unitName = UNIT_INFO[piece.type].medieval;
      const desc = isCapture
        ? `${unitName} captura en ${destSq}`
        : `${unitName} se mueve a ${destSq}`;

      return { baseES, baseEN, desc };
    }

    makeMove(fromRow, fromCol, toRow, toCol, promotionType) {
      if (this.isGameOver()) return null;
      const legalMoves = this.getLegalMovesForSquare(fromRow, fromCol);
      let chosen = null;
      for (let i = 0; i < legalMoves.length; i++) {
        const m = legalMoves[i];
        if (m.to.row === toRow && m.to.col === toCol) {
          if (m.promotion) {
            const wanted = promotionType || 'q';
            if (m.promotion === wanted) {
              chosen = m;
              break;
            }
          } else {
            chosen = m;
            break;
          }
        }
      }
      if (!chosen) return null;

      const allLegalBefore = this.getAllLegalMoves(this.turn);
      const piece = this.board[fromRow][fromCol];
      const movingColor = piece.color;
      const oppColor = opponent(movingColor);

      const notation = this._buildNotation(piece, chosen, allLegalBefore);

      const prevCastling = { ...this.castling };
      const prevEnPassant = this.enPassant ? { ...this.enPassant } : null;
      const prevHalfMoveClock = this.halfMoveClock;
      const prevFullMoveNumber = this.fullMoveNumber;
      const moveNumber = this.fullMoveNumber;

      let captured = null;
      let capturedPos = null;
      if (chosen.enPassantCapture && chosen.capturedPos) {
        capturedPos = { ...chosen.capturedPos };
        captured = clonePiece(this.board[capturedPos.row][capturedPos.col]);
        this.board[capturedPos.row][capturedPos.col] = null;
      } else if (this.board[toRow][toCol]) {
        capturedPos = { row: toRow, col: toCol };
        captured = clonePiece(this.board[toRow][toCol]);
      }

      this.board[fromRow][fromCol] = null;
      const placedPiece = chosen.promotion
        ? { color: movingColor, type: chosen.promotion, id: piece.id }
        : piece;
      this.board[toRow][toCol] = placedPiece;

      if (chosen.castle) {
        const rook = this.board[chosen.rookFrom.row][chosen.rookFrom.col];
        this.board[chosen.rookFrom.row][chosen.rookFrom.col] = null;
        this.board[chosen.rookTo.row][chosen.rookTo.col] = rook;
      }

      if (piece.type === 'k') {
        if (movingColor === 'w') {
          this.castling.wK = false;
          this.castling.wQ = false;
        } else {
          this.castling.bK = false;
          this.castling.bQ = false;
        }
      }
      if (fromRow === 7 && fromCol === 7) this.castling.wK = false;
      if (fromRow === 7 && fromCol === 0) this.castling.wQ = false;
      if (fromRow === 0 && fromCol === 7) this.castling.bK = false;
      if (fromRow === 0 && fromCol === 0) this.castling.bQ = false;
      if (toRow === 7 && toCol === 7) this.castling.wK = false;
      if (toRow === 7 && toCol === 0) this.castling.wQ = false;
      if (toRow === 0 && toCol === 7) this.castling.bK = false;
      if (toRow === 0 && toCol === 0) this.castling.bQ = false;

      if (chosen.doublePawn) {
        this.enPassant = { row: (fromRow + toRow) / 2, col: fromCol };
      } else {
        this.enPassant = null;
      }

      if (piece.type === 'p' || captured) {
        this.halfMoveClock = 0;
      } else {
        this.halfMoveClock++;
      }

      if (movingColor === 'b') {
        this.fullMoveNumber++;
      }

      this.turn = oppColor;
      const posKey = this._recordPosition();

      const oppInCheck = this.isInCheck(oppColor);
      const oppLegalMoves = this.getAllLegalMoves(oppColor);

      let isCheck = oppInCheck;
      let isMate = false;

      if (oppLegalMoves.length === 0) {
        if (oppInCheck) {
          this.status = 'checkmate';
          this.winner = movingColor;
          isMate = true;
        } else {
          this.status = 'stalemate';
          this.winner = null;
        }
      } else if (this._isInsufficientMaterial()) {
        this.status = 'draw_material';
        this.winner = null;
      } else if (this.halfMoveClock >= 100) {
        this.status = 'draw_50';
        this.winner = null;
      } else if ((this.positionCounts.get(posKey) || 0) >= 3) {
        this.status = 'draw_repetition';
        this.winner = null;
      } else if (oppInCheck) {
        this.status = 'check';
        this.winner = null;
      } else {
        this.status = 'playing';
        this.winner = null;
      }

      const suffix = isMate ? '#' : (isCheck ? '+' : '');
      const record = {
        from: { row: fromRow, col: fromCol },
        to: { row: toRow, col: toCol },
        piece: clonePiece(piece),
        placedPiece: clonePiece(placedPiece),
        captured,
        capturedPos,
        promotion: chosen.promotion || null,
        castle: chosen.castle || null,
        rookFrom: chosen.rookFrom ? { ...chosen.rookFrom } : null,
        rookTo: chosen.rookTo ? { ...chosen.rookTo } : null,
        enPassantCapture: Boolean(chosen.enPassantCapture),
        sanES: notation.baseES + suffix,
        sanEN: notation.baseEN + suffix,
        description: notation.desc + (isMate ? ' — ¡Jaque Mate!' : (isCheck ? ' — ¡Jaque!' : '')),
        isCheck,
        isMate,
        moveNumber,
        color: movingColor,
        posKey,
        prevCastling,
        prevEnPassant,
        prevHalfMoveClock,
        prevFullMoveNumber,
        boardSnapshot: cloneBoard(this.board)
      };

      this.history.push(record);
      return record;
    }

    undo() {
      if (this.history.length === 0) return null;
      const last = this.history.pop();
      this._unrecordPosition(last.posKey);

      this.board[last.to.row][last.to.col] = null;
      this.board[last.from.row][last.from.col] = clonePiece(last.piece);

      if (last.captured && last.capturedPos) {
        this.board[last.capturedPos.row][last.capturedPos.col] = clonePiece(last.captured);
      }

      if (last.castle && last.rookFrom && last.rookTo) {
        const rook = this.board[last.rookTo.row][last.rookTo.col];
        this.board[last.rookTo.row][last.rookTo.col] = null;
        this.board[last.rookFrom.row][last.rookFrom.col] = rook;
      }

      this.turn = last.color;
      this.castling = { ...last.prevCastling };
      this.enPassant = last.prevEnPassant ? { ...last.prevEnPassant } : null;
      this.halfMoveClock = last.prevHalfMoveClock;
      this.fullMoveNumber = last.prevFullMoveNumber;
      this.winner = null;
      this.status = this.isInCheck(this.turn) ? 'check' : 'playing';

      return last;
    }

    isGameOver() {
      return (
        this.status === 'checkmate' ||
        this.status === 'stalemate' ||
        this.status === 'draw_material' ||
        this.status === 'draw_50' ||
        this.status === 'draw_repetition'
      );
    }

    getCapturedSummary() {
      const capturedByWhite = [];
      const capturedByBlack = [];
      let whiteScore = 0;
      let blackScore = 0;

      for (let i = 0; i < this.history.length; i++) {
        const h = this.history[i];
        if (h.captured) {
          if (h.color === 'w') {
            capturedByWhite.push(h.captured);
            whiteScore += PIECE_VALUES[h.captured.type] || 0;
          } else {
            capturedByBlack.push(h.captured);
            blackScore += PIECE_VALUES[h.captured.type] || 0;
          }
        }
      }

      const order = { q: 5, r: 4, b: 3, n: 2, p: 1 };
      capturedByWhite.sort((a, b) => (order[b.type] || 0) - (order[a.type] || 0));
      capturedByBlack.sort((a, b) => (order[b.type] || 0) - (order[a.type] || 0));

      return {
        capturedByWhite,
        capturedByBlack,
        advantageWhite: whiteScore - blackScore,
        advantageBlack: blackScore - whiteScore
      };
    }

    getPGN(lang) {
      const useEN = lang === 'en';
      const tokens = [];
      for (let i = 0; i < this.history.length; i++) {
        const m = this.history[i];
        if (m.color === 'w') {
          tokens.push(`${m.moveNumber}. ${useEN ? m.sanEN : m.sanES}`);
        } else {
          tokens.push(useEN ? m.sanEN : m.sanES);
        }
      }
      if (this.status === 'checkmate') {
        tokens.push(this.winner === 'w' ? '1-0' : '0-1');
      } else if (this.isGameOver()) {
        tokens.push('1/2-1/2');
      }
      return tokens.join(' ');
    }
  }

  root.ChessEngine = {
    ChessGame,
    FILES,
    PIECE_LETTERS_ES,
    PIECE_LETTERS_EN,
    PIECE_SYMBOLS,
    PIECE_VALUES,
    UNIT_INFO,
    toAlgebraic,
    fromAlgebraic,
    cloneBoard
  };
})(typeof window !== 'undefined' ? window : globalThis);
