/* ==========================================================================
   Wire Management & Interactive Bezier Rendering
   Handles wire creation, color selection, drag-to-connect, and deletion.
   Includes scope-checking to prevent backspace keystrokes inside code editor!
   ========================================================================== */

export class WireManager {
  constructor(svgElement, getCoordsCallback) {
    this.svg = svgElement;
    this.getCoords = getCoordsCallback;
    this.wires = []; // Array of { id, fromId, toId, color }
    this.activeColor = '#ef4444'; // Red default
    this.isConnecting = false;
    this.connectStartPin = null;
    this.selectedWireId = null;
    this.listeners = new Set();

    this.previewPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    this.previewPath.setAttribute('class', 'wire-preview');
    this.previewPath.setAttribute('stroke', this.activeColor);
    this.previewPath.setAttribute('stroke-width', '4');
    this.previewPath.style.display = 'none';
    this.svg.appendChild(this.previewPath);

    this.bindEvents();
  }

  setColor(color) {
    this.activeColor = color;
    this.previewPath.setAttribute('stroke', color);
  }

  startConnection(pinId) {
    this.isConnecting = true;
    this.connectStartPin = pinId;
    this.previewPath.style.display = 'block';
  }

  updatePreview(mouseX, mouseY) {
    if (!this.isConnecting || !this.connectStartPin) return;
    const startCoord = this.getCoords(this.connectStartPin);
    if (!startCoord) return;

    const pathData = this.calculateBezier(startCoord.x, startCoord.y, mouseX, mouseY);
    this.previewPath.setAttribute('d', pathData);
  }

  completeConnection(targetPinId) {
    if (!this.isConnecting || !this.connectStartPin) return false;
    if (this.connectStartPin === targetPinId) {
      this.cancelConnection();
      return false;
    }

    const wire = {
      id: `wire_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      fromId: this.connectStartPin,
      toId: targetPinId,
      color: this.activeColor
    };

    this.wires.push(wire);
    this.cancelConnection();
    this.renderWires();
    this.notify();
    return true;
  }

  cancelConnection() {
    this.isConnecting = false;
    this.connectStartPin = null;
    this.previewPath.style.display = 'none';
    this.previewPath.removeAttribute('d');
  }

  removeWire(wireId) {
    this.wires = this.wires.filter(w => w.id !== wireId);
    if (this.selectedWireId === wireId) {
      this.selectedWireId = null;
    }
    this.renderWires();
    this.notify();
  }

  clearWires() {
    this.wires = [];
    this.selectedWireId = null;
    this.renderWires();
    this.notify();
  }

  calculateBezier(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const sag = Math.min(dist * 0.4, 90); // Realistic natural hanging sag

    const cx1 = x1 + dx * 0.25;
    const cy1 = y1 + dy * 0.25 + sag;
    const cx2 = x1 + dx * 0.75;
    const cy2 = y1 + dy * 0.75 + sag;

    return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
  }

  renderWires() {
    // Keep preview path
    const oldPaths = this.svg.querySelectorAll('.wire-path, .wire-pin-head');
    oldPaths.forEach(p => p.remove());

    for (const wire of this.wires) {
      const from = this.getCoords(wire.fromId);
      const to = this.getCoords(wire.toId);
      if (!from || !to) continue;

      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('class', `wire-path ${wire.id === this.selectedWireId ? 'selected' : ''}`);
      path.setAttribute('d', this.calculateBezier(from.x, from.y, to.x, to.y));
      path.setAttribute('stroke', wire.color);
      path.setAttribute('stroke-width', '4');
      path.dataset.wireId = wire.id;

      path.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedWireId = this.selectedWireId === wire.id ? null : wire.id;
        this.renderWires();
      });

      // Pin head terminals (metallic ferrules)
      const head1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      head1.setAttribute('class', 'wire-pin-head');
      head1.setAttribute('cx', from.x);
      head1.setAttribute('cy', from.y);
      head1.setAttribute('r', '4');
      head1.setAttribute('fill', '#000');
      head1.setAttribute('stroke', wire.color);
      head1.setAttribute('stroke-width', '2');

      const head2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      head2.setAttribute('class', 'wire-pin-head');
      head2.setAttribute('cx', to.x);
      head2.setAttribute('cy', to.y);
      head2.setAttribute('r', '4');
      head2.setAttribute('fill', '#000');
      head2.setAttribute('stroke', wire.color);
      head2.setAttribute('stroke-width', '2');

      this.svg.appendChild(path);
      this.svg.appendChild(head1);
      this.svg.appendChild(head2);
    }
  }

  bindEvents() {
    // Keyboard delete shortcut with SCOPE CHECKING!
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' || e.key === 'Delete') {
        const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        if (activeTag === 'textarea' || activeTag === 'input') {
          // DO NOT delete wire while user is editing code!
          return;
        }

        if (this.selectedWireId) {
          e.preventDefault();
          this.removeWire(this.selectedWireId);
        }
      } else if (e.key === 'Escape') {
        this.cancelConnection();
      }
    });
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify() {
    for (const cb of this.listeners) cb(this);
  }
}
