/* ==========================================================================
   Circuit Solver & Electrical Engine
   Union-find netlist solver, closed loop detection, LED forward bias,
   overcurrent burnout protection, and live component state updating.
   ========================================================================== */

import { globalAudioBuzzer } from './components.js';

export class CircuitSolver {
  constructor(hardware, breadboard, wireManager) {
    this.hardware = hardware;
    this.breadboard = breadboard;
    this.wireManager = wireManager;
    this.components = new Map(); // id -> component
    this.netVoltages = new Map(); // netId -> voltage
    this.listeners = new Set();
  }

  addComponent(comp) {
    this.components.set(comp.id, comp);
    this.solve();
  }

  removeComponent(compId) {
    this.components.delete(compId);
    this.solve();
  }

  clearComponents() {
    this.components.clear();
    this.solve();
  }

  solve() {
    // 1. Build Disjoint Set (Union-Find) of all electrically connected pins/holes
    const parent = new Map();

    const find = (i) => {
      if (!parent.has(i)) parent.set(i, i);
      if (parent.get(i) === i) return i;
      const root = find(parent.get(i));
      parent.set(i, root);
      return root;
    };

    const union = (i, j) => {
      const rootI = find(i);
      const rootJ = find(j);
      if (rootI !== rootJ) {
        parent.set(rootI, rootJ);
      }
    };

    // Breadboard internal buses
    for (const [holeId, hole] of this.breadboard.holes.entries()) {
      union(holeId, hole.netId);
    }

    // Pushbuttons when pressed connect terminals
    for (const comp of this.components.values()) {
      if (comp.type === 'button' && comp.state.isPressed) {
        if (comp.pins[0].connectedHole && comp.pins[2].connectedHole) {
          union(comp.pins[0].connectedHole, comp.pins[2].connectedHole);
        }
      }
    }

    // External Jumper Wires
    for (const wire of this.wireManager.wires) {
      union(wire.fromId, wire.toId);
    }

    // Connect component pins to the breadboard holes they are plugged into
    for (const comp of this.components.values()) {
      for (const pin of comp.pins) {
        if (pin.connectedHole) {
          union(pin.id, pin.connectedHole);
        }
      }
    }

    // 2. Identify Sources and Ground
    const netVolts = new Map();
    const netHasResistor = new Map(); // tracks if net has series resistance

    // Scan hardware pins
    for (const pin of this.hardware.pinStates.values()) {
      const pinKey = `rpi_pin_${pin.pin}`;
      const root = find(pinKey);

      if (pin.type === 'power') {
        netVolts.set(root, pin.volt);
      } else if (pin.type === 'gnd') {
        netVolts.set(root, 0.0);
      } else if (pin.mode === 'OUTPUT') {
        netVolts.set(root, pin.value ? 3.3 : 0.0);
      }
    }

    // Check resistors: they bridge two nets and add resistance
    for (const comp of this.components.values()) {
      if (comp.type === 'resistor') {
        const h1 = comp.pins[0].connectedHole;
        const h2 = comp.pins[1].connectedHole;
        if (h1 && h2) {
          const root1 = find(h1);
          const root2 = find(h2);
          netHasResistor.set(root1, true);
          netHasResistor.set(root2, true);

          // Pass voltage across resistor if one side is energized and other is floating
          if (netVolts.has(root1) && !netVolts.has(root2)) {
            netVolts.set(root2, netVolts.get(root1));
          } else if (netVolts.has(root2) && !netVolts.has(root1)) {
            netVolts.set(root1, netVolts.get(root2));
          }
        }
      }
    }

    // 3. Evaluate Components
    for (const comp of this.components.values()) {
      if (comp.type === 'led') {
        if (comp.state.isBurntOut) continue;

        const anodeHole = comp.pins[0].connectedHole;
        const cathodeHole = comp.pins[1].connectedHole;

        if (!anodeHole || !cathodeHole) {
          comp.state.isLit = false;
          continue;
        }

        const rootAnode = find(anodeHole);
        const rootCathode = find(cathodeHole);

        const vAnode = netVolts.has(rootAnode) ? netVolts.get(rootAnode) : 0;
        const vCathode = netVolts.has(rootCathode) ? netVolts.get(rootCathode) : 0;
        const vDiff = vAnode - vCathode;

        const hasResistor = netHasResistor.get(rootAnode) || netHasResistor.get(rootCathode);

        if (vDiff >= comp.forwardVoltage) {
          // Check for overcurrent burnout (direct 5V or 3.3V without resistor)
          if (!hasResistor && (vAnode >= 3.0)) {
            comp.state.isBurntOut = true;
            comp.state.isLit = false;
            console.warn(`[Circuit] LED ${comp.id} blew up! Connected to ${vAnode}V with no series resistor.`);
          } else {
            comp.state.isLit = true;
          }
        } else {
          comp.state.isLit = false;
        }
      } else if (comp.type === 'buzzer') {
        const posHole = comp.pins[0].connectedHole;
        const negHole = comp.pins[1].connectedHole;

        if (!posHole || !negHole) {
          if (comp.state.isSounding) {
            comp.state.isSounding = false;
            globalAudioBuzzer.stopTone();
          }
          continue;
        }

        const rootPos = find(posHole);
        const rootNeg = find(negHole);

        const vPos = netVolts.has(rootPos) ? netVolts.get(rootPos) : 0;
        const vNeg = netVolts.has(rootNeg) ? netVolts.get(rootNeg) : 0;

        if (vPos - vNeg >= 2.5) {
          if (!comp.state.isSounding) {
            comp.state.isSounding = true;
            globalAudioBuzzer.playTone(2200);
          }
        } else {
          if (comp.state.isSounding) {
            comp.state.isSounding = false;
            globalAudioBuzzer.stopTone();
          }
        }
      }
    }

    // 4. Update Inputs for GPIO Pins
    for (const pin of this.hardware.pinStates.values()) {
      if (pin.mode === 'INPUT') {
        const pinKey = `rpi_pin_${pin.pin}`;
        const root = find(pinKey);
        if (netVolts.has(root)) {
          const v = netVolts.get(root);
          pin.value = v > 1.8 ? 1 : 0;
        } else {
          // Floating or pull-up/pull-down
          pin.value = pin.pull === 'UP' ? 1 : 0;
        }
      }
    }

    this.notify();
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    for (const cb of this.listeners) cb(this);
  }
}
