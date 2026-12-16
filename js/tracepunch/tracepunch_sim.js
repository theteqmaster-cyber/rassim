/* ==========================================================================
   TracePunch Simulation Engine - TEXPO STEAMon26 "MOVE! Farm to Market"
   Offline-first QR Punch Card Provenance System & Cryptographic Hash Chaining
   ========================================================================== */

import { globalAudioBuzzer } from '../engine/components.js';

export const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

export class TracePunchSystem {
  constructor() {
    this.farmer = {
      name: 'Temba Moyo',
      coop: 'Chirundu North Cooperative',
      memberId: 'TM-4082',
      plot: 'Plot #04 (4.5 Ha - Maize & Chillies)',
      phone: 'Offline / Feature Phone'
    };

    this.qrBadges = [
      {
        id: 'plot',
        title: 'FARM PLOT',
        desc: 'Plot #04 Boundary Confirmation',
        code: 'ACT:PLOT|ID:REG-PLOT-04-CHIRUNDU|CERT:PFA-V1',
        icon: '🚜',
        type: 'PLOT_CHECK'
      },
      {
        id: 'water',
        title: 'CLEAN WATER',
        desc: 'Borehole B2 (PFA Lab Tested Clean)',
        code: 'ACT:WATER|SRC:BOREHOLE-B2|TEST_DATE:2026-09-15|COLI:0',
        icon: '💧',
        type: 'WATER_AUDIT'
      },
      {
        id: 'fertilizer',
        title: 'ORGANIC BIO-FERT',
        desc: 'Co-op Approved Compost (Batch B-82)',
        code: 'ACT:INPUT_FERT|NAME:ORG-BIOFERT|BATCH:B-82|CERT:G.A.P-OK',
        icon: '🧪',
        type: 'INPUT_USE'
      },
      {
        id: 'pesticide',
        title: 'SAFE FUNGICIDE',
        desc: 'Copper Hydroxide (PHI: 14 Days)',
        code: 'ACT:INPUT_PEST|CHEM:COPPER-HYDRX|PHI_DAYS:14|DOSE:2.5KG_HA',
        icon: '🛡️',
        type: 'INPUT_USE'
      },
      {
        id: 'harvest',
        title: 'HARVEST BATCH',
        desc: 'Crate #104 Picked (Grade A - 25kg)',
        code: 'ACT:HARVEST|CRATE:104|GRADE:A|NET_KG:25.0',
        icon: '🌾',
        type: 'HARVEST_LOG'
      },
      {
        id: 'tampered',
        title: 'EXPIRED CHEMICAL',
        desc: 'Unapproved / Banned Substance Test',
        code: 'ACT:REJECT|CHEM:DICOFOL-EXPIRED|BANNED:TRUE',
        icon: '⚠️',
        type: 'INVALID_SCAN'
      }
    ];

    this.microSdAuditChain = []; // Array of records on Field Node
    this.hubDatabase = []; // Array of records docked to Pi 5 Hub
    this.currentBatch = null;
    this.isDocked = false;
    this.listeners = new Set();

    this.initDefaultChain();
  }

  async initDefaultChain() {
    // Populate an initial clean baseline chain
    this.microSdAuditChain = [];
    const baselineEvents = [
      { badgeId: 'plot', offsetMinutes: 180 },
      { badgeId: 'water', offsetMinutes: 140 },
      { badgeId: 'fertilizer', offsetMinutes: 90 },
      { badgeId: 'pesticide', offsetMinutes: 45 }
    ];

    let prevHash = GENESIS_HASH;
    const now = Date.now();

    for (let i = 0; i < baselineEvents.length; i++) {
      const b = this.qrBadges.find(x => x.id === baselineEvents[i].badgeId);
      const timeStr = new Date(now - baselineEvents[i].offsetMinutes * 60000)
        .toISOString()
        .replace('T', ' ')
        .substring(0, 19);

      const recordData = `${prevHash}|${timeStr}|${this.farmer.memberId}|${b.type}|${b.code}`;
      const recHash = await this.sha256(recordData);

      this.microSdAuditChain.push({
        index: i + 1,
        timestamp: timeStr,
        farmerId: this.farmer.memberId,
        eventType: b.type,
        payload: b.code,
        prevHash: prevHash,
        hash: recHash,
        isTampered: false
      });

      prevHash = recHash;
    }

    this.notify();
  }

