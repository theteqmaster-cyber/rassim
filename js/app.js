/* ==========================================================================
   RasSim & TracePunch Studio - Master Application Controller
   Connects UI, Simulator Engine, TracePunch Hackathon Showcase, and Presets.
   ========================================================================== */

import { HardwareController, RPI_PINS, PICO_PINS } from './engine/pi_hardware.js';
import { BreadboardModel } from './engine/breadboard.js';
import { WireManager } from './engine/wires.js';
import { CircuitSolver } from './engine/circuit.js';
import { VirtualInterpreter } from './engine/interpreter.js';
import {
  LEDComponent,
  ResistorComponent,
  BuzzerComponent,
  PushbuttonComponent,
  RTCModuleComponent,
  MicroSDModuleComponent,
  ScannerModuleComponent,
  globalAudioBuzzer
} from './engine/components.js';
import { TracePunchSystem } from './tracepunch/tracepunch_sim.js';

class AppController {
  constructor() {
    this.hardware = new HardwareController('pico');
    this.breadboard = new BreadboardModel(30);
    this.wireManager = null;
    this.circuitSolver = null;
    this.interpreter = null;
    this.tracepunch = new TracePunchSystem();

    this.activeBoard = 'pico'; // 'pico' or 'rpi5'
    this.selectedTool = 'wire'; // 'wire', 'led', 'resistor', 'buzzer', 'button'
    this.isMuted = false;

    this.initDOM();
    this.initSimulator();
    this.initTracePunch();
    this.bindGlobalEvents();
  }

