/* ==========================================================================
   Pi Hardware Definitions & Pin Models
   Supports Raspberry Pi 4/5 (40-Pin Header) and Raspberry Pi Pico (RP2040)
   ========================================================================== */

export const RPI_PINS = [
  // Pin 1 to 40 (Odd left/top, Even right/bottom standard header)
  { pin: 1,  name: '3V3 Power', bcm: null, type: 'power', volt: 3.3 },
  { pin: 2,  name: '5V Power',  bcm: null, type: 'power', volt: 5.0 },
  { pin: 3,  name: 'GPIO 2 (SDA)', bcm: 2, type: 'gpio', volt: 0 },
  { pin: 4,  name: '5V Power',  bcm: null, type: 'power', volt: 5.0 },
  { pin: 5,  name: 'GPIO 3 (SCL)', bcm: 3, type: 'gpio', volt: 0 },
  { pin: 6,  name: 'Ground',    bcm: null, type: 'gnd',   volt: 0 },
  { pin: 7,  name: 'GPIO 4',    bcm: 4, type: 'gpio', volt: 0 },
  { pin: 8,  name: 'GPIO 14 (TX)', bcm: 14, type: 'gpio', volt: 0 },
  { pin: 9,  name: 'Ground',    bcm: null, type: 'gnd',   volt: 0 },
  { pin: 10, name: 'GPIO 15 (RX)', bcm: 15, type: 'gpio', volt: 0 },
  { pin: 11, name: 'GPIO 17',   bcm: 17, type: 'gpio', volt: 0 },
  { pin: 12, name: 'GPIO 18 (PWM)', bcm: 18, type: 'gpio', volt: 0 },
  { pin: 13, name: 'GPIO 27',   bcm: 27, type: 'gpio', volt: 0 },
  { pin: 14, name: 'Ground',    bcm: null, type: 'gnd',   volt: 0 },
  { pin: 15, name: 'GPIO 22',   bcm: 22, type: 'gpio', volt: 0 },
  { pin: 16, name: 'GPIO 23',   bcm: 23, type: 'gpio', volt: 0 },
  { pin: 17, name: '3V3 Power', bcm: null, type: 'power', volt: 3.3 },
  { pin: 18, name: 'GPIO 24',   bcm: 24, type: 'gpio', volt: 0 },
  { pin: 19, name: 'GPIO 10 (MOSI)', bcm: 10, type: 'gpio', volt: 0 },
  { pin: 20, name: 'Ground',    bcm: null, type: 'gnd',   volt: 0 },
  { pin: 21, name: 'GPIO 9 (MISO)', bcm: 9, type: 'gpio', volt: 0 },
  { pin: 22, name: 'GPIO 25',   bcm: 25, type: 'gpio', volt: 0 },
  { pin: 23, name: 'GPIO 11 (SCLK)', bcm: 11, type: 'gpio', volt: 0 },
  { pin: 24, name: 'GPIO 8 (CE0)', bcm: 8, type: 'gpio', volt: 0 },
  { pin: 25, name: 'Ground',    bcm: null, type: 'gnd',   volt: 0 },
  { pin: 26, name: 'GPIO 7 (CE1)', bcm: 7, type: 'gpio', volt: 0 },
  { pin: 27, name: 'ID_SD (EEPROM)', bcm: 0, type: 'system', volt: 0 },
  { pin: 28, name: 'ID_SC (EEPROM)', bcm: 1, type: 'system', volt: 0 },
  { pin: 29, name: 'GPIO 5',    bcm: 5, type: 'gpio', volt: 0 },
  { pin: 30, name: 'Ground',    bcm: null, type: 'gnd',   volt: 0 },
  { pin: 31, name: 'GPIO 6',    bcm: 6, type: 'gpio', volt: 0 },
  { pin: 32, name: 'GPIO 12 (PWM)', bcm: 12, type: 'gpio', volt: 0 },
  { pin: 33, name: 'GPIO 13 (PWM)', bcm: 13, type: 'gpio', volt: 0 },
  { pin: 34, name: 'Ground',    bcm: null, type: 'gnd',   volt: 0 },
  { pin: 35, name: 'GPIO 19 (MISO)', bcm: 19, type: 'gpio', volt: 0 },
  { pin: 36, name: 'GPIO 16',   bcm: 16, type: 'gpio', volt: 0 },
  { pin: 37, name: 'GPIO 26',   bcm: 26, type: 'gpio', volt: 0 },
  { pin: 38, name: 'GPIO 20 (MOSI)', bcm: 20, type: 'gpio', volt: 0 },
  { pin: 39, name: 'Ground',    bcm: null, type: 'gnd',   volt: 0 },
  { pin: 40, name: 'GPIO 21 (SCLK)', bcm: 21, type: 'gpio', volt: 0 }
];

