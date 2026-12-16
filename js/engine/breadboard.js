/* ==========================================================================
   Breadboard Model & Net Connectivity
   Handles power rails (+, -), terminal strips (a-e, f-j, cols 1-30),
   hole coordinate calculation and electrical bus grouping.
   ========================================================================== */

export class BreadboardModel {
  constructor(numCols = 30) {
    this.numCols = numCols;
    this.holes = new Map(); // id -> { id, type, col, row, netId, x, y }
    this.initModel();
  }

  initModel() {
    this.holes.clear();

    // 1. Top Power Rails (+ and -)
    for (let c = 1; c <= this.numCols; c++) {
      const topPlusId = `bb-top-pos-${c}`;
      this.holes.set(topPlusId, {
        id: topPlusId,
        type: 'rail-pos',
        section: 'top',
        col: c,
        netId: 'NET_BB_TOP_POS'
      });

      const topMinusId = `bb-top-neg-${c}`;
      this.holes.set(topMinusId, {
        id: topMinusId,
        type: 'rail-neg',
        section: 'top',
        col: c,
        netId: 'NET_BB_TOP_NEG'
      });
    }

    // 2. Terminal Strips (Rows a-e, f-j, cols 1..numCols)
    const upperRows = ['a', 'b', 'c', 'd', 'e'];
    const lowerRows = ['f', 'g', 'h', 'i', 'j'];

    for (let c = 1; c <= this.numCols; c++) {
      // Upper bank (a to e connected)
      for (const r of upperRows) {
        const id = `bb-${r}-${c}`;
        this.holes.set(id, {
          id: id,
          type: 'terminal-upper',
          row: r,
          col: c,
          netId: `NET_BB_COL_UPPER_${c}`
        });
      }

      // Lower bank (f to j connected)
      for (const r of lowerRows) {
        const id = `bb-${r}-${c}`;
        this.holes.set(id, {
          id: id,
          type: 'terminal-lower',
          row: r,
          col: c,
          netId: `NET_BB_COL_LOWER_${c}`
        });
      }
    }

    // 3. Bottom Power Rails (+ and -)
    for (let c = 1; c <= this.numCols; c++) {
      const botPlusId = `bb-bot-pos-${c}`;
      this.holes.set(botPlusId, {
        id: botPlusId,
        type: 'rail-pos',
        section: 'bot',
        col: c,
        netId: 'NET_BB_BOT_POS'
      });

      const botMinusId = `bb-bot-neg-${c}`;
      this.holes.set(botMinusId, {
        id: botMinusId,
        type: 'rail-neg',
        section: 'bot',
        col: c,
        netId: 'NET_BB_BOT_NEG'
      });
    }
  }

  getHole(holeId) {
    return this.holes.get(holeId) || null;
  }

  getNetId(holeId) {
    const hole = this.getHole(holeId);
    return hole ? hole.netId : null;
  }

  // Returns all holes that share the same electrical bus
  getConnectedHoles(holeId) {
    const hole = this.getHole(holeId);
    if (!hole) return [];
    
    const busHoles = [];
    for (const h of this.holes.values()) {
      if (h.netId === hole.netId) {
        busHoles.push(h.id);
      }
    }
    return busHoles;
  }
}