  async sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const cryptoApi = (typeof globalThis !== 'undefined' && globalThis.crypto) || (typeof window !== 'undefined' && window.crypto);
    const hashBuffer = await cryptoApi.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Farmer triggers a scan from the physical punch card
  async scanPunchCard(badgeId) {
    const badge = this.qrBadges.find(b => b.id === badgeId);
    if (!badge) return null;

    const rtcTime = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const prevHash = this.microSdAuditChain.length > 0
      ? this.microSdAuditChain[this.microSdAuditChain.length - 1].hash
      : GENESIS_HASH;

    // Check if valid or invalid QR badge
    if (badge.type === 'INVALID_SCAN') {
      // Sound error buzz: 2 low tones
      globalAudioBuzzer.playPattern([
        { freq: 440, duration: 180, pause: 80 },
        { freq: 440, duration: 250, pause: 0 }
      ]);

      const failedResult = {
        success: false,
        badge: badge,
        timestamp: rtcTime,
        reason: 'REJECTED: Code contains prohibited/unapproved input'
      };

      this.notify({ event: 'scan_error', data: failedResult });
      return failedResult;
    }

    // Success sound: High affirmative chirp (2400Hz, 150ms)
    globalAudioBuzzer.playTone(2400, 150);

    const recordData = `${prevHash}|${rtcTime}|${this.farmer.memberId}|${badge.type}|${badge.code}`;
    const hash = await this.sha256(recordData);

    const newRecord = {
      index: this.microSdAuditChain.length + 1,
      timestamp: rtcTime,
      farmerId: this.farmer.memberId,
      eventType: badge.type,
      payload: badge.code,
      prevHash: prevHash,
      hash: hash,
      isTampered: false
    };

    this.microSdAuditChain.push(newRecord);
    this.notify({ event: 'scan_success', data: newRecord });
    return { success: true, record: newRecord };
  }

  // Simulate transferring records to Co-op Raspberry Pi 5 Hub
  dockToHub() {
    // Clone records to Pi 5 SQLite hub
    this.hubDatabase = JSON.parse(JSON.stringify(this.microSdAuditChain));
    this.isDocked = true;
    this.generateExportBatch();
    this.notify({ event: 'docked' });
  }

  // Tamper Injection for Hackathon Demonstration
  tamperRecord(recordIndex, fieldToCorrupt, forgedValue) {
    if (recordIndex < 1 || recordIndex > this.hubDatabase.length) return false;
    const rec = this.hubDatabase[recordIndex - 1];

    if (fieldToCorrupt === 'payload') {
      rec.payload = forgedValue || 'ACT:INPUT_PEST|CHEM:BANNED_DDT|PHI_DAYS:0';
    } else if (fieldToCorrupt === 'timestamp') {
      rec.timestamp = forgedValue || '2026-08-01 10:00:00'; // Backdated
    }

    rec.isTampered = true;
    this.notify({ event: 'record_tampered', recordIndex });
    return true;
  }

  // Cryptographic Chain Verification on Raspberry Pi Hub
  async verifyHubChain() {
    if (this.hubDatabase.length === 0) {
      return { valid: true, count: 0 };
    }

    let prevHash = GENESIS_HASH;

    for (let i = 0; i < this.hubDatabase.length; i++) {
      const rec = this.hubDatabase[i];

      // Verify link to previous
      if (rec.prevHash !== prevHash) {
        return {
          valid: false,
          brokenIndex: rec.index,
          reason: `Chain broken at Record #${rec.index}: prevHash mismatch! Stored: ${rec.prevHash.substring(0, 12)}..., expected: ${prevHash.substring(0, 12)}...`
        };
      }

      // Recalculate hash
      const checkData = `${rec.prevHash}|${rec.timestamp}|${rec.farmerId}|${rec.eventType}|${rec.payload}`;
      const recomputedHash = await this.sha256(checkData);

      if (recomputedHash !== rec.hash) {
        return {
          valid: false,
          brokenIndex: rec.index,
          reason: `Cryptographic tamper detected at Record #${rec.index}! Stored hash: ${rec.hash.substring(0, 12)}..., recalculation produced: ${recomputedHash.substring(0, 12)}... Payload or timestamp was forged!`
        };
      }

      prevHash = rec.hash;
    }

    return {
      valid: true,
      count: this.hubDatabase.length,
      lastHash: prevHash
    };
  }

  // Generates aggregated export batch passport
  generateExportBatch() {
    this.currentBatch = {
      batchId: 'BATCH-ZIM-2026-CHIRUNDU-091',
      coopName: 'Chirundu North Horticulture Association',
      targetMarket: 'Lusaka / Chirundu Commercial Regional Trade Corridor',
      crop: 'Fresh Export Chillies & Mixed Vegetables',
      totalFarmersAggregated: 14,
      totalWeightKg: 1250.0,
      globalGapStandard: 'GLOBALG.A.P. Option 2 / Primary Farm Assurance (PFA)',
      pfaComplianceScore: '100% VERIFIED',
      hashRoot: this.hubDatabase.length > 0 ? this.hubDatabase[this.hubDatabase.length - 1].hash : 'GENESIS',
      cloudSyncStatus: 'SYNCED_GOOGLE_SHEETS'
    };
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify(eventDetail = null) {
    for (const cb of this.listeners) cb(this, eventDetail);
  }
}
