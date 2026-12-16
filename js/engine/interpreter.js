/* ==========================================================================
   Python / MicroPython Virtual Interpreter & Execution Engine
   Supports RPi.GPIO & MicroPython machine.Pin, loops, sleeps, console logs,
   and diagnostics for unrecognized lines.
   ========================================================================== */

export class VirtualInterpreter {
  constructor(hardware, circuitSolver, consoleCallback) {
    this.hardware = hardware;
    this.circuitSolver = circuitSolver;
    this.log = consoleCallback || console.log;
    this.isRunning = false;
    this.abortController = null;
    this.bcmMode = true; // true = BCM, false = BOARD
  }

  async run(codeText) {
    if (this.isRunning) {
      this.stop();
      await new Promise(r => setTimeout(r, 50));
    }

    this.isRunning = true;
    this.abortController = new AbortController();
    const signal = this.abortController.signal;

    this.log('info', '▶ Starting virtual script execution...');

    try {
      const lines = codeText.split('\n');
      let validCommands = 0;
      let lineIndex = 0;

      // Variables dictionary
      const scope = {
        HIGH: 1,
        LOW: 0,
        OUT: 'OUTPUT',
        IN: 'INPUT',
        PUD_UP: 'UP',
        PUD_DOWN: 'DOWN'
      };

      // Loop over lines
      while (lineIndex < lines.length && this.isRunning && !signal.aborted) {
        let rawLine = lines[lineIndex].trim();
        lineIndex++;

        // Comments and empty lines
        if (!rawLine || rawLine.startsWith('#')) continue;

        // Strip inline comments
        if (rawLine.includes('#')) {
          rawLine = rawLine.split('#')[0].trim();
        }

        // Handle print(...)
        if (rawLine.startsWith('print(') && rawLine.endsWith(')')) {
          const content = rawLine.substring(6, rawLine.length - 1);
          let evaluated = content;
          if (content.startsWith('"') || content.startsWith("'")) {
            evaluated = content.slice(1, -1);
          } else if (scope[content] !== undefined) {
            evaluated = scope[content];
          }
          this.log('info', `[stdout] ${evaluated}`);
          validCommands++;
          continue;
        }

        // Handle time.sleep(...) or sleep(...)
        const sleepMatch = rawLine.match(/(?:time\.)?sleep(?:_ms)?\(([^)]+)\)/);
        if (sleepMatch) {
          let s = parseFloat(sleepMatch[1]);
          if (isNaN(s)) s = scope[sleepMatch[1]] || 1;
          const isMs = rawLine.includes('sleep_ms');
          const ms = isMs ? s : s * 1000;

          validCommands++;
          await new Promise(resolve => {
            const timeout = setTimeout(resolve, Math.max(10, ms));
            signal.addEventListener('abort', () => clearTimeout(timeout));
          });
          continue;
        }

        // Handle RPi.GPIO setmode
        if (rawLine.includes('GPIO.setmode(')) {
          if (rawLine.includes('BCM')) this.bcmMode = true;
          if (rawLine.includes('BOARD')) this.bcmMode = false;
          validCommands++;
          continue;
        }

        // Handle GPIO.setup(pin, GPIO.OUT / GPIO.IN)
        const setupMatch = rawLine.match(/GPIO\.setup\(([^,]+),\s*GPIO\.(OUT|IN)(?:,\s*pull_up_down=GPIO\.(PUD_UP|PUD_DOWN))?\)/);
        if (setupMatch) {
          const pinVal = this.evalPin(setupMatch[1], scope);
          const mode = setupMatch[2];
          const pull = setupMatch[3] ? (setupMatch[3] === 'PUD_UP' ? 'UP' : 'DOWN') : 'NONE';

          this.hardware.setPinMode(pinVal, mode, pull);
          this.circuitSolver.solve();
          validCommands++;
          continue;
        }

        // Handle GPIO.output(pin, GPIO.HIGH / GPIO.LOW / 1 / 0)
        const outputMatch = rawLine.match(/GPIO\.output\(([^,]+),\s*([^)]+)\)/);
        if (outputMatch) {
          const pinVal = this.evalPin(outputMatch[1], scope);
          let valStr = outputMatch[2].replace('GPIO.', '').trim();
          let state = 0;
          if (valStr === 'HIGH' || valStr === 'True' || valStr === '1') state = 1;

          this.hardware.setPinOutput(pinVal, state);
          this.circuitSolver.solve();
          validCommands++;
          continue;
        }

        // Handle MicroPython Pin(pin, Pin.OUT / Pin.IN)
        const uPyPinMatch = rawLine.match(/([a-zA-Z0-9_]+)\s*=\s*(?:machine\.)?Pin\(([^,]+),\s*(?:Pin\.)?(OUT|IN)\)/);
        if (uPyPinMatch) {
          const varName = uPyPinMatch[1];
          const pinVal = this.evalPin(uPyPinMatch[2], scope);
          const mode = uPyPinMatch[3];

          this.hardware.setPinMode(pinVal, mode);
          scope[varName] = pinVal;
          this.circuitSolver.solve();
          validCommands++;
          continue;
        }

        // Handle MicroPython obj.value(1 / 0) or obj.on() / obj.off()
        const uPyValMatch = rawLine.match(/([a-zA-Z0-9_]+)\.(value|on|off|toggle)\(([^)]*)\)/);
        if (uPyValMatch) {
          const varName = uPyValMatch[1];
          const method = uPyValMatch[2];
          const arg = uPyValMatch[3].trim();
          const pinVal = scope[varName];

          if (pinVal !== undefined) {
            let state = 0;
            if (method === 'on') state = 1;
            else if (method === 'off') state = 0;
            else if (method === 'toggle') {
              state = this.hardware.readPin(pinVal) ? 0 : 1;
            } else if (method === 'value') {
              if (arg === '') {
                // Read input
                const readVal = this.hardware.readPin(pinVal);
                scope['last_read'] = readVal;
                continue;
              } else {
                state = parseInt(arg) || (scope[arg] ? 1 : 0);
              }
            }

            this.hardware.setPinOutput(pinVal, state);
            this.circuitSolver.solve();
            validCommands++;
            continue;
          }
        }