  initDOM() {
    // Top Tabs
    const tabBtns = document.querySelectorAll('.nav-tabs .tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        const targetPage = btn.dataset.target;
        document.querySelectorAll('.page-view').forEach(p => p.classList.remove('active'));
        const activePageEl = document.getElementById(targetPage);
        if (activePageEl) activePageEl.classList.add('active');

        // Re-render wires after layout update
        if (targetPage === 'page-simulator' && this.wireManager) {
          setTimeout(() => this.wireManager.renderWires(), 50);
        }
      });
    });

    // Sound toggle button
    const soundBtn = document.getElementById('sound-toggle-btn');
    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        this.isMuted = !this.isMuted;
        globalAudioBuzzer.setMuted(this.isMuted);
        soundBtn.classList.toggle('sound-on', !this.isMuted);
        soundBtn.title = this.isMuted ? 'Unmute Audio' : 'Mute Audio';
        soundBtn.innerHTML = this.isMuted
          ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
          : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`;
      });
    }
  }

  initSimulator() {
    const svgOverlay = document.getElementById('wiring-svg');
    const artboard = document.getElementById('canvas-artboard');

    // Coordinate resolution for pins and holes
    const getCoordinates = (elementId) => {
      const el = document.getElementById(elementId);
      if (!el || !artboard) return null;
      const elRect = el.getBoundingClientRect();
      const boardRect = artboard.getBoundingClientRect();

      return {
        x: elRect.left - boardRect.left + elRect.width / 2,
        y: elRect.top - boardRect.top + elRect.height / 2
      };
    };

    this.wireManager = new WireManager(svgOverlay, getCoordinates);
    this.circuitSolver = new CircuitSolver(this.hardware, this.breadboard, this.wireManager);

    // Virtual Interpreter console callback
    const consoleOutputEl = document.getElementById('sim-console-output');
    const logToConsole = (type, message) => {
      if (!consoleOutputEl) return;
      const line = document.createElement('div');
      line.className = `console-line ${type}`;
      line.textContent = message;
      consoleOutputEl.appendChild(line);
      consoleOutputEl.scrollTop = consoleOutputEl.scrollHeight;
    };

    this.interpreter = new VirtualInterpreter(this.hardware, this.circuitSolver, logToConsole);

    // Build interactive board header and breadboard in DOM
    this.renderBoardDOM();
    this.renderBreadboardDOM();
    this.bindSimulatorControls();

    // Subscribe solver updates to visual states
    this.circuitSolver.subscribe(() => {
      this.updateVisualComponentStates();
    });

    // Handle mousemove for wire preview
    artboard.addEventListener('mousemove', (e) => {
      if (this.wireManager.isConnecting) {
        const boardRect = artboard.getBoundingClientRect();
        this.wireManager.updatePreview(e.clientX - boardRect.left, e.clientY - boardRect.top);
      }
    });

    // Default load: LED Blink Preset
    this.loadPreset('blink');
  }

  renderBoardDOM() {
    const boardSlot = document.getElementById('board-mount-slot');
    if (!boardSlot) return;
    boardSlot.innerHTML = '';

    if (this.activeBoard === 'pico') {
      // Raspberry Pi Pico Board DOM
      const pico = document.createElement('div');
      pico.className = 'pico-board';
      pico.id = 'active-pico-board';
      pico.innerHTML = `
        <div class="pico-usb"></div>
        <div class="pico-led-onboard" id="pico-led-gp25"></div>
        <div class="pico-rp2040">RP2040<br><span style="font-size:0.5rem;color:#64748b">Cortex-M0+</span></div>
        <div class="pico-pins-left" id="pico-left-pins"></div>
        <div class="pico-pins-right" id="pico-right-pins"></div>
      `;

      boardSlot.appendChild(pico);

      const leftContainer = pico.querySelector('#pico-left-pins');
      const rightContainer = pico.querySelector('#pico-right-pins');

      for (const p of PICO_PINS) {
        const pinEl = document.createElement('div');
        pinEl.className = 'pin-socket';
        pinEl.id = `rpi_pin_${p.pin}`;
        pinEl.dataset.pinNumber = p.pin;
        pinEl.dataset.pinName = p.name;

        const tip = document.createElement('div');
        tip.className = 'pin-tooltip';
        tip.textContent = `Pin ${p.pin}: ${p.name}`;
        pinEl.appendChild(tip);

        pinEl.addEventListener('click', (e) => {
          e.stopPropagation();
          this.handlePinClick(pinEl.id);
        });

        if (p.side === 'left') {
          leftContainer.appendChild(pinEl);
        } else {
          rightContainer.appendChild(pinEl);
        }
      }
    } else {
      // Raspberry Pi 5 Board DOM
      const rpi = document.createElement('div');
      rpi.className = 'rpi-board';
      rpi.id = 'active-rpi-board';
      rpi.innerHTML = `
        <div class="rpi-label">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#ef4444"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14.5v-9l6 4.5-6 4.5z"/></svg>
          Raspberry Pi 5 (8GB)
        </div>
        <div class="rpi-chip">Broadcom<br>BCM2712<br>Quad Cortex-A76</div>
        <div class="rpi-ports">
          <div class="port-metal"></div>
          <div class="port-metal"></div>
          <div class="port-metal"></div>
        </div>
        <div class="gpio-header" id="rpi-gpio-grid"></div>
      `;

      boardSlot.appendChild(rpi);
      const grid = rpi.querySelector('#rpi-gpio-grid');

      // 40 Pins layout
      for (const p of RPI_PINS) {
        const pinEl = document.createElement('div');
        pinEl.className = 'pin-socket';
        pinEl.id = `rpi_pin_${p.pin}`;
        pinEl.dataset.pinNumber = p.pin;
        pinEl.dataset.pinName = p.name;

        const tip = document.createElement('div');
        tip.className = 'pin-tooltip';
        tip.textContent = `Pin ${p.pin}: ${p.name} ${p.bcm !== null ? `(BCM ${p.bcm})` : ''}`;
        pinEl.appendChild(tip);

        pinEl.addEventListener('click', (e) => {
          e.stopPropagation();
          this.handlePinClick(pinEl.id);
        });

        grid.appendChild(pinEl);
      }
    }
  }

  renderBreadboardDOM() {
    const bbSlot = document.getElementById('breadboard-mount-slot');
    if (!bbSlot) return;
    bbSlot.innerHTML = '';

    const bb = document.createElement('div');
    bb.className = 'breadboard';
    bb.id = 'interactive-breadboard';

    // 1. Top Power Rail (+ and -)
    const topRail = document.createElement('div');
    topRail.className = 'breadboard-rail';
    topRail.innerHTML = `
      <div class="rail-line-positive"></div>
      <div class="rail-row" id="bb-top-pos-row"><span class="rail-sign pos">+</span></div>
      <div class="rail-row" id="bb-top-neg-row"><span class="rail-sign neg">-</span></div>
      <div class="rail-line-negative"></div>
    `;

    // 2. Terminal Area (Rows a-e, trough, rows f-j)
    const terminalArea = document.createElement('div');
    terminalArea.className = 'breadboard-terminal';
    terminalArea.innerHTML = `
      <div class="terminal-half" id="bb-upper-half"></div>
      <div class="terminal-trough">· · · RASBERRY PI CIRCUIT LAB · · ·</div>
      <div class="terminal-half" id="bb-lower-half"></div>
    `;

    // 3. Bottom Power Rail (+ and -)
    const botRail = document.createElement('div');
    botRail.className = 'breadboard-rail';
    botRail.innerHTML = `
      <div class="rail-line-positive"></div>
      <div class="rail-row" id="bb-bot-pos-row"><span class="rail-sign pos">+</span></div>
      <div class="rail-row" id="bb-bot-neg-row"><span class="rail-sign neg">-</span></div>
      <div class="rail-line-negative"></div>
    `;

    bb.appendChild(topRail);
    bb.appendChild(terminalArea);
    bb.appendChild(botRail);
    bbSlot.appendChild(bb);

    // Populate Top Rail Holes
    const topPosRow = topRail.querySelector('#bb-top-pos-row');
    const topNegRow = topRail.querySelector('#bb-top-neg-row');
    for (let c = 1; c <= 30; c++) {
      topPosRow.appendChild(this.createHoleElement(`bb-top-pos-${c}`));
      topNegRow.appendChild(this.createHoleElement(`bb-top-neg-${c}`));
    }

    // Populate Upper Terminal (Rows a to e)
    const upperHalf = terminalArea.querySelector('#bb-upper-half');
    for (const r of ['a', 'b', 'c', 'd', 'e']) {
      for (let c = 1; c <= 30; c++) {
        upperHalf.appendChild(this.createHoleElement(`bb-${r}-${c}`));
      }
    }

    // Populate Lower Terminal (Rows f to j)
    const lowerHalf = terminalArea.querySelector('#bb-lower-half');
    for (const r of ['f', 'g', 'h', 'i', 'j']) {
      for (let c = 1; c <= 30; c++) {
        lowerHalf.appendChild(this.createHoleElement(`bb-${r}-${c}`));
      }
    }

    // Populate Bottom Rail Holes
    const botPosRow = botRail.querySelector('#bb-bot-pos-row');
    const botNegRow = botRail.querySelector('#bb-bot-neg-row');
    for (let c = 1; c <= 30; c++) {
      botPosRow.appendChild(this.createHoleElement(`bb-bot-pos-${c}`));
      botNegRow.appendChild(this.createHoleElement(`bb-bot-neg-${c}`));
    }
  }

  createHoleElement(holeId) {
    const h = document.createElement('div');
    h.className = 'bb-hole';
    h.id = holeId;
    h.dataset.holeId = holeId;

    h.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlePinClick(holeId);
    });

    return h;
  }

  handlePinClick(elementId) {
    if (!this.wireManager.isConnecting) {
      // Start a new wire connection
      this.wireManager.startConnection(elementId);
      const clickedEl = document.getElementById(elementId);
      if (clickedEl) clickedEl.classList.add('source-active');
    } else {
      // Complete connection
      const success = this.wireManager.completeConnection(elementId);
      document.querySelectorAll('.source-active').forEach(el => el.classList.remove('source-active'));
      if (success) {
        this.circuitSolver.solve();
      }
    }
  }

  bindSimulatorControls() {
    // Board Switcher (Pico vs Pi 5)
    const boardSelector = document.getElementById('board-type-select');
    if (boardSelector) {
      boardSelector.addEventListener('change', (e) => {
        this.activeBoard = e.target.value;
        this.hardware.setBoard(this.activeBoard);
        this.wireManager.clearWires();
        this.circuitSolver.clearComponents();
        this.renderBoardDOM();
        setTimeout(() => this.wireManager.renderWires(), 50);
      });
    }

    // Wire Color Swatches
    const swatches = document.querySelectorAll('.wire-swatch');
    swatches.forEach(sw => {
      sw.addEventListener('click', () => {
        swatches.forEach(s => s.classList.remove('active'));
        sw.classList.add('active');
        const color = sw.dataset.color;
        this.wireManager.setColor(color);
      });
    });

    // Delete Wire button
    const deleteWireBtn = document.getElementById('delete-wire-btn');
    if (deleteWireBtn) {
      deleteWireBtn.addEventListener('click', () => {
        if (this.wireManager.selectedWireId) {
          this.wireManager.removeWire(this.wireManager.selectedWireId);
          this.circuitSolver.solve();
        }
      });
    }

    // Clear Circuit button
    const clearBtn = document.getElementById('clear-circuit-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        this.wireManager.clearWires();
        this.circuitSolver.clearComponents();
        const compSlot = document.getElementById('components-mount-slot');
        if (compSlot) compSlot.innerHTML = '';
        this.circuitSolver.solve();
      });
    }

    // Code Editor Controls (Run, Stop, Clear)
    const runBtn = document.getElementById('run-code-btn');
    const stopBtn = document.getElementById('stop-code-btn');
    const clearConsoleBtn = document.getElementById('clear-console-btn');
    const editorArea = document.getElementById('code-editor-input');

    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (editorArea) {
          this.interpreter.run(editorArea.value);
        }
      });
    }

    if (stopBtn) {
      stopBtn.addEventListener('click', () => {
        this.interpreter.stop();
      });
    }

    if (clearConsoleBtn) {
      clearConsoleBtn.addEventListener('click', () => {
        const consoleOutput = document.getElementById('sim-console-output');
        if (consoleOutput) consoleOutput.innerHTML = '';
      });
    }

    // Presets dropdown
    const presetSelect = document.getElementById('sim-preset-select');
    if (presetSelect) {
      presetSelect.addEventListener('change', (e) => {
        this.loadPreset(e.target.value);
      });
    }
  }

  loadPreset(presetName) {
    const compSlot = document.getElementById('components-mount-slot');
    if (compSlot) compSlot.innerHTML = '';
    this.wireManager.clearWires();
    this.circuitSolver.clearComponents();

    const editorArea = document.getElementById('code-editor-input');

    if (presetName === 'blink') {
      // 1. LED Blink Preset (Pico GP14 Pin 19 -> 220Ω Resistor -> Green LED -> GND Pin 18)
      const led = new LEDComponent('demo_led', 'green', 280, 110);
      led.pins[0].connectedHole = 'bb-c-14'; // Anode in row c, col 14
      led.pins[1].connectedHole = 'bb-c-15'; // Cathode in row c, col 15

      const res = new ResistorComponent('demo_res', 220, 220, 110);
      res.pins[0].connectedHole = 'bb-b-10'; // Resistor pin 1 in col 10
      res.pins[1].connectedHole = 'bb-b-14'; // Resistor pin 2 in col 14 (joins anode bus!)

      this.circuitSolver.addComponent(led);
      this.circuitSolver.addComponent(res);

      this.renderVisualComponent(led);
      this.renderVisualComponent(res);

      // Wires
      if (this.activeBoard === 'pico') {
        // GP14 (Pin 19) to bb-a-10 (resistor)
        this.wireManager.wires.push({
          id: 'w1', fromId: 'rpi_pin_19', toId: 'bb-a-10', color: '#10b981'
        });
        // bb-d-15 (cathode) to GND (Pin 18)
        this.wireManager.wires.push({
          id: 'w2', fromId: 'bb-d-15', toId: 'rpi_pin_18', color: '#000000'
        });
      } else {
        // Pi 5 GPIO 14 (Pin 8) to bb-a-10, GND (Pin 6) to bb-d-15
        this.wireManager.wires.push({
          id: 'w1', fromId: 'rpi_pin_8', toId: 'bb-a-10', color: '#10b981'
        });
        this.wireManager.wires.push({
          id: 'w2', fromId: 'bb-d-15', toId: 'rpi_pin_6', color: '#000000'
        });
      }

      if (editorArea) {
        editorArea.value = `# ==========================================