export const PICO_PINS = [
  // Left side (Pins 1 to 20, top to bottom)
  { pin: 1,  name: 'GP0 (UART0 TX)', gp: 0, type: 'gpio', volt: 0, side: 'left' },
  { pin: 2,  name: 'GP1 (UART0 RX)', gp: 1, type: 'gpio', volt: 0, side: 'left' },
  { pin: 3,  name: 'GND', gp: null, type: 'gnd', volt: 0, side: 'left' },
  { pin: 4,  name: 'GP2 (I2C1 SDA)', gp: 2, type: 'gpio', volt: 0, side: 'left' },
  { pin: 5,  name: 'GP3 (I2C1 SCL)', gp: 3, type: 'gpio', volt: 0, side: 'left' },
  { pin: 6,  name: 'GP4 (I2C0 SDA)', gp: 4, type: 'gpio', volt: 0, side: 'left' },
  { pin: 7,  name: 'GP5 (I2C0 SCL)', gp: 5, type: 'gpio', volt: 0, side: 'left' },
  { pin: 8,  name: 'GND', gp: null, type: 'gnd', volt: 0, side: 'left' },
  { pin: 9,  name: 'GP6', gp: 6, type: 'gpio', volt: 0, side: 'left' },
  { pin: 10, name: 'GP7', gp: 7, type: 'gpio', volt: 0, side: 'left' },
  { pin: 11, name: 'GP8', gp: 8, type: 'gpio', volt: 0, side: 'left' },
  { pin: 12, name: 'GP9', gp: 9, type: 'gpio', volt: 0, side: 'left' },
  { pin: 13, name: 'GND', gp: null, type: 'gnd', volt: 0, side: 'left' },
  { pin: 14, name: 'GP10 (SPI1 SCK)', gp: 10, type: 'gpio', volt: 0, side: 'left' },
  { pin: 15, name: 'GP11 (SPI1 TX)',  gp: 11, type: 'gpio', volt: 0, side: 'left' },
  { pin: 16, name: 'GP12 (SPI1 RX)',  gp: 12, type: 'gpio', volt: 0, side: 'left' },
  { pin: 17, name: 'GP13 (Buzzer)',   gp: 13, type: 'gpio', volt: 0, side: 'left' },
  { pin: 18, name: 'GND', gp: null, type: 'gnd', volt: 0, side: 'left' },
  { pin: 19, name: 'GP14 (Green LED)', gp: 14, type: 'gpio', volt: 0, side: 'left' },
  { pin: 20, name: 'GP15 (Red LED)',   gp: 15, type: 'gpio', volt: 0, side: 'left' },

  // Right side (Pins 21 to 40, bottom to top in pin number)
  { pin: 21, name: 'GP16 (SPI0 RX)', gp: 16, type: 'gpio', volt: 0, side: 'right' },
  { pin: 22, name: 'GP17 (SPI0 CS)', gp: 17, type: 'gpio', volt: 0, side: 'right' },
  { pin: 23, name: 'GND', gp: null, type: 'gnd', volt: 0, side: 'right' },
  { pin: 24, name: 'GP18 (SPI0 SCK)', gp: 18, type: 'gpio', volt: 0, side: 'right' },
  { pin: 25, name: 'GP19 (SPI0 TX)',  gp: 19, type: 'gpio', volt: 0, side: 'right' },
  { pin: 26, name: 'GP20', gp: 20, type: 'gpio', volt: 0, side: 'right' },
  { pin: 27, name: 'GP21', gp: 21, type: 'gpio', volt: 0, side: 'right' },
  { pin: 28, name: 'GND', gp: null, type: 'gnd', volt: 0, side: 'right' },
  { pin: 29, name: 'GP22', gp: 22, type: 'gpio', volt: 0, side: 'right' },
  { pin: 30, name: 'RUN',  gp: null, type: 'system', volt: 3.3, side: 'right' },
  { pin: 31, name: 'GP26 (ADC0)', gp: 26, type: 'gpio', volt: 0, side: 'right' },
  { pin: 32, name: 'GP27 (ADC1)', gp: 27, type: 'gpio', volt: 0, side: 'right' },
  { pin: 33, name: 'GND_ADC', gp: null, type: 'gnd', volt: 0, side: 'right' },
  { pin: 34, name: 'GP28 (ADC2)', gp: 28, type: 'gpio', volt: 0, side: 'right' },
  { pin: 35, name: 'ADC_VREF', gp: null, type: 'power', volt: 3.3, side: 'right' },
  { pin: 36, name: '3V3(OUT)', gp: null, type: 'power', volt: 3.3, side: 'right' },
  { pin: 37, name: '3V3_EN',   gp: null, type: 'system', volt: 3.3, side: 'right' },
  { pin: 38, name: 'GND',      gp: null, type: 'gnd', volt: 0, side: 'right' },
  { pin: 39, name: 'VSYS',     gp: null, type: 'power', volt: 5.0, side: 'right' },
  { pin: 40, name: 'VBUS',     gp: null, type: 'power', volt: 5.0, side: 'right' }
];

