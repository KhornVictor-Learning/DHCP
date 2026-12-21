import {
  buildReelSteps,
  VLAN_SCOPES,
  CLI_SINGLE_TEXT,
  CLI_REDUNDANT_TEXT,
  type ReelId,
  type VlanId,
  type RaceMode,
  type StepFrame,
  type FlightLeg,
  type CharPose,
} from '../data/dhcpData';
import { playToonSfx, setSfxEnabled, isSfxEnabled } from './toonAudio';

const SVG_NS = 'http://www.w3.org/2000/svg';

interface AnchorPoint {
  x: number;
  y: number;
}

function getAnchors(reel: ReelId): Record<'client' | 'switch' | 'server1' | 'server2', AnchorPoint> {
  if (reel === 'failover') {
    return {
      client: { x: 230, y: 248 },
      switch: { x: 500, y: 248 },
      server1: { x: 748, y: 148 },
      server2: { x: 748, y: 332 },
    };
  }
  return {
    client: { x: 232, y: 252 },
    switch: { x: 500, y: 252 },
    server1: { x: 758, y: 244 },
    server2: { x: 758, y: 326 },
  };
}

function getCalloutPos(target: StepFrame['calloutTarget'], reel: ReelId): AnchorPoint {
  if (target === 'client') return { x: 172, y: 122 };
  if (target === 'switch') return { x: 500, y: 112 };
  if (target === 'wall') return { x: 340, y: 82 };
  if (target === 'db') return { x: 915, y: 192 };
  if (target === 'server2') return { x: 678, y: 298 };
  return reel === 'failover' ? { x: 682, y: 98 } : { x: 822, y: 102 };
}

function createSvgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) {
    el.setAttribute(key, String(val));
  }
  return el;
}

function setPose(el: HTMLElement | SVGElement | null, pose: CharPose): void {
  if (!el) return;
  el.classList.remove('is-idle', 'is-bounce', 'is-happy', 'is-shake', 'is-stamp', 'is-down');
  // Force reflow so repeating poses (like stamp or happy) replay cleanly
  if (pose === 'happy' || pose === 'shake' || pose === 'stamp') {
    void (el as SVGElement).getBBox?.();
  }
  el.classList.add(`is-${pose}`);
}