# RasSim MicroPython - LED Blink Demo
# Target: Raspberry Pi Pico (GP14)
# ==========================================
from machine import Pin
import time

led = Pin(14, Pin.OUT)
print("Starting LED Blink cycle on GP14...")

while True:
    led.value(1)
    print("LED State: ON (3.3V)")
    time.sleep(1.0)
    
    led.value(0)
    print("LED State: OFF (0.0V)")
    time.sleep(1.0)
`;
      }
    } else if (presetName === 'buzzer') {
      // 2. Piezo Buzzer Demo
      const buzzer = new BuzzerComponent('demo_buzzer', 320, 110);
      buzzer.pins[0].connectedHole = 'bb-c-18';
      buzzer.pins[1].connectedHole = 'bb-c-20';

      this.circuitSolver.addComponent(buzzer);
      this.renderVisualComponent(buzzer);

      // Wires: GP13 (Pin 17) to bb-b-18, GND (Pin 18) to bb-b-20
      this.wireManager.wires.push({
        id: 'wb1', fromId: 'rpi_pin_17', toId: 'bb-b-18', color: '#f59e0b'
      });
      this.wireManager.wires.push({
        id: 'wb2', fromId: 'bb-b-20', toId: 'rpi_pin_18', color: '#000000'
      });

      if (editorArea) {
        editorArea.value = `# ==========================================
