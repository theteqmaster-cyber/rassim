/* ==========================================================================
   Component Models: LED, Resistor, Buzzer, Pushbutton, DS3231 RTC, MicroSD, QR Scanner
   Includes realistic electrical properties, burnout mechanics, and Web Audio buzzer.
   ========================================================================== */

export class AudioBuzzerPlayer {
  constructor() {
    this.audioCtx = null;
    this.oscillator = null;
    this.gainNode = null;
    this.isPlaying = false;
    this.isMuted = false;
  }

  ensureContext() {
    if (typeof window === 'undefined') return;
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  playTone(freq = 2400, durationMs = null) {
    if (this.isMuted) return;
    try {
      this.ensureContext();
      if (!this.audioCtx) return;

      this.stopTone();

      this.oscillator = this.audioCtx.createOscillator();
      this.gainNode = this.audioCtx.createGain();

      this.oscillator.type = 'square'; // Classic piezo buzzer wave
      this.oscillator.frequency.setValueAtTime(freq, this.audioCtx.currentTime);

      this.gainNode.gain.setValueAtTime(0.08, this.audioCtx.currentTime);
      this.oscillator.connect(this.gainNode);
      this.gainNode.connect(this.audioCtx.destination);

      this.oscillator.start();
      this.isPlaying = true;

      if (durationMs) {
        setTimeout(() => this.stopTone(), durationMs);
      }
    } catch (e) {
      console.warn('Audio tone failed', e);
    }
  }

  playPattern(beeps) {
    if (this.isMuted) return;
    let delay = 0;
    for (const b of beeps) {
      setTimeout(() => {
        this.playTone(b.freq || 2400, b.duration || 100);
      }, delay);
      delay += (b.duration || 100) + (b.pause || 80);
    }
  }

  stopTone() {
    if (this.oscillator && this.isPlaying) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch (e) {}
      this.oscillator = null;
      this.isPlaying = false;
    }
  }

  setMuted(muted) {
    this.isMuted = muted;
    if (muted) this.stopTone();
  }
}

export const globalAudioBuzzer = new AudioBuzzerPlayer();

export class CircuitComponent {
  constructor(type, id, x = 100, y = 100) {
    this.type = type;
    this.id = id || `comp_${type}_${Date.now()}`;
    this.x = x;
    this.y = y;
    this.pins = []; // Array of { id, name, relX, relY, connectedNet: null }
    this.state = {};
  }
}

export class LEDComponent extends CircuitComponent {
  constructor(id, color = 'green', x = 0, y = 0) {
    super('led', id, x, y);
    this.color = color;
    this.state = {
      isLit: false,
      isBurntOut: false,
      voltage: 0,
      current: 0
    };
    this.forwardVoltage = color === 'red' ? 1.8 : 2.2;
    this.pins = [
      { id: `${this.id}_anode`, name: 'Anode (+)', relX: 6, relY: 48, connectedHole: null },
      { id: `${this.id}_cathode`, name: 'Cathode (-)', relX: 22, relY: 48, connectedHole: null }
    ];
  }
}

export class ResistorComponent extends CircuitComponent {
  constructor(id, ohms = 220, x = 0, y = 0) {
    super('resistor', id, x, y);
    this.ohms = ohms;
    this.pins = [
      { id: `${this.id}_pin1`, name: 'Pin 1', relX: 0, relY: 8, connectedHole: null },
      { id: `${this.id}_pin2`, name: 'Pin 2', relX: 44, relY: 8, connectedHole: null }
    ];
  }

  getBands() {
    // 4-band resistor color codes
    const digitColors = ['#000000', '#78350f', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#64748b', '#ffffff'];
    if (this.ohms === 220) return ['#ef4444', '#ef4444', '#78350f', '#f59e0b']; // Red Red Brown Gold
    if (this.ohms === 330) return ['#f97316', '#f97316', '#78350f', '#f59e0b']; // Orange Orange Brown Gold
    if (this.ohms === 1000) return ['#78350f', '#000000', '#ef4444', '#f59e0b']; // Brown Black Red Gold
    if (this.ohms === 10000) return ['#78350f', '#000000', '#f97316', '#f59e0b']; // Brown Black Orange Gold
    return ['#ef4444', '#ef4444', '#78350f', '#f59e0b'];
  }
}

export class BuzzerComponent extends CircuitComponent {
  constructor(id, x = 0, y = 0) {
    super('buzzer', id, x, y);
    this.state = { isSounding: false };
    this.pins = [
      { id: `${this.id}_pos`, name: 'Positive (+)', relX: 10, relY: 40, connectedHole: null },
      { id: `${this.id}_neg`, name: 'Negative (-)', relX: 32, relY: 40, connectedHole: null }
    ];
  }
}

export class PushbuttonComponent extends CircuitComponent {
  constructor(id, x = 0, y = 0) {
    super('button', id, x, y);
    this.state = { isPressed: false };
    this.pins = [
      { id: `${this.id}_t1a`, name: 'Terminal 1A', relX: 4, relY: 4, connectedHole: null },
      { id: `${this.id}_t1b`, name: 'Terminal 1B', relX: 28, relY: 4, connectedHole: null },
      { id: `${this.id}_t2a`, name: 'Terminal 2A', relX: 4, relY: 28, connectedHole: null },
      { id: `${this.id}_t2b`, name: 'Terminal 2B', relX: 28, relY: 28, connectedHole: null }
    ];
  }
}

export class RTCModuleComponent extends CircuitComponent {
  constructor(id, x = 0, y = 0) {
    super('rtc', id, x, y);
    this.pins = [
      { id: `${this.id}_vcc`, name: 'VCC', relX: 12, relY: 44, connectedHole: null },
      { id: `${this.id}_gnd`, name: 'GND', relX: 28, relY: 44, connectedHole: null },
      { id: `${this.id}_sda`, name: 'SDA', relX: 44, relY: 44, connectedHole: null },
      { id: `${this.id}_scl`, name: 'SCL', relX: 60, relY: 44, connectedHole: null }
    ];
  }

  getTimestamp() {
    return new Date().toISOString().replace('T', ' ').substring(0, 19);
  }
}

export class MicroSDModuleComponent extends CircuitComponent {
  constructor(id, x = 0, y = 0) {
    super('microsd', id, x, y);
    this.pins = [
      { id: `${this.id}_cs`,   name: 'CS',   relX: 8,  relY: 44, connectedHole: null },
      { id: `${this.id}_sck`,  name: 'SCK',  relX: 20, relY: 44, connectedHole: null },
      { id: `${this.id}_mosi`, name: 'MOSI', relX: 32, relY: 44, connectedHole: null },
      { id: `${this.id}_miso`, name: 'MISO', relX: 44, relY: 44, connectedHole: null },
      { id: `${this.id}_vcc`,  name: 'VCC',  relX: 54, relY: 44, connectedHole: null },
      { id: `${this.id}_gnd`,  name: 'GND',  relX: 64, relY: 44, connectedHole: null }
    ];
  }
}

export class ScannerModuleComponent extends CircuitComponent {
  constructor(id, x = 0, y = 0) {
    super('scanner', id, x, y);
    this.pins = [
      { id: `${this.id}_vcc`, name: 'VCC', relX: 14, relY: 48, connectedHole: null },
      { id: `${this.id}_gnd`, name: 'GND', relX: 32, relY: 48, connectedHole: null },
      { id: `${this.id}_tx`,  name: 'TX',  relX: 50, relY: 48, connectedHole: null },
      { id: `${this.id}_rx`,  name: 'RX',  relX: 68, relY: 48, connectedHole: null }
    ];
  }
}