export function initDhcpApp(): void {
  let activeReel: ReelId = 'dora';
  let activeVlan: VlanId = 'vlan10';
  let raceMode: RaceMode = 'both';
  let stepIndex = 0;
  let isPlaying = false;
  let playSpeed = 1;
  let playTimer: number | null = null;
  let rafId: number | null = null;
  let leasedHostByVlan: Record<VlanId, number[]> = { vlan10: [], vlan20: [] };
  let nextHostByVlan: Record<VlanId, number> = { vlan10: 105, vlan20: 105 };
  let steps: StepFrame[] = [];

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  // DOM References
  const zoneSmall = document.getElementById('zone-small');
  const zoneHier = document.getElementById('zone-hier');
  const zoneVlanText = document.getElementById('zone-vlan-text');
  const cableDirect = document.getElementById('cable-direct');
  const cableDirectIn = document.getElementById('cable-direct-in');
  const cablesRelay = document.getElementById('cables-relay');
  const cablesFailover = document.getElementById('cables-failover');
  const dbSyncPipe = document.getElementById('db-sync-pipe');
  const posVlanWall = document.getElementById('pos-vlan-wall');
  const vlanWall = document.getElementById('vlan-wall');

  const charClient = document.getElementById('char-client');
  const posSwitch = document.getElementById('pos-switch');
  const charSwitch = document.getElementById('char-switch');
  const posServer1 = document.getElementById('pos-server1');
  const charServer1 = document.getElementById('char-server1');
  const posServer2 = document.getElementById('pos-server2');
  const charServer2 = document.getElementById('char-server2');
  const dotBow = document.getElementById('dot-bow');
  const clientShorts = document.getElementById('client-shorts');
  const clientScreen = document.getElementById('client-screen');
  const clientScreenIp = document.getElementById('client-screen-ip');
  const clientLabelName = document.getElementById('client-label-name');
  const clientLabelStatus = document.getElementById('client-label-status');
  const clientConfetti = document.getElementById('client-confetti');
  const megaphoneWaves = document.getElementById('megaphone-waves');

  const switchRotor = document.getElementById('switch-rotor');
  const switchLabelStatus = document.getElementById('switch-label-status');
  const giaddrBadge = document.getElementById('giaddr-badge');
  const giaddrAnim = document.getElementById('giaddr-anim');
  const giaddrBadgeText = document.getElementById('giaddr-badge-text');

  const s1LabelName = document.getElementById('s1-label-name');
  const s1LabelStatus = document.getElementById('s1-label-status');
  const s1ReelL = document.getElementById('s1-reel-l');
  const s1ReelR = document.getElementById('s1-reel-r');
  const s2LabelStatus = document.getElementById('s2-label-status');

  const calloutLayer = document.getElementById('callout-layer');
  const calloutAnim = document.getElementById('callout-anim');
  const calloutStar = document.getElementById('callout-star');
  const calloutText = document.getElementById('callout-text');
  const packetLayer = document.getElementById('packet-layer');

  const hudDot = document.getElementById('hud-dot');
  const hudDeliveryText = document.getElementById('hud-delivery-text');
  const hudPdfRef = document.getElementById('hud-pdf-ref');

  const btnReset = document.getElementById('btn-reset') as HTMLButtonElement | null;
  const btnPrev = document.getElementById('btn-prev') as HTMLButtonElement | null;
  const btnPlay = document.getElementById('btn-play') as HTMLButtonElement | null;
  const btnNext = document.getElementById('btn-next') as HTMLButtonElement | null;
  const btnSfx = document.getElementById('btn-sfx') as HTMLButtonElement | null;
  const btnGrain = document.getElementById('btn-grain') as HTMLButtonElement | null;
  const speedSelect = document.getElementById('speed-select') as HTMLSelectElement | null;
  const timelineContainer = document.getElementById('frame-timeline');

  const vlanGroup = document.getElementById('vlan-scenario-group');
  const raceGroup = document.getElementById('race-scenario-group');

  const intertitleBadge = document.getElementById('intertitle-badge');
  const intertitleTitle = document.getElementById('intertitle-title');
  const intertitleBody = document.getElementById('intertitle-body');
  const intertitleChip = document.getElementById('intertitle-chip');
  const intertitleRef = document.getElementById('intertitle-ref');

  const pktType = document.getElementById('pkt-type');
  const pktMode = document.getElementById('pkt-mode');
  const pktIps = document.getElementById('pkt-ips');
  const pktPorts = document.getElementById('pkt-ports');
  const pktGiaddr = document.getElementById('pkt-giaddr');
  const pktYiaddr = document.getElementById('pkt-yiaddr');
  const pktOptions = document.getElementById('pkt-options');

  const scopeHeading = document.getElementById('scope-heading');
  const scopeSubnet = document.getElementById('scope-subnet');
  const scopeRange = document.getElementById('scope-range');
  const scopeExcl = document.getElementById('scope-excl');
  const scopeLease = document.getElementById('scope-lease');
  const scopeGw = document.getElementById('scope-gw');
  const scopeDns = document.getElementById('scope-dns');
  const scopeSourceNote = document.getElementById('scope-source-note');
  const poolGrid = document.getElementById('pool-grid');
  const btnNextLease = document.getElementById('btn-next-lease');
  const btnResetPool = document.getElementById('btn-reset-pool');

  function getOfferedIp(): string {
    const scope = VLAN_SCOPES[activeVlan];
    return `${scope.prefix}.${nextHostByVlan[activeVlan]}`;
  }

  function rebuildSteps(): void {
    steps = buildReelSteps(activeReel, {
      vlan: VLAN_SCOPES[activeVlan],
      offeredIp: getOfferedIp(),
      raceMode,
    });
    if (stepIndex >= steps.length) {
      stepIndex = 0;
    }
    renderTimeline();
  }

  function cancelFlights(): void {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (packetLayer) {
      packetLayer.innerHTML = '';
    }
  }

  const PLAY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6,4 20,12 6,20"/></svg><span>Play</span>';
  const PAUSE_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1"/><rect x="13.5" y="4" width="4.5" height="16" rx="1"/></svg><span>Pause</span>';
  const SFX_ON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg><span>SFX On</span>';
  const SFX_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg><span>SFX Off</span>';
  const GRAIN_ON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor"/></svg><span>Film Grain</span>';
  const GRAIN_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="9"/></svg><span>Grain Off</span>';

  function stopAutoPlay(): void {
    isPlaying = false;
    if (playTimer !== null) {
      window.clearTimeout(playTimer);
      playTimer = null;
    }
    if (btnPlay) {
      btnPlay.classList.remove('is-playing');
      btnPlay.innerHTML = PLAY_SVG;
      btnPlay.setAttribute('aria-pressed', 'false');
    }
  }

  function scheduleNextTick(): void {
    if (!isPlaying) return;
    const step = steps[stepIndex];
    const hasLongFlight = step.flights.length > 1;
    const baseMs = stepIndex === 0 ? 2200 : hasLongFlight ? 3300 : 2800;
    const delay = Math.round(baseMs / playSpeed);
    playTimer = window.setTimeout(() => {
      if (!isPlaying) return;
      if (stepIndex < steps.length - 1) {
        stepIndex += 1;
        renderStep(true);
        scheduleNextTick();
      } else {
        stopAutoPlay();
      }
    }, delay);
  }

  function startAutoPlay(): void {
    if (stepIndex >= steps.length - 1) {
      stepIndex = 0;
      renderStep(true);
    }
    isPlaying = true;
    if (btnPlay) {
      btnPlay.classList.add('is-playing');
      btnPlay.innerHTML = PAUSE_SVG;
      btnPlay.setAttribute('aria-pressed', 'true');
    }
    scheduleNextTick();
  }

  function applyStageLayout(): void {
    const scope = VLAN_SCOPES[activeVlan];
    const isSmall = activeReel === 'dora';
    const isRelay = activeReel === 'relay';
    const isFailover = activeReel === 'failover';

    if (zoneSmall) zoneSmall.style.display = isSmall ? '' : 'none';
    if (zoneHier) zoneHier.style.display = isSmall ? 'none' : '';
    if (zoneVlanText) {
      zoneVlanText.textContent = `VLAN ${scope.vlanNumber} • ${scope.subnet}`;
      zoneVlanText.setAttribute('fill', activeVlan === 'vlan20' ? '#286e8c' : '#d93829');
    }

    if (cableDirect) cableDirect.style.display = isSmall ? '' : 'none';
    if (cableDirectIn) cableDirectIn.style.display = isSmall ? '' : 'none';
    if (cablesRelay) cablesRelay.style.display = isRelay ? '' : 'none';
    if (cablesFailover) cablesFailover.style.display = isFailover ? '' : 'none';
    if (dbSyncPipe) dbSyncPipe.style.display = isFailover ? '' : 'none';
    if (posVlanWall) posVlanWall.style.display = isSmall ? 'none' : '';
    if (posSwitch) posSwitch.style.display = isSmall ? 'none' : '';
    if (posServer2) posServer2.style.display = isFailover ? '' : 'none';

    if (posServer1) {
      posServer1.setAttribute(
        'transform',
        isFailover ? 'translate(804, 138) scale(0.68)' : 'translate(822, 248)'
      );
    }
    if (s1LabelName) {
      s1LabelName.textContent = isFailover ? 'BARON PRIMARY' : 'BARON SERVER';
    }

    // Client Pip vs Dot styling
    if (dotBow) dotBow.style.display = !isSmall && activeVlan === 'vlan20' ? '' : 'none';
    if (clientShorts) clientShorts.setAttribute('fill', !isSmall && activeVlan === 'vlan20' ? '#286e8c' : '#d93829');
    if (clientLabelName) {
      clientLabelName.textContent = !isSmall && activeVlan === 'vlan20' ? 'DOT (VLAN 20)' : isRelay || isFailover ? 'PIP (VLAN 10)' : 'PIP THE CLIENT';
    }

    // Show scenario pills contextually
    vlanGroup?.classList.toggle('is-visible', !isSmall);
    raceGroup?.classList.toggle('is-visible', isFailover);
  }

  function buildPacketNode(leg: FlightLeg): SVGGElement {
    const g = createSvgEl('g', { class: 'packet-runner' });
    const w = Math.max(
      112,
      Math.ceil(leg.label.length * 8.6 + 26),
      leg.sublabel ? Math.ceil(leg.sublabel.length * 6.4 + 26) : 0
    );
    const h = leg.sublabel ? 44 : 32;
    const hw = w / 2;
    const hh = h / 2;

    // Tiny vintage angel wings for extra cartoon charm
    g.appendChild(
      createSvgEl('path', {
        d: `M ${-hw + 2} -4 Q ${-hw - 18} -20 ${-hw - 12} -2 Q ${-hw - 20} 8 ${-hw + 2} 6 Z`,
        fill: '#fbf4e2',
        stroke: '#1a1612',
        'stroke-width': 2.2,
      })
    );
    g.appendChild(
      createSvgEl('path', {
        d: `M ${hw - 2} -4 Q ${hw + 18} -20 ${hw + 12} -2 Q ${hw + 20} 8 ${hw - 2} 6 Z`,
        fill: '#fbf4e2',
        stroke: '#1a1612',
        'stroke-width': 2.2,
      })
    );

    // Inked shadow envelope body
    g.appendChild(
      createSvgEl('rect', {
        x: -hw + 3,
        y: -hh + 3,
        width: w,
        height: h,
        rx: 9,
        fill: '#1a1612',
      })
    );
    g.appendChild(
      createSvgEl('rect', {
        x: -hw,
        y: -hh,
        width: w,
        height: h,
        rx: 9,
        fill: leg.color,
        stroke: '#1a1612',
        'stroke-width': 2.8,
      })
    );

    // Envelope flap crease
    g.appendChild(
      createSvgEl('path', {
        d: `M ${-hw + 4} ${-hh + 3} L 0 ${-hh + 11} L ${hw - 4} ${-hh + 3}`,
        fill: 'none',
        stroke: '#1a1612',
        'stroke-width': 1.8,
        'stroke-opacity': 0.5,
      })
    );

    const textColor = leg.color === '#f2b929' ? '#1a1612' : '#fbf4e2';
    const label = createSvgEl('text', {
      x: 0,
      y: leg.sublabel ? -2 : 5,
      'font-family': "'Luckiest Guy', sans-serif",
      'font-size': 12.5,
      'text-anchor': 'middle',
      fill: textColor,
      'letter-spacing': 0.4,
    });
    label.textContent = leg.label;
    g.appendChild(label);

    if (leg.sublabel) {
      const sub = createSvgEl('text', {
        x: 0,
        y: 13,
        'font-family': "'Space Mono', monospace",
        'font-size': 9.2,
        'font-weight': 700,
        'text-anchor': 'middle',
        fill: textColor,
      });
      sub.textContent = leg.sublabel;
      g.appendChild(sub);
    }

    return g;
  }

  function animateFlights(flights: FlightLeg[]): void {
    cancelFlights();
    if (!packetLayer || flights.length === 0) return;

    const anchors = getAnchors(activeReel);

    const active = flights.map((leg) => {
      const p0 = anchors[leg.from];
      const p2 = anchors[leg.to];
      const arc = leg.arcHeight ?? -48;
      const p1 = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 + arc };

      // Draw faint dotted motion trail
      const trail = createSvgEl('path', {
        d: `M ${p0.x} ${p0.y} Q ${p1.x} ${p1.y} ${p2.x} ${p2.y}`,
        fill: 'none',
        stroke: leg.color,
        'stroke-width': 3.2,
        'stroke-dasharray': leg.dashed ? '6 6' : '10 5',
        'stroke-linecap': 'round',
        opacity: 0.48,
      });
      packetLayer.appendChild(trail);

      const node = buildPacketNode(leg);
      packetLayer.appendChild(node);

      const delay = (leg.delayMs ?? 0) / playSpeed;
      const duration = (leg.durationMs ?? 920) / playSpeed;

      return { leg, p0, p1, p2, node, delay, duration };
    });

    const evalQuad = (p0: AnchorPoint, p1: AnchorPoint, p2: AnchorPoint, t: number): AnchorPoint => {
      const u = 1 - t;
      return {
        x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
        y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
      };
    };

    if (reducedMotion) {
      active.forEach(({ p0, p1, p2, node }, i) => {
        const pt = evalQuad(p0, p1, p2, active.length > 1 ? 0.35 + i * 0.15 : 0.5);
        node.setAttribute('transform', `translate(${pt.x}, ${pt.y})`);
      });
      return;
    }

    const startTime = performance.now();

    const frame = (now: number) => {
      const elapsed = now - startTime;
      let anyRunning = false;

      for (const item of active) {
        const local = elapsed - item.delay;
        if (local < 0) {
          item.node.setAttribute('opacity', '0');
          anyRunning = true;
          continue;
        }
        const rawT = Math.min(1, local / item.duration);
        // Smooth ease-out-back feel
        const t = 1 - Math.pow(1 - rawT, 2.4);
        const pt = evalQuad(item.p0, item.p1, item.p2, t);
        const wobble = rawT < 1 ? Math.sin(rawT * Math.PI * 3) * 5 : 0;
        const scale = rawT < 0.12 ? 0.65 + (rawT / 0.12) * 0.42 : rawT > 0.88 ? 1.07 - ((rawT - 0.88) / 0.12) * 0.07 : 1;

        item.node.setAttribute('opacity', '1');
        item.node.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) rotate(${wobble.toFixed(1)}) scale(${scale.toFixed(2)})`);
        if (rawT < 1) anyRunning = true;
      }

      if (anyRunning) {
        rafId = requestAnimationFrame(frame);
      } else {
        // Leave packets resting cleanly at midpoint / destination with slight stagger?
        // Actually resting at 0.5 makes static screenshot & inspection super clear!
        active.forEach(({ p0, p1, p2, node }, idx) => {
          const restT = active.length > 1 ? (idx === 0 ? 0.46 : 0.68) : 0.5;
          const pt = evalQuad(p0, p1, p2, restT);
          node.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
        });
        rafId = null;
      }
    };

    rafId = requestAnimationFrame(frame);
  }

  function renderTimeline(): void {
    if (!timelineContainer) return;
    timelineContainer.innerHTML = '';
    steps.forEach((s, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'frame-dot';
      if (idx < stepIndex) btn.classList.add('is-past');
      if (idx === stepIndex) btn.classList.add('is-active');
      btn.textContent = s.shortLabel;
      btn.title = s.title;
      btn.setAttribute('aria-current', idx === stepIndex ? 'step' : 'false');
      btn.addEventListener('click', () => {
        stopAutoPlay();
        stepIndex = idx;
        renderStep(true);
      });
      timelineContainer.appendChild(btn);
    });
  }

  function renderPool(poolState: StepFrame['poolState']): void {
    const scope = VLAN_SCOPES[activeVlan];
    const currentHost = nextHostByVlan[activeVlan];
    const leased = leasedHostByVlan[activeVlan];

    if (scopeHeading) {
      scopeHeading.textContent = `VLAN ${scope.vlanNumber} — ${scope.name}`;
    }
    if (scopeSubnet) scopeSubnet.textContent = scope.subnet;
    if (scopeRange) scopeRange.textContent = `.${scope.poolStart} – .${scope.poolEnd} (101 IPs)`;
    if (scopeExcl) scopeExcl.textContent = scope.isFromPdf ? '.1 (GW), .2–.10 (Static)' : '.1 (GW), .2–.10 (Excl.)';
    if (scopeLease) scopeLease.textContent = scope.leaseTime;
    if (scopeGw) scopeGw.textContent = scope.gateway;
    if (scopeDns) scopeDns.textContent = scope.dns;
    if (scopeSourceNote) {
      scopeSourceNote.innerHTML = scope.isFromPdf
        ? `Values directly from <strong>PDF p. 12</strong>. Current target IP: <code>${scope.prefix}.${currentHost}</code>.`
        : `Illustrative scope mirroring <strong>VLAN 20 (PDF pp. 9 &amp; 11)</strong>. Target IP: <code>${scope.prefix}.${currentHost}</code>.`;
    }

    if (!poolGrid) return;
    poolGrid.innerHTML = '';

    const addSlot = (label: string, sub: string, cls: string) => {
      const div = document.createElement('div');
      div.className = `ip-slot ${cls}`;
      div.innerHTML = `${label}<small>${sub}</small>`;
      poolGrid.appendChild(div);
    };

    // Exclusions
    addSlot('.1', 'Gateway', 'ip-slot--excluded');
    addSlot('.2–.10', 'Reserved', 'ip-slot--excluded');

    // Window around 100–111 (or shift if user allocated further)
    const winStart = Math.max(scope.poolStart, Math.min(currentHost - 4, scope.poolEnd - 11));
    if (winStart > scope.poolStart) {
      addSlot(`.${scope.poolStart}–${winStart - 1}`, 'Free', 'ip-slot--available');
    }

    for (let h = winStart; h <= Math.min(scope.poolEnd, winStart + 11); h++) {
      let cls = 'ip-slot--available';
      let sub = 'Free';
      if (leased.includes(h)) {
        cls = 'ip-slot--leased';
        sub = 'Leased';
      } else if (h === currentHost && poolState === 'leased') {
        cls = 'ip-slot--leased';
        sub = 'Leased ✓';
      } else if (h === currentHost && poolState === 'offered') {
        cls = 'ip-slot--offered';
        sub = 'Offered';
      }
      addSlot(`.${h}`, sub, cls);
    }

    const lastShown = Math.min(scope.poolEnd, winStart + 11);
    if (lastShown < scope.poolEnd) {
      addSlot(`.${lastShown + 1}–${scope.poolEnd}`, 'Pool Free', 'ip-slot--available');
    }
  }

  function renderStep(withSfx: boolean): void {
    applyStageLayout();
    const step = steps[stepIndex];
    const scope = VLAN_SCOPES[activeVlan];
    const offeredIp = getOfferedIp();

    // HUD Badges
    if (hudDeliveryText) hudDeliveryText.textContent = step.deliveryLabel;
    if (hudPdfRef) hudPdfRef.textContent = step.pdfRef;
    if (hudDot) {
      hudDot.className = 'hud-dot';
      if (step.deliveryKind === 'broadcast') hudDot.classList.add('hud-dot--broadcast');
      else if (step.deliveryKind === 'unicast' || step.deliveryKind === 'dual') hudDot.classList.add('hud-dot--unicast');
      else if (step.deliveryKind === 'ack') hudDot.classList.add('hud-dot--ack');
      else hudDot.classList.add('hud-dot--offer');
    }

    // Character poses & states
    setPose(charClient, step.clientPose);
    setPose(charSwitch, step.switchPose);
    setPose(charServer1, step.server1Pose);
    setPose(charServer2, step.server2Pose);

    megaphoneWaves?.classList.toggle('is-broadcasting', Boolean(step.broadcasting));
    clientConfetti?.classList.toggle('is-on', Boolean(step.showConfetti));

    if (vlanWall) {
      vlanWall.classList.remove('is-bonk');
      if (step.wallBonk) {
        void vlanWall.getBoundingClientRect();
        vlanWall.classList.add('is-bonk');
      }
    }

    switchRotor?.classList.toggle('is-spinning', step.switchPose === 'stamp' || step.switchPose === 'bounce');
    s1ReelL?.classList.toggle('reel-spin--fast', step.server1Pose === 'bounce' || step.server1Pose === 'stamp');
    s1ReelR?.classList.toggle('reel-spin--fast', step.server1Pose === 'bounce' || step.server1Pose === 'stamp');

    // Client chest screen
    if (clientScreen && clientScreenIp) {
      if (step.clientGotIp) {
        clientScreen.setAttribute('fill', '#2f8255');
        clientScreenIp.textContent = offeredIp;
      } else if (step.poolState === 'offered') {
        clientScreen.setAttribute('fill', '#c98f0e');
        clientScreenIp.textContent = 'OFFERED!';
      } else {
        clientScreen.setAttribute('fill', '#465955');
        clientScreenIp.textContent = 'NO IP YET';
      }
    }

    if (clientLabelStatus) {
      clientLabelStatus.textContent = step.clientStatus;
      clientLabelStatus.setAttribute('fill', step.clientGotIp ? '#2f8255' : '#d93829');
    }
    if (switchLabelStatus) switchLabelStatus.textContent = step.switchStatus || `SVI: ${scope.gateway}`;
    if (s1LabelStatus) s1LabelStatus.textContent = step.server1Status;
    if (s2LabelStatus) s2LabelStatus.textContent = step.server2Status;

    // GIADDR Rubber Stamp on Switchy
    if (giaddrBadge && giaddrAnim && giaddrBadgeText) {
      const showStamp = Boolean(step.stampedGiaddr) && activeReel !== 'dora';
      giaddrBadge.style.display = showStamp ? '' : 'none';
      giaddrBadgeText.textContent = `giaddr=${scope.gateway}`;
      if (showStamp) {
        giaddrAnim.classList.remove('is-stamped');
        void giaddrAnim.getBoundingClientRect();
        giaddrAnim.classList.add('is-stamped');
      }
    }

    // DB Sync pipe glow
    const dbLine = document.getElementById('db-link-line');
    if (dbLine) {
      dbLine.setAttribute('stroke', step.showDbSync ? '#2f8255' : '#9e9182');
    }

    // Comic Starburst Callout
    if (calloutLayer && calloutAnim && calloutStar && calloutText) {
      const pos = getCalloutPos(step.calloutTarget, activeReel);
      calloutLayer.setAttribute('transform', `translate(${pos.x}, ${pos.y})`);
      calloutStar.setAttribute('fill', step.calloutColor);
      calloutText.textContent = step.calloutText;
      calloutText.setAttribute('fill', step.calloutColor === '#f2b929' ? '#1a1612' : '#fbf4e2');
      calloutAnim.classList.remove('is-pop');
      void calloutAnim.getBoundingClientRect();
      calloutAnim.classList.add('is-pop');
    }

    // Intertitle Card
    if (intertitleBadge) {
      intertitleBadge.innerHTML = `<span>${step.badgeTop}</span>${step.badgeText}`;
    }
    if (intertitleTitle) intertitleTitle.textContent = step.title;
    if (intertitleBody) intertitleBody.innerHTML = step.narration;
    if (intertitleRef) intertitleRef.textContent = step.pdfRef;
    if (intertitleChip) {
      intertitleChip.textContent = step.deliveryLabel;
      intertitleChip.className = 'meta-chip';
      if (step.deliveryKind === 'broadcast') intertitleChip.classList.add('meta-chip--broadcast');
      else if (step.deliveryKind === 'unicast' || step.deliveryKind === 'dual') intertitleChip.classList.add('meta-chip--unicast');
      else if (step.deliveryKind === 'ack') intertitleChip.classList.add('meta-chip--ack');
      else if (step.deliveryKind === 'offer') intertitleChip.classList.add('meta-chip--offer');
    }

    // Packet X-Ray Tab
    if (pktType) pktType.textContent = step.packet.messageType;
    if (pktMode) pktMode.textContent = step.packet.mode;
    if (pktIps) pktIps.textContent = `${step.packet.srcIp} → ${step.packet.dstIp}`;
    if (pktPorts) pktPorts.textContent = step.packet.udpPorts;
    if (pktGiaddr) pktGiaddr.textContent = step.packet.giaddr;
    if (pktYiaddr) pktYiaddr.textContent = step.packet.yiaddr;
    if (pktOptions) {
      pktOptions.innerHTML = '<span class="options-label">DHCP Options:</span>';
      step.packet.options.forEach((opt) => {
        const chip = document.createElement('span');
        chip.className = 'option-chip';
        chip.textContent = opt;
        pktOptions.appendChild(chip);
      });
    }

    // Buttons state
    if (btnPrev) btnPrev.disabled = stepIndex === 0;
    if (btnNext) btnNext.disabled = stepIndex >= steps.length - 1;

    renderTimeline();
    renderPool(step.poolState);
    animateFlights(step.flights);

    if (withSfx) {
      playToonSfx(step.sfx);
    }
  }

  function switchReel(reel: ReelId): void {
    stopAutoPlay();
    activeReel = reel;
    stepIndex = 0;
    document.querySelectorAll<HTMLButtonElement>('[data-reel]').forEach((b) => {
      const match = b.dataset.reel === reel;
      b.classList.toggle('is-active', match);
      b.setAttribute('aria-pressed', String(match));
    });
    rebuildSteps();
    renderStep(true);
  }

  // Event Listeners — Reel Tabs
  document.querySelectorAll<HTMLButtonElement>('[data-reel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const reel = btn.dataset.reel as ReelId | undefined;
      if (reel) switchReel(reel);
    });
  });

  // Event Listeners — VLAN Toggle
  document.querySelectorAll<HTMLButtonElement>('[data-vlan]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const vlan = btn.dataset.vlan as VlanId | undefined;
      if (!vlan) return;
      stopAutoPlay();
      activeVlan = vlan;
      document.querySelectorAll<HTMLButtonElement>('[data-vlan]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.vlan === vlan);
      });
      rebuildSteps();
      renderStep(true);
    });
  });

  // Event Listeners — Failover Race Toggle
  document.querySelectorAll<HTMLButtonElement>('[data-race]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.race as RaceMode | undefined;
      if (!mode) return;
      stopAutoPlay();
      raceMode = mode;
      document.querySelectorAll<HTMLButtonElement>('[data-race]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.race === mode);
      });
      rebuildSteps();
      renderStep(true);
    });
  });

  // Transport Buttons
  btnReset?.addEventListener('click', () => {
    stopAutoPlay();
    stepIndex = 0;
    renderStep(true);
  });

  btnPrev?.addEventListener('click', () => {
    stopAutoPlay();
    if (stepIndex > 0) {
      stepIndex -= 1;
      renderStep(true);
    }
  });

  btnNext?.addEventListener('click', () => {
    stopAutoPlay();
    if (stepIndex < steps.length - 1) {
      stepIndex += 1;
      renderStep(true);
    }
  });

  btnPlay?.addEventListener('click', () => {
    if (isPlaying) stopAutoPlay();
    else startAutoPlay();
  });

  speedSelect?.addEventListener('change', () => {
    playSpeed = Number(speedSelect.value) || 1;
  });

  btnSfx?.addEventListener('click', () => {
    const next = !isSfxEnabled();
    setSfxEnabled(next);
    btnSfx.classList.toggle('is-on', next);
    btnSfx.innerHTML = next ? SFX_ON_SVG : SFX_OFF_SVG;
    btnSfx.setAttribute('aria-pressed', String(next));
    if (next) playToonSfx('offer');
  });

  btnGrain?.addEventListener('click', () => {
    const off = document.body.classList.toggle('grain-off');
    btnGrain.classList.toggle('is-on', !off);
    btnGrain.innerHTML = off ? GRAIN_OFF_SVG : GRAIN_ON_SVG;
    btnGrain.setAttribute('aria-pressed', String(!off));
  });

  // Inspector Tabs
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((t) => {
        const active = t.dataset.tab === target;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll<HTMLElement>('.deck-panel').forEach((p) => {
        p.classList.toggle('is-active', p.id === `panel-${target}`);
      });
    });
  });

  // Interactive Scope Pool Buttons
  btnNextLease?.addEventListener('click', () => {
    const scope = VLAN_SCOPES[activeVlan];
    const current = nextHostByVlan[activeVlan];
    if (!leasedHostByVlan[activeVlan].includes(current)) {
      leasedHostByVlan[activeVlan].push(current);
    }
    nextHostByVlan[activeVlan] = current < scope.poolEnd ? current + 1 : scope.poolStart;
    rebuildSteps();
    renderStep(true);
  });

  btnResetPool?.addEventListener('click', () => {
    leasedHostByVlan = { vlan10: [], vlan20: [] };
    nextHostByVlan = { vlan10: 105, vlan20: 105 };
    rebuildSteps();
    renderStep(true);
  });

  // CLI Copy Buttons
  document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const kind = btn.dataset.copy;
      const text = kind === 'redundant' ? CLI_REDUNDANT_TEXT : CLI_SINGLE_TEXT;
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = 'Copied!';
        window.setTimeout(() => {
          btn.textContent = orig;
        }, 1200);
      } catch {
        btn.textContent = 'Select text';
      }
    });
  });

  // Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (isPlaying) stopAutoPlay();
      else startAutoPlay();
    } else if (e.key === 'ArrowRight') {
      stopAutoPlay();
      if (stepIndex < steps.length - 1) {
        stepIndex += 1;
        renderStep(true);
      }
    } else if (e.key === 'ArrowLeft') {
      stopAutoPlay();
      if (stepIndex > 0) {
        stepIndex -= 1;
        renderStep(true);
      }
    } else if (e.key === 'r' || e.key === 'R') {
      stopAutoPlay();
      stepIndex = 0;
      renderStep(true);
    } else if (e.key === '1') {
      switchReel('dora');
    } else if (e.key === '2') {
      switchReel('relay');
    } else if (e.key === '3') {
      switchReel('failover');
    }
  });

  // Initial render
  rebuildSteps();
  renderStep(false);
}