# RasSim - Piezo Buzzer Acoustic Chime
# Target: Raspberry Pi Pico (GP13)
# ==========================================
from machine import Pin
import time

buzzer = Pin(13, Pin.OUT)
print("Triggering Field Node QR Scan Confirmation Chirp...")

for _ in range(3):
    buzzer.value(1)
    time.sleep(0.15)
    buzzer.value(0)
    time.sleep(0.1)

print("Chime completed.")
`;
      }
    } else if (presetName === 'tracepunch_field') {
      // 3. Full TracePunch Field Node Pre-wired Setup
      const ledGreen = new LEDComponent('tp_led_green', 'green', 240, 90);
      ledGreen.pins[0].connectedHole = 'bb-c-12';
      ledGreen.pins[1].connectedHole = 'bb-c-13';

      const resGreen = new ResistorComponent('tp_res_green', 220, 180, 90);
      resGreen.pins[0].connectedHole = 'bb-b-8';
      resGreen.pins[1].connectedHole = 'bb-b-12';

      const ledRed = new LEDComponent('tp_led_red', 'red', 240, 160);
      ledRed.pins[0].connectedHole = 'bb-g-12';
      ledRed.pins[1].connectedHole = 'bb-g-13';

      const resRed = new ResistorComponent('tp_res_red', 220, 180, 160);
      resRed.pins[0].connectedHole = 'bb-f-8';
      resRed.pins[1].connectedHole = 'bb-f-12';

      const buzzer = new BuzzerComponent('tp_buzzer', 340, 110);
      buzzer.pins[0].connectedHole = 'bb-c-20';
      buzzer.pins[1].connectedHole = 'bb-c-22';

      const rtc = new RTCModuleComponent('tp_rtc', 420, 80);
      rtc.pins[0].connectedHole = 'bb-top-pos-25'; // VCC
      rtc.pins[1].connectedHole = 'bb-top-neg-25'; // GND

      this.circuitSolver.addComponent(ledGreen);
      this.circuitSolver.addComponent(resGreen);
      this.circuitSolver.addComponent(ledRed);
      this.circuitSolver.addComponent(resRed);
      this.circuitSolver.addComponent(buzzer);
      this.circuitSolver.addComponent(rtc);

      this.renderVisualComponent(ledGreen);
      this.renderVisualComponent(resGreen);
      this.renderVisualComponent(ledRed);
      this.renderVisualComponent(resRed);
      this.renderVisualComponent(buzzer);
      this.renderVisualComponent(rtc);

      // Pico GP14 -> Green LED
      this.wireManager.wires.push({ id: 'wt1', fromId: 'rpi_pin_19', toId: 'bb-a-8', color: '#10b981' });
      // Pico GP15 -> Red LED
      this.wireManager.wires.push({ id: 'wt2', fromId: 'rpi_pin_20', toId: 'bb-e-8', color: '#ef4444' });
      // Pico GP13 -> Buzzer
      this.wireManager.wires.push({ id: 'wt3', fromId: 'rpi_pin_17', toId: 'bb-b-20', color: '#f59e0b' });
      // GND rail
      this.wireManager.wires.push({ id: 'wt4', fromId: 'rpi_pin_18', toId: 'bb-top-neg-1', color: '#000000' });
      this.wireManager.wires.push({ id: 'wt5', fromId: 'bb-d-13', toId: 'bb-top-neg-13', color: '#000000' });
      this.wireManager.wires.push({ id: 'wt6', fromId: 'bb-h-13', toId: 'bb-top-neg-15', color: '#000000' });
      this.wireManager.wires.push({ id: 'wt7', fromId: 'bb-b-22', toId: 'bb-top-neg-22', color: '#000000' });

      if (editorArea) {
        editorArea.value = `# ==============================================================