export class HardwareController {
  constructor(boardType = 'rpi5') {
    this.boardType = boardType;
    this.pinStates = new Map();
    this.listeners = new Set();
    this.initPins();
  }

  setBoard(boardType) {
    this.boardType = boardType;
    this.initPins();
    this.notify();
  }

  initPins() {
    this.pinStates.clear();
    const pinDefs = this.boardType === 'pico' ? PICO_PINS : RPI_PINS;
    
    for (const p of pinDefs) {
      this.pinStates.set(p.pin, {
        ...p,
        mode: p.type === 'power' || p.type === 'gnd' ? p.type : 'INPUT',
        value: 0,
        voltage: p.volt || 0,
        pull: 'NONE' // 'UP', 'DOWN', 'NONE'
      });
    }
  }

  setPinMode(pinId, mode, pull = 'NONE') {
    const pin = this.getPin(pinId);
    if (!pin) return;
    if (pin.type === 'power' || pin.type === 'gnd') return; // Fixed pins
    pin.mode = mode.toUpperCase();
    pin.pull = pull.toUpperCase();
    this.notify();
  }

  setPinOutput(pinId, value) {
    const pin = this.getPin(pinId);
    if (!pin) return;
    if (pin.type === 'power' || pin.type === 'gnd') return;
    
    pin.value = value ? 1 : 0;
    pin.voltage = value ? 3.3 : 0.0;
    this.notify();
  }

  readPin(pinId) {
    const pin = this.getPin(pinId);
    return pin ? pin.value : 0;
  }

  getPin(pinId) {
    // Can be numeric board pin (1..40) or BCM number (e.g. bcm: 14) or GP (gp: 14)
    if (typeof pinId === 'number' && this.pinStates.has(pinId)) {
      return this.pinStates.get(pinId);
    }
    
    // Look up by BCM or GP
    for (const pin of this.pinStates.values()) {
      if (this.boardType === 'pico') {
        if (pin.gp === pinId || `GP${pin.gp}` === pinId) return pin;
      } else {
        if (pin.bcm === pinId || `GPIO${pin.bcm}` === pinId) return pin;
      }
    }
    return null;
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    for (const cb of this.listeners) {
      cb(this);
    }
  }
}