        // Handle basic assignments like `led = 14` or `state = 1`
        const assignMatch = rawLine.match(/^([a-zA-Z0-9_]+)\s*=\s*([^=]+)$/);
        if (assignMatch && !rawLine.startsWith('if') && !rawLine.startsWith('while')) {
          const key = assignMatch[1].trim();
          const val = assignMatch[2].trim();
          scope[key] = isNaN(val) ? val : parseFloat(val);
          validCommands++;
          continue;
        }

        // Handle while loops (e.g., `while True:` or `while count < 10:`)
        if (rawLine.startsWith('while True:') || rawLine.startsWith('while 1:')) {
          // Find indented loop block
          const block = [];
          while (lineIndex < lines.length) {
            const nextL = lines[lineIndex];
            if (nextL.trim() && !nextL.startsWith(' ') && !nextL.startsWith('\t')) {
              break;
            }
            block.push(nextL);
            lineIndex++;
          }

          // Execute loop block repeatedly while running
          validCommands++;
          let loopCount = 0;
          while (this.isRunning && !signal.aborted) {
            await this.executeBlock(block, scope, signal);
            loopCount++;
            if (loopCount % 50 === 0) {
              await new Promise(r => setTimeout(r, 10)); // Yield to event loop
            }
          }
          break;
        }
      }

      if (validCommands === 0) {
        this.log('warn', '⚠ Diagnostic Notice: Code ran, but 0 active GPIO instructions were recognized.');
      } else {
        this.log('success', `✔ Execution completed successfully (${validCommands} commands processed).`);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        this.log('error', `Execution Error: ${err.message}`);
      }
    } finally {
      this.isRunning = false;
    }
  }

  async executeBlock(blockLines, scope, signal) {
    for (let l of blockLines) {
      if (signal.aborted || !this.isRunning) break;
      l = l.trim();
      if (!l || l.startsWith('#')) continue;

      // Handle sleep
      const sleepMatch = l.match(/(?:time\.)?sleep(?:_ms)?\(([^)]+)\)/);
      if (sleepMatch) {
        let s = parseFloat(sleepMatch[1]) || 1;
        const isMs = l.includes('sleep_ms');
        const ms = isMs ? s : s * 1000;
        await new Promise(resolve => {
          const timeout = setTimeout(resolve, Math.max(10, ms));
          signal.addEventListener('abort', () => clearTimeout(timeout));
        });
        continue;
      }

      // Handle output
      const outputMatch = l.match(/GPIO\.output\(([^,]+),\s*([^)]+)\)/);
      if (outputMatch) {
        const pinVal = this.evalPin(outputMatch[1], scope);
        let valStr = outputMatch[2].replace('GPIO.', '').trim();
        const state = (valStr === 'HIGH' || valStr === '1' || valStr === 'True') ? 1 : 0;
        this.hardware.setPinOutput(pinVal, state);
        this.circuitSolver.solve();
        continue;
      }

      // Handle MicroPython obj.value / on / off / toggle
      const uPyValMatch = l.match(/([a-zA-Z0-9_]+)\.(value|on|off|toggle)\(([^)]*)\)/);
      if (uPyValMatch) {
        const varName = uPyValMatch[1];
        const method = uPyValMatch[2];
        const arg = uPyValMatch[3].trim();
        const pinVal = scope[varName];

        if (pinVal !== undefined) {
          let state = 0;
          if (method === 'on') state = 1;
          else if (method === 'off') state = 0;
          else if (method === 'toggle') {
            state = this.hardware.readPin(pinVal) ? 0 : 1;
          } else if (method === 'value') {
            state = parseInt(arg) || (scope[arg] ? 1 : 0);
          }
          this.hardware.setPinOutput(pinVal, state);
          this.circuitSolver.solve();
          continue;
        }
      }

      // Handle print
      if (l.startsWith('print(') && l.endsWith(')')) {
        const content = l.substring(6, l.length - 1).replace(/^['"]|['"]$/g, '');
        this.log('info', `[stdout] ${content}`);
      }
    }
  }

  evalPin(pinExpr, scope) {
    pinExpr = pinExpr.trim();
    if (scope[pinExpr] !== undefined) return scope[pinExpr];
    const n = parseInt(pinExpr);
    return isNaN(n) ? pinExpr : n;
  }

  stop() {
    this.isRunning = false;
    if (this.abortController) {
      this.abortController.abort();
    }
    this.log('warn', '⏹ Script execution stopped.');
  }
}