# TracePunch Field Node Firmware (MicroPython)
# Target: Raspberry Pi Pico (TEXPO STEAMon26 Challenge)
# ==============================================================
from machine import Pin, I2C
import time

# Pin Assignments (BOM: $27 Field Node)
led_green = Pin(14, Pin.OUT)  # Valid QR event indicator
led_red   = Pin(15, Pin.OUT)  # Tamper / Invalid alert
buzzer    = Pin(13, Pin.OUT)  # Piezo acoustic feedback

print("TracePunch Field Node initialized.")
print("Farmer: Temba Moyo (ID: TM-4082) - Chirundu Co-op")
print("Awaiting physical punch card scans...")

# Simulate successful scan of Plot #4
led_green.value(1)
buzzer.value(1)
time.sleep(0.15)
buzzer.value(0)
time.sleep(0.85)
led_green.value(0)

print("Event logged: REG-PLOT-04 with RTC timestamp & SHA256.")
`;
      }
    }

    this.wireManager.renderWires();
    this.circuitSolver.solve();
  }

  renderVisualComponent(comp) {
    const compSlot = document.getElementById('components-mount-slot');
    if (!compSlot) return;

    const el = document.createElement('div');
    el.className = `circuit-comp comp-${comp.type}`;
    el.id = comp.id;
    el.style.left = `${comp.x}px`;
    el.style.top = `${comp.y}px`;

    if (comp.type === 'led') {
      el.innerHTML = `
        <div class="led-bulb ${comp.color}"></div>
        <div class="led-legs">
          <div class="led-leg"></div>
          <div class="led-leg"></div>
        </div>
      `;
    } else if (comp.type === 'resistor') {
      const bands = comp.getBands();
      el.innerHTML = `
        <div class="resistor-wire-left"></div>
        <div class="resistor-body">
          <div class="resistor-band" style="background:${bands[0]}"></div>
          <div class="resistor-band" style="background:${bands[1]}"></div>
          <div class="resistor-band" style="background:${bands[2]}"></div>
          <div class="resistor-band" style="background:${bands[3]}"></div>
        </div>
        <div class="resistor-wire-right"></div>
      `;
    } else if (comp.type === 'buzzer') {
      el.innerHTML = `<div class="buzzer-hole"></div>`;
    } else if (comp.type === 'button') {
      el.innerHTML = `<div class="btn-cap"></div>`;
      el.addEventListener('mousedown', () => {
        comp.state.isPressed = true;
        el.classList.add('pressed');
        this.circuitSolver.solve();
      });
      window.addEventListener('mouseup', () => {
        if (comp.state.isPressed) {
          comp.state.isPressed = false;
          el.classList.remove('pressed');
          this.circuitSolver.solve();
        }
      });
    } else if (comp.type === 'rtc') {
      el.innerHTML = `
        <div class="rtc-battery"></div>
        <div style="margin-left:32px;font-size:0.6rem">DS3231<br>RTC I2C</div>
      `;
    }

    compSlot.appendChild(el);
  }

  updateVisualComponentStates() {
    for (const comp of this.circuitSolver.components.values()) {
      const el = document.getElementById(comp.id);
      if (!el) continue;

      if (comp.type === 'led') {
        const bulb = el.querySelector('.led-bulb');
        if (bulb) {
          bulb.classList.toggle('lit', comp.state.isLit);
          bulb.classList.toggle('burnt-out', comp.state.isBurntOut);
        }
      } else if (comp.type === 'buzzer') {
        el.classList.toggle('sounding', comp.state.isSounding);
      }
    }
  }

  // ================= TracePunch STEAMon26 Hackathon Page Controller =================
  initTracePunch() {
    this.renderTracePunchUI();

    this.tracepunch.subscribe((tp, eventDetail) => {
      this.updateTracePunchAuditChain();
      this.updateTracePunchHubView();

      if (eventDetail) {
        if (eventDetail.event === 'scan_success') {
          this.flashDeviceFeedback('green', eventDetail.data);
        } else if (eventDetail.event === 'scan_error') {
          this.flashDeviceFeedback('red', eventDetail.data);
        }
      }
    });

    this.updateTracePunchAuditChain();
    this.updateTracePunchHubView();
  }

  renderTracePunchUI() {
    const qrContainer = document.getElementById('tp-qr-badge-container');
    if (!qrContainer) return;

    qrContainer.innerHTML = '';
    for (const badge of this.tracepunch.qrBadges) {
      const tile = document.createElement('div');
      tile.className = `qr-action-tile ${badge.type === 'INVALID_SCAN' ? 'tampered' : ''}`;
      tile.dataset.badgeId = badge.id;
      tile.innerHTML = `
        <div class="qr-mini-thumb">
          <svg viewBox="0 0 100 100" fill="#0f172a">
            <rect x="0" y="0" width="30" height="30" />
            <rect x="5" y="5" width="20" height="20" fill="#fff" />
            <rect x="10" y="10" width="10" height="10" />
            <rect x="70" y="0" width="30" height="30" />
            <rect x="75" y="5" width="20" height="20" fill="#fff" />
            <rect x="80" y="10" width="10" height="10" />
            <rect x="0" y="70" width="30" height="30" />
            <rect x="5" y="75" width="20" height="20" fill="#fff" />
            <rect x="10" y="80" width="10" height="10" />
            <rect x="36" y="12" width="8" height="14" />
            <rect x="52" y="18" width="10" height="8" />
            <rect x="42" y="42" width="16" height="16" />
            <rect x="68" y="45" width="12" height="12" />
            <rect x="20" y="45" width="12" height="8" />
            <rect x="40" y="72" width="10" height="18" />
            <rect x="62" y="75" width="25" height="10" />
          </svg>
        </div>
        <div class="qr-info">
          <h4>${badge.icon} ${badge.title}</h4>
          <p>${badge.desc}</p>
        </div>
        <div class="qr-scan-badge">PUNCH</div>
      `;

      tile.addEventListener('click', () => {
        this.tracepunch.scanPunchCard(badge.id);
      });

      qrContainer.appendChild(tile);
    }

    // Dock to Pi 5 Hub Button
    const dockBtn = document.getElementById('tp-dock-hub-btn');
    if (dockBtn) {
      dockBtn.addEventListener('click', () => {
        this.tracepunch.dockToHub();
      });
    }

    // Verify Hash Chain Button
    const verifyBtn = document.getElementById('tp-verify-chain-btn');
    if (verifyBtn) {
      verifyBtn.addEventListener('click', async () => {
        const result = await this.tracepunch.verifyHubChain();
        this.showVerificationResult(result);
      });
    }

    // Tamper Record Injection Button
    const tamperBtn = document.getElementById('tp-inject-tamper-btn');
    if (tamperBtn) {
      tamperBtn.addEventListener('click', () => {
        // Tamper with record #3 (e.g. fertilizer or pesticide)
        const targetIdx = Math.min(3, this.tracepunch.hubDatabase.length);
        if (targetIdx > 0) {
          this.tracepunch.tamperRecord(targetIdx, 'payload', 'ACT:INPUT_PEST|CHEM:FORBIDDEN_CHEMICAL|PHI:0D');
        }
      });
    }
  }

  flashDeviceFeedback(color, data) {
    const greenLed = document.getElementById('tp-hw-green-led');
    const redLed = document.getElementById('tp-hw-red-led');
    const buzzerIcon = document.getElementById('tp-hw-buzzer');
    const screenRowMain = document.getElementById('tp-screen-main');
    const screenRowTop = document.getElementById('tp-screen-top');

    if (color === 'green') {
      if (greenLed) greenLed.classList.add('active-green');
      if (buzzerIcon) buzzerIcon.classList.add('active');
      if (screenRowTop) screenRowTop.textContent = `RTC: ${data.timestamp}`;
      if (screenRowMain) {
        screenRowMain.style.color = '#4ade80';
        screenRowMain.textContent = `OK: ${data.eventType} | HASH: ${data.hash.substring(0, 10)}...`;
      }
    } else {
      if (redLed) redLed.classList.add('active-red');
      if (buzzerIcon) buzzerIcon.classList.add('active');
      if (screenRowTop) screenRowTop.textContent = `RTC: ${data.timestamp}`;
      if (screenRowMain) {
        screenRowMain.style.color = '#f87171';
        screenRowMain.textContent = `REJECTED: UNAPPROVED INPUT!`;
      }
    }

    setTimeout(() => {
      if (greenLed) greenLed.classList.remove('active-green');
      if (redLed) redLed.classList.remove('active-red');
      if (buzzerIcon) buzzerIcon.classList.remove('active');
    }, 700);
  }

  updateTracePunchAuditChain() {
    const chainContainer = document.getElementById('tp-chain-container');
    const countEl = document.getElementById('tp-record-count-badge');
    if (!chainContainer) return;

    chainContainer.innerHTML = '';
    const records = this.tracepunch.microSdAuditChain;
    if (countEl) countEl.textContent = `${records.length} Offline Records`;

    for (const rec of records) {
      const block = document.createElement('div');
      block.className = `chain-block ${rec.isTampered ? 'tampered-broken' : ''}`;
      block.innerHTML = `
        <div class="block-header">
          <span class="block-index">#${rec.index} ${rec.eventType}</span>
          <span class="block-time">${rec.timestamp.split(' ')[1]}</span>
        </div>
        <div class="block-action">${rec.payload}</div>
        <div class="block-hash"><strong>Prev:</strong> ${rec.prevHash.substring(0, 14)}...</div>
        <div class="block-hash"><strong>Hash:</strong> ${rec.hash.substring(0, 14)}...</div>
      `;
      chainContainer.appendChild(block);
    }

    chainContainer.scrollLeft = chainContainer.scrollWidth;
  }

  updateTracePunchHubView() {
    const hubTableBody = document.getElementById('tp-hub-table-body');
    const hubCountBadge = document.getElementById('tp-hub-count-badge');
    if (!hubTableBody) return;

    hubTableBody.innerHTML = '';
    const records = this.tracepunch.hubDatabase;
    if (hubCountBadge) hubCountBadge.textContent = `${records.length} Records In SQLite`;

    for (const rec of records) {
      const tr = document.createElement('tr');
      if (rec.isTampered) tr.style.background = 'rgba(239, 68, 68, 0.15)';

      tr.innerHTML = `
        <td>#${rec.index}</td>
        <td>${rec.timestamp}</td>
        <td>${rec.farmerId}</td>
        <td>${rec.eventType}</td>
        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${rec.payload}</td>
        <td style="font-family:var(--font-mono);font-size:0.68rem;color:#38bdf8">${rec.hash.substring(0, 12)}...</td>
        <td>${rec.isTampered ? '<span style="color:#ef4444;font-weight:700">FORGED</span>' : '<span style="color:#10b981">VALID</span>'}</td>
      `;
      hubTableBody.appendChild(tr);
    }
  }

  showVerificationResult(result) {
    const banner = document.getElementById('tp-verification-banner');
    if (!banner) return;

    if (result.valid) {
      banner.className = 'verification-banner success';
      banner.innerHTML = `
        <div>
          <strong>✔ Cryptographic Chain Integrity Verified: 100% Intact</strong>
          <div style="font-size:0.75rem;margin-top:2px">All ${result.count} offline records match SHA-256 historical linkage. Zero tampering detected.</div>
        </div>
        <span class="btn btn-sm btn-success">PASSED</span>
      `;
    } else {
      banner.className = 'verification-banner tamper-alert';
      banner.innerHTML = `
        <div>
          <strong>🚨 CRYPTOGRAPHIC AUDIT ALERT: INTEGRITY COMPROMISED!</strong>
          <div style="font-size:0.75rem;margin-top:2px">${result.reason}</div>
        </div>
        <span class="btn btn-sm btn-danger">TAMPER FLAGGED</span>
      `;
    }
  }

  bindGlobalEvents() {
    window.addEventListener('resize', () => {
      if (this.wireManager) {
        this.wireManager.renderWires();
      }
    });
  }
}

// Instantiate on DOM load
window.addEventListener('DOMContentLoaded', () => {
  window.rassimApp = new AppController();
});
