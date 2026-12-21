// Data model grounded directly in "Course-Network I- Network Services.pdf" (pp. 4–12, 20–21)

export type ReelId = 'dora' | 'relay' | 'failover';
export type VlanId = 'vlan10' | 'vlan20';
export type RaceMode = 'both' | 'primary-down' | 'secondary-wins';
export type DeliveryKind = 'broadcast' | 'unicast' | 'offer' | 'ack' | 'idle' | 'dual';
export type SfxKind = 'discover' | 'offer' | 'request' | 'ack' | 'stamp' | 'dual' | 'pop';
export type CharPose = 'idle' | 'bounce' | 'happy' | 'shake' | 'stamp' | 'down';

export interface VlanScope {
  id: VlanId;
  vlanNumber: number;
  name: string;
  clientName: string;
  subnet: string;
  mask: string;
  poolStart: number;
  poolEnd: number;
  gateway: string;
  dns: string;
  leaseTime: string;
  prefix: string;
  isFromPdf: boolean;
  exclusionsNote: string;
}

export const VLAN_SCOPES: Record<VlanId, VlanScope> = {
  vlan10: {
    id: 'vlan10',
    vlanNumber: 10,
    name: 'Staff Network',
    clientName: 'Pip (VLAN 10)',
    subnet: '192.168.10.0/24',
    mask: '255.255.255.0',
    poolStart: 100,
    poolEnd: 200,
    gateway: '192.168.10.1',
    dns: '192.168.50.12',
    leaseTime: '8 hours',
    prefix: '192.168.10',
    isFromPdf: true,
    exclusionsNote: '.1 (Gateway), .2–.10 (Reserved static devices)',
  },
  vlan20: {
    id: 'vlan20',
    vlanNumber: 20,
    name: 'Guest / Second VLAN',
    clientName: 'Dot (VLAN 20)',
    subnet: '192.168.20.0/24',
    mask: '255.255.255.0',
    poolStart: 100,
    poolEnd: 200,
    gateway: '192.168.20.1',
    dns: '192.168.50.12',
    leaseTime: '8 hours',
    prefix: '192.168.20',
    isFromPdf: false,
    exclusionsNote: '.1 (Gateway), .2–.10 (Illustrative scope matching VLAN 20 on PDF p. 9 & 11)',
  },
};

export interface PacketSpec {
  messageType: string;
  mode: string;
  srcIp: string;
  dstIp: string;
  udpPorts: string;
  giaddr: string;
  yiaddr: string;
  options: string[];
}

export interface FlightLeg {
  from: 'client' | 'switch' | 'server1' | 'server2';
  to: 'client' | 'switch' | 'server1' | 'server2';
  label: string;
  sublabel?: string;
  color: string;
  dashed?: boolean;
  delayMs?: number;
  durationMs?: number;
  arcHeight?: number;
}

export interface StepFrame {
  id: string;
  shortLabel: string;
  badgeTop: string;
  badgeText: string;
  title: string;
  narration: string;
  deliveryKind: DeliveryKind;
  deliveryLabel: string;
  pdfRef: string;
  sfx: SfxKind;
  calloutText: string;
  calloutTarget: 'client' | 'switch' | 'server1' | 'server2' | 'wall' | 'db';
  calloutColor: string;
  clientPose: CharPose;
  switchPose: CharPose;
  server1Pose: CharPose;
  server2Pose: CharPose;
  broadcasting?: boolean;
  wallBonk?: boolean;
  stampedGiaddr?: boolean;
  clientGotIp?: boolean;
  showConfetti?: boolean;
  showDbSync?: boolean;
  poolState: 'none' | 'offered' | 'leased';
  clientStatus: string;
  switchStatus: string;
  server1Status: string;
  server2Status: string;
  flights: FlightLeg[];
  packet: PacketSpec;
}

export interface BuildStepsOptions {
  vlan: VlanScope;
  offeredIp: string;
  raceMode: RaceMode;
}

export function buildReelSteps(reel: ReelId, opts: BuildStepsOptions): StepFrame[] {
  const { vlan, offeredIp, raceMode } = opts;
  const serverPrimary = '192.168.50.10';
  const serverSecondary = '192.168.50.11';

  if (reel === 'dora') {
    return [
      {
        id: 'dora-0',
        shortLabel: 'START',
        badgeTop: 'INTRO',
        badgeText: '0',
        title: 'Fresh Outta the Box — No IP Yet!',
        narration:
          '<strong>Pip the Client</strong> just plugged into a small single-subnet network. With no IP address, Pip can’t chat on the network yet — so it’s time for the classic four-step cartoon dance: <strong>DORA!</strong>',
        deliveryKind: 'idle',
        deliveryLabel: 'Ready to Roll',
        pdfRef: 'PDF pp. 5–7',
        sfx: 'pop',
        calloutText: 'WHO AM I?',
        calloutTarget: 'client',
        calloutColor: '#f2b929',
        clientPose: 'shake',
        switchPose: 'idle',
        server1Pose: 'idle',
        server2Pose: 'idle',
        poolState: 'none',
        clientStatus: 'IP: 0.0.0.0 (None)',
        switchStatus: '',
        server1Status: `Pool: .${vlan.poolStart}–.${vlan.poolEnd}`,
        server2Status: '',
        flights: [],
        packet: {
          messageType: '— Waiting to Start —',
          mode: 'No packet sent yet',
          srcIp: '0.0.0.0',
          dstIp: '—',
          udpPorts: 'UDP 68 → 67',
          giaddr: '0.0.0.0 (Direct)',
          yiaddr: '0.0.0.0',
          options: ['Client needs IP', 'Subnet Mask', 'Default Gateway', 'DNS Server'],
        },
      },
      {
        id: 'dora-1',
        shortLabel: 'D',
        badgeTop: 'STEP',
        badgeText: 'D',
        title: '1. Discover — “Yoo-Hoo! Any DHCP Server?”',
        narration:
          'Pip grabs a brass megaphone and <strong>broadcasts</strong> a <strong>DHCP Discover</strong> message across the local network (<code>0.0.0.0 → 255.255.255.255</code>) to find any DHCP server listening.',
        deliveryKind: 'broadcast',
        deliveryLabel: 'Broadcast',
        pdfRef: 'PDF p. 7',
        sfx: 'discover',
        calloutText: 'DISCOVER!',
        calloutTarget: 'client',
        calloutColor: '#d93829',
        clientPose: 'bounce',
        switchPose: 'idle',
        server1Pose: 'idle',
        server2Pose: 'idle',
        broadcasting: true,
        poolState: 'none',
        clientStatus: 'Shouting Broadcast...',
        switchStatus: '',
        server1Status: 'Listening UDP 67',
        server2Status: '',
        flights: [
          {
            from: 'client',
            to: 'server1',
            label: 'DISCOVER',
            sublabel: '255.255.255.255',
            color: '#d93829',
            dashed: true,
            arcHeight: -55,
          },
        ],
        packet: {
          messageType: 'DHCPDISCOVER',
          mode: 'Broadcast (Local Subnet)',
          srcIp: '0.0.0.0',
          dstIp: '255.255.255.255',
          udpPorts: 'Client 68 → Server 67',
          giaddr: '0.0.0.0 (No Relay)',
          yiaddr: '0.0.0.0',
          options: ['Option 53: Discover', 'Option 55: Req Mask, GW, DNS'],
        },
      },
      {
        id: 'dora-2',
        shortLabel: 'O',
        badgeTop: 'STEP',
        badgeText: 'O',
        title: `2. Offer — “How About ${offeredIp}?”`,
        narration:
          `<strong>Baron Server</strong> peeks inside its Scope filing cabinet, skips excluded addresses (<code>.1</code> and <code>.2–.10</code>), reserves <strong>${offeredIp}</strong>, and sends back a golden <strong>DHCP Offer</strong> telegram!`,
        deliveryKind: 'offer',
        deliveryLabel: 'Server Offer',
        pdfRef: 'PDF p. 7 & 12',
        sfx: 'offer',
        calloutText: `TRY ${offeredIp}!`,
        calloutTarget: 'server1',
        calloutColor: '#f2b929',
        clientPose: 'idle',
        switchPose: 'idle',
        server1Pose: 'bounce',
        server2Pose: 'idle',
        poolState: 'offered',
        clientStatus: 'Catching Offer!',
        switchStatus: '',
        server1Status: `Offering ${offeredIp}`,
        server2Status: '',
        flights: [
          {
            from: 'server1',
            to: 'client',
            label: 'OFFER',
            sublabel: offeredIp,
            color: '#f2b929',
            arcHeight: -55,
          },
        ],
        packet: {
          messageType: 'DHCPOFFER',
          mode: 'Server → Client (Offer)',
          srcIp: serverPrimary,
          dstIp: '255.255.255.255 / Client',
          udpPorts: 'Server 67 → Client 68',
          giaddr: '0.0.0.0 (No Relay)',
          yiaddr: offeredIp,
          options: [
            `Mask: ${vlan.mask}`,
            `GW: ${vlan.gateway}`,
            `DNS: ${vlan.dns}`,
            `Lease: ${vlan.leaseTime}`,
          ],
        },
      },
      {
        id: 'dora-3',
        shortLabel: 'R',
        badgeTop: 'STEP',
        badgeText: 'R',
        title: `3. Request — “Swell! I’ll Take ${offeredIp}!”`,
        narration:
          `Pip cheerfully broadcasts a <strong>DHCP Request</strong> accepting <strong>${offeredIp}</strong>. Broadcasting it lets the chosen server know — and politely tells any other DHCP servers to put their offers back in the drawer!`,
        deliveryKind: 'unicast',
        deliveryLabel: 'Broadcast Request',
        pdfRef: 'PDF p. 7',
        sfx: 'request',
        calloutText: 'YES PLEASE!',
        calloutTarget: 'client',
        calloutColor: '#286e8c',
        clientPose: 'bounce',
        switchPose: 'idle',
        server1Pose: 'idle',
        server2Pose: 'idle',
        broadcasting: true,
        poolState: 'offered',
        clientStatus: `Requesting ${offeredIp}`,
        switchStatus: '',
        server1Status: 'Checking Request',
        server2Status: '',
        flights: [
          {
            from: 'client',
            to: 'server1',
            label: 'REQUEST',
            sublabel: `Option 50: ${offeredIp}`,
            color: '#286e8c',
            dashed: true,
            arcHeight: -55,
          },
        ],
        packet: {
          messageType: 'DHCPREQUEST',
          mode: 'Broadcast (Accepts Chosen Offer)',
          srcIp: '0.0.0.0',
          dstIp: '255.255.255.255',
          udpPorts: 'Client 68 → Server 67',
          giaddr: '0.0.0.0 (No Relay)',
          yiaddr: '0.0.0.0',
          options: [`Option 50: Requested IP ${offeredIp}`, `Option 54: Server ID ${serverPrimary}`],
        },
      },
      {
        id: 'dora-4',
        shortLabel: 'A',
        badgeTop: 'STEP',
        badgeText: 'A',
        title: '4. Acknowledge — Stamped, Sealed & Leased!',
        narration:
          `<strong>THUNK!</strong> Baron Server slams the green <strong>DHCP ACK</strong> rubber stamp and writes <strong>${offeredIp}</strong> in the lease book for <strong>${vlan.leaseTime}</strong>. Pip now has an IP, Subnet Mask, Gateway, and DNS — ready to roll!`,
        deliveryKind: 'ack',
        deliveryLabel: 'Lease Confirmed!',
        pdfRef: 'PDF pp. 5, 7, 12',
        sfx: 'ack',
        calloutText: 'APPROVED!',
        calloutTarget: 'server1',
        calloutColor: '#2f8255',
        clientPose: 'happy',
        switchPose: 'idle',
        server1Pose: 'stamp',
        server2Pose: 'idle',
        clientGotIp: true,
        showConfetti: true,
        poolState: 'leased',
        clientStatus: `IP: ${offeredIp} ✓`,
        switchStatus: '',
        server1Status: `Leased (${vlan.leaseTime})`,
        server2Status: '',
        flights: [
          {
            from: 'server1',
            to: 'client',
            label: 'ACK',
            sublabel: `Lease ${vlan.leaseTime}`,
            color: '#2f8255',
            arcHeight: -55,
          },
        ],
        packet: {
          messageType: 'DHCPACK',
          mode: 'Server → Client (Committed)',
          srcIp: serverPrimary,
          dstIp: `${offeredIp} / Broadcast`,
          udpPorts: 'Server 67 → Client 68',
          giaddr: '0.0.0.0 (No Relay)',
          yiaddr: offeredIp,
          options: [
            `Mask: ${vlan.mask}`,
            `GW: ${vlan.gateway}`,
            `DNS: ${vlan.dns}`,
            `Lease: ${vlan.leaseTime}`,
          ],
        },
      },
    ];
  }

  if (reel === 'relay') {
    return [
      {
        id: 'relay-0',
        shortLabel: 'START',
        badgeTop: 'INTRO',
        badgeText: '0',
        title: `Hierarchical Network — ${vlan.name} (${vlan.subnet})`,
        narration:
          `In a large enterprise network, the DHCP Server lives over in the <strong>Server Network (192.168.50.0/24)</strong>. Clients sit in <strong>VLAN ${vlan.vlanNumber}</strong> — and broadcasts <em>cannot</em> cross VLAN walls! Enter <strong>Switchy the Relay Bellhop</strong>.`,
        deliveryKind: 'idle',
        deliveryLabel: 'Broadcast Blocked',
        pdfRef: 'PDF pp. 8–9',
        sfx: 'pop',
        calloutText: 'NO BROADCASTS!',
        calloutTarget: 'wall',
        calloutColor: '#d93829',
        clientPose: 'idle',
        switchPose: 'idle',
        server1Pose: 'idle',
        server2Pose: 'idle',
        poolState: 'none',
        clientStatus: `VLAN ${vlan.vlanNumber} (No IP)`,
        switchStatus: `SVI: ${vlan.gateway}`,
        server1Status: serverPrimary,
        server2Status: '',
        flights: [],
        packet: {
          messageType: '— Waiting to Start —',
          mode: 'Separate VLANs / Subnets',
          srcIp: '0.0.0.0',
          dstIp: '—',
          udpPorts: 'UDP 68 → 67',
          giaddr: 'Pending Relay',
          yiaddr: '0.0.0.0',
          options: [`Client VLAN: ${vlan.vlanNumber}`, `Helper: ${serverPrimary}`],
        },
      },
      {
        id: 'relay-1',
        shortLabel: '1.BCAST',
        badgeTop: 'STEP',
        badgeText: '1',
        title: `Client Broadcasts Discover in VLAN ${vlan.vlanNumber}`,
        narration:
          `${vlan.clientName} shouts a <strong>DHCP Discover broadcast</strong> (<code>0.0.0.0 → 255.255.255.255</code>). <strong>BONK!</strong> Broadcasts stop right at the VLAN boundary — they can’t reach <code>192.168.50.10</code> on their own!`,
        deliveryKind: 'broadcast',
        deliveryLabel: 'VLAN Broadcast',
        pdfRef: 'PDF pp. 9–10',
        sfx: 'discover',
        calloutText: 'BONK!',
        calloutTarget: 'wall',
        calloutColor: '#d93829',
        clientPose: 'bounce',
        switchPose: 'idle',
        server1Pose: 'idle',
        server2Pose: 'idle',
        broadcasting: true,
        wallBonk: true,
        poolState: 'none',
        clientStatus: 'Broadcasting...',
        switchStatus: 'Intercepting!',
        server1Status: 'Waiting...',
        server2Status: '',
        flights: [
          {
            from: 'client',
            to: 'switch',
            label: 'DISCOVER',
            sublabel: '255.255.255.255',
            color: '#d93829',
            dashed: true,
            arcHeight: -42,
          },
        ],
        packet: {
          messageType: 'DHCPDISCOVER',
          mode: `Broadcast (Contained to VLAN ${vlan.vlanNumber})`,
          srcIp: '0.0.0.0',
          dstIp: '255.255.255.255',
          udpPorts: 'Client 68 → Server 67',
          giaddr: '0.0.0.0 (Not set yet)',
          yiaddr: '0.0.0.0',
          options: [`Arrives on Vlan${vlan.vlanNumber} SVI`, 'Blocked from routing further'],
        },
      },
      {
        id: 'relay-2',
        shortLabel: '2.GIADDR',
        badgeTop: 'STEP',
        badgeText: '2',
        title: `Switchy Stamps giaddr = ${vlan.gateway} & Forwards Unicast`,
        narration:
          `<strong>THUNK!</strong> Switchy intercepts the broadcast on <code>Vlan${vlan.vlanNumber}</code>, converts it to <strong>unicast</strong> addressed to <code>${serverPrimary}</code> (via <code>ip helper-address</code>), and stamps <strong><code>giaddr = ${vlan.gateway}</code></strong> so the server knows which VLAN asked!`,
        deliveryKind: 'unicast',
        deliveryLabel: 'Unicast Relay',
        pdfRef: 'PDF pp. 9–11',
        sfx: 'stamp',
        calloutText: `STAMP! giaddr`,
        calloutTarget: 'switch',
        calloutColor: '#f2b929',
        clientPose: 'idle',
        switchPose: 'stamp',
        server1Pose: 'idle',
        server2Pose: 'idle',
        stampedGiaddr: true,
        poolState: 'none',
        clientStatus: 'Waiting for reply',
        switchStatus: `giaddr=${vlan.gateway}`,
        server1Status: 'Receiving Unicast',
        server2Status: '',
        flights: [
          {
            from: 'switch',
            to: 'server1',
            label: 'RELAYED DISCOVER',
            sublabel: `giaddr=${vlan.gateway}`,
            color: '#286e8c',
            arcHeight: -48,
          },
        ],
        packet: {
          messageType: 'DHCPDISCOVER (Relayed)',
          mode: 'Unicast (via ip helper-address)',
          srcIp: vlan.gateway,
          dstIp: serverPrimary,
          udpPorts: 'Switch 67 → Server 67',
          giaddr: `${vlan.gateway} ← STAMPED!`,
          yiaddr: '0.0.0.0',
          options: [`Matches SVI Vlan${vlan.vlanNumber}`, 'Hop count incremented (+1)'],
        },
      },
      {
        id: 'relay-3',
        shortLabel: '3.OFFER',
        badgeTop: 'STEP',
        badgeText: '3',
        title: `Baron Matches ${vlan.subnet} Scope & Offers ${offeredIp}`,
        narration:
          `Baron Server reads <strong><code>giaddr: ${vlan.gateway}</code></strong>, matches it to the <strong>${vlan.name} scope (${vlan.subnet})</strong>, skips exclusions, picks <strong>${offeredIp}</strong>, and sends a unicast Offer back to Switchy!`,
        deliveryKind: 'offer',
        deliveryLabel: 'Scope Matched!',
        pdfRef: 'PDF pp. 10 & 12',
        sfx: 'offer',
        calloutText: `SCOPE MATCH!`,
        calloutTarget: 'server1',
        calloutColor: '#f2b929',
        clientPose: 'idle',
        switchPose: 'idle',
        server1Pose: 'bounce',
        server2Pose: 'idle',
        stampedGiaddr: true,
        poolState: 'offered',
        clientStatus: 'Waiting...',
        switchStatus: 'Forwarding Offer',
        server1Status: `Picked ${offeredIp}`,
        server2Status: '',
        flights: [
          {
            from: 'server1',
            to: 'switch',
            label: 'OFFER (Unicast)',
            sublabel: offeredIp,
            color: '#f2b929',
            arcHeight: -48,
          },
        ],
        packet: {
          messageType: 'DHCPOFFER',
          mode: 'Unicast (Server → Switch SVI)',
          srcIp: serverPrimary,
          dstIp: vlan.gateway,
          udpPorts: 'Server 67 → Switch 67',
          giaddr: vlan.gateway,
          yiaddr: offeredIp,
          options: [
            `Scope: ${vlan.subnet}`,
            `Mask: ${vlan.mask}`,
            `GW: ${vlan.gateway}`,
            `DNS: ${vlan.dns}`,
          ],
        },
      },
      {
        id: 'relay-4',
        shortLabel: '4.DELIV',
        badgeTop: 'STEP',
        badgeText: '4',
        title: `Switchy Delivers Offer to VLAN ${vlan.vlanNumber}`,
        narration:
          `Switchy unwraps the relayed Offer and drops it right back onto <strong>VLAN ${vlan.vlanNumber}</strong> so ${vlan.clientName} receives the proposed IP (<strong>${offeredIp}</strong>), mask, gateway, and DNS server!`,
        deliveryKind: 'offer',
        deliveryLabel: 'Relay → Client',
        pdfRef: 'PDF pp. 9–10',
        sfx: 'pop',
        calloutText: 'SPECIAL DELIVERY!',
        calloutTarget: 'switch',
        calloutColor: '#f2b929',
        clientPose: 'bounce',
        switchPose: 'bounce',
        server1Pose: 'idle',
        server2Pose: 'idle',
        stampedGiaddr: true,
        poolState: 'offered',
        clientStatus: `Got Offer ${offeredIp}`,
        switchStatus: `Delivering to VLAN ${vlan.vlanNumber}`,
        server1Status: 'Standing by',
        server2Status: '',
        flights: [
          {
            from: 'switch',
            to: 'client',
            label: 'OFFER',
            sublabel: `→ VLAN ${vlan.vlanNumber}`,
            color: '#f2b929',
            dashed: true,
            arcHeight: -42,
          },
        ],
        packet: {
          messageType: 'DHCPOFFER (Delivered)',
          mode: `Switch → Client (VLAN ${vlan.vlanNumber})`,
          srcIp: vlan.gateway,
          dstIp: 'Client MAC / Broadcast',
          udpPorts: 'Switch 67 → Client 68',
          giaddr: vlan.gateway,
          yiaddr: offeredIp,
          options: [
            `Mask: ${vlan.mask}`,
            `GW: ${vlan.gateway}`,
            `DNS: ${vlan.dns}`,
            `Lease: ${vlan.leaseTime}`,
          ],
        },
      },
      {
        id: 'relay-5',
        shortLabel: '5.REQ',
        badgeTop: 'STEP',
        badgeText: '5',
        title: `Request Relayed Back to Baron (${serverPrimary})`,
        narration:
          `${vlan.clientName} broadcasts a <strong>DHCP Request</strong> accepting <strong>${offeredIp}</strong>. Switchy relays that unicast packet straight back to Baron with <code>giaddr = ${vlan.gateway}</code>!`,
        deliveryKind: 'unicast',
        deliveryLabel: 'Relayed Request',
        pdfRef: 'PDF pp. 7 & 9',
        sfx: 'request',
        calloutText: 'SIGN ME UP!',
        calloutTarget: 'client',
        calloutColor: '#286e8c',
        clientPose: 'bounce',
        switchPose: 'stamp',
        server1Pose: 'idle',
        server2Pose: 'idle',
        stampedGiaddr: true,
        poolState: 'offered',
        clientStatus: `Requesting ${offeredIp}`,
        switchStatus: 'Relaying Request',
        server1Status: 'Finalizing Lease',
        server2Status: '',
        flights: [
          {
            from: 'client',
            to: 'switch',
            label: 'REQUEST',
            sublabel: 'Broadcast',
            color: '#286e8c',
            dashed: true,
            durationMs: 650,
            arcHeight: -38,
          },
          {
            from: 'switch',
            to: 'server1',
            label: 'REQUEST',
            sublabel: `giaddr=${vlan.gateway}`,
            color: '#286e8c',
            delayMs: 560,
            durationMs: 700,
            arcHeight: -48,
          },
        ],
        packet: {
          messageType: 'DHCPREQUEST (Relayed)',
          mode: 'Broadcast → Switch Unicast Relay',
          srcIp: vlan.gateway,
          dstIp: serverPrimary,
          udpPorts: 'Client 68 → 67 → 67',
          giaddr: vlan.gateway,
          yiaddr: '0.0.0.0',
          options: [`Option 50: ${offeredIp}`, `Option 54: ${serverPrimary}`],
        },
      },
      {
        id: 'relay-6',
        shortLabel: '6.ACK',
        badgeTop: 'STEP',
        badgeText: '6',
        title: `ACK Delivered — ${offeredIp} Configured!`,
        narration:
          `Baron commits <strong>${offeredIp}</strong> in the <strong>${vlan.name}</strong> lease table and sends <strong>DHCP ACK</strong> back through Switchy. ${vlan.clientName} now has its IP, Mask, Gateway (<code>${vlan.gateway}</code>), and DNS (<code>${vlan.dns}</code>)!`,
        deliveryKind: 'ack',
        deliveryLabel: 'Lease Active!',
        pdfRef: 'PDF pp. 10 & 12',
        sfx: 'ack',
        calloutText: 'ALL SET!',
        calloutTarget: 'client',
        calloutColor: '#2f8255',
        clientPose: 'happy',
        switchPose: 'happy',
        server1Pose: 'stamp',
        server2Pose: 'idle',
        stampedGiaddr: true,
        clientGotIp: true,
        showConfetti: true,
        poolState: 'leased',
        clientStatus: `IP: ${offeredIp} ✓`,
        switchStatus: 'Relay Complete ✓',
        server1Status: `Leased ${vlan.leaseTime}`,
        server2Status: '',
        flights: [
          {
            from: 'server1',
            to: 'switch',
            label: 'ACK',
            sublabel: 'Unicast',
            color: '#2f8255',
            durationMs: 650,
            arcHeight: -48,
          },
          {
            from: 'switch',
            to: 'client',
            label: 'ACK',
            sublabel: offeredIp,
            color: '#2f8255',
            dashed: true,
            delayMs: 560,
            durationMs: 700,
            arcHeight: -38,
          },
        ],
        packet: {
          messageType: 'DHCPACK (Relayed)',
          mode: 'Server → Switch → Client',
          srcIp: serverPrimary,
          dstIp: `${vlan.gateway} → Client`,
          udpPorts: 'Server 67 → 67 → 68',
          giaddr: vlan.gateway,
          yiaddr: offeredIp,
          options: [
            `Mask: ${vlan.mask}`,
            `GW: ${vlan.gateway}`,
            `DNS: ${vlan.dns}`,
            `Lease: ${vlan.leaseTime}`,
          ],
        },
      },
    ];
  }

  // Reel 3: Failover Pair (Redundancy — PDF p. 11)
  const winner = raceMode === 'both' ? 'server1' : 'server2';
  const winnerIp = winner === 'server1' ? serverPrimary : serverSecondary;
  const winnerName = winner === 'server1' ? 'Baron (Primary)' : 'Barnaby (Secondary)';
  const primaryIsDown = raceMode === 'primary-down';

  return [
    {
      id: 'fo-0',
      shortLabel: 'START',
      badgeTop: 'INTRO',
      badgeText: '0',
      title: 'Redundancy Show — Two DHCP Servers, One Team!',
      narration:
        `On Switchy’s <code>interface Vlan${vlan.vlanNumber}</code>, we configure <strong>two</strong> <code>ip helper-address</code> lines: Primary <strong>${serverPrimary}</strong> and Secondary <strong>${serverSecondary}</strong>. Both share one <strong>Lease Database</strong> so they never hand out duplicate IPs!`,
      deliveryKind: 'idle',
      deliveryLabel: 'Failover Pair Ready',
      pdfRef: 'PDF p. 11',
      sfx: 'pop',
      calloutText: 'SHARED DB!',
      calloutTarget: 'db',
      calloutColor: '#f2b929',
      clientPose: 'idle',
      switchPose: 'idle',
      server1Pose: primaryIsDown ? 'down' : 'idle',
      server2Pose: 'idle',
      showDbSync: !primaryIsDown,
      poolState: 'none',
      clientStatus: `VLAN ${vlan.vlanNumber} (No IP)`,
      switchStatus: '2× ip helper-address',
      server1Status: primaryIsDown ? 'OFFLINE ✕' : `Primary ${serverPrimary}`,
      server2Status: `Secondary ${serverSecondary}`,
      flights: [],
      packet: {
        messageType: '— Failover Pair Armed —',
        mode: primaryIsDown ? 'Primary Offline Simulation' : 'Active-Active / Shared DB',
        srcIp: '0.0.0.0',
        dstIp: `${serverPrimary} & ${serverSecondary}`,
        udpPorts: 'UDP 68 → 67',
        giaddr: vlan.gateway,
        yiaddr: '0.0.0.0',
        options: [`Helper 1: ${serverPrimary}`, `Helper 2: ${serverSecondary}`],
      },
    },
    {
      id: 'fo-1',
      shortLabel: '1.DUAL',
      badgeTop: 'STEP',
      badgeText: '1',
      title: 'Switchy Sends to BOTH Servers Simultaneously!',
      narration:
        `${vlan.clientName} broadcasts Discover. Switchy stamps <code>giaddr = ${vlan.gateway}</code> and fires <strong>two unicast copies at the exact same time</strong> — one to Primary (<code>.50.10</code>) and one to Secondary (<code>.50.11</code>)!`,
      deliveryKind: 'dual',
      deliveryLabel: 'Dual Unicast',
      pdfRef: 'PDF p. 11',
      sfx: 'dual',
      calloutText: 'DOUBLE POST!',
      calloutTarget: 'switch',
      calloutColor: '#286e8c',
      clientPose: 'bounce',
      switchPose: 'stamp',
      server1Pose: primaryIsDown ? 'down' : 'idle',
      server2Pose: 'idle',
      stampedGiaddr: true,
      showDbSync: !primaryIsDown,
      poolState: 'none',
      clientStatus: 'Waiting for 1st reply',
      switchStatus: 'Firing to .10 & .11!',
      server1Status: primaryIsDown ? 'NO REPLY (DOWN)' : 'Packet Incoming!',
      server2Status: 'Packet Incoming!',
      flights: [
        {
          from: 'client',
          to: 'switch',
          label: 'DISCOVER',
          sublabel: 'Broadcast',
          color: '#d93829',
          dashed: true,
          durationMs: 560,
          arcHeight: -36,
        },
        {
          from: 'switch',
          to: 'server1',
          label: primaryIsDown ? '✕ TIMEOUT' : 'HELPER #1',
          sublabel: serverPrimary,
          color: primaryIsDown ? '#8a7f74' : '#286e8c',
          dashed: primaryIsDown,
          delayMs: 520,
          durationMs: 680,
          arcHeight: -54,
        },
        {
          from: 'switch',
          to: 'server2',
          label: 'HELPER #2',
          sublabel: serverSecondary,
          color: '#286e8c',
          delayMs: 520,
          durationMs: 680,
          arcHeight: 46,
        },
      ],
      packet: {
        messageType: 'DHCPDISCOVER (Dual Relay)',
        mode: 'Simultaneous Unicast to Both Helpers',
        srcIp: vlan.gateway,
        dstIp: `${serverPrimary} + ${serverSecondary}`,
        udpPorts: 'Switch 67 → Both 67',
        giaddr: vlan.gateway,
        yiaddr: '0.0.0.0',
        options: ['Switch sends simultaneously', 'First server to answer wins'],
      },
    },
    {
      id: 'fo-2',
      shortLabel: '2.RACE',
      badgeTop: 'STEP',
      badgeText: '2',
      title: `First Reply Wins — ${winnerName} Saves the Show!`,
      narration: primaryIsDown
        ? `Primary (<code>${serverPrimary}</code>) is taking a nap (offline!), so <strong>${winnerName} (${winnerIp})</strong> responds right away with <strong>${offeredIp}</strong>. Zero downtime for ${vlan.clientName}!`
        : raceMode === 'secondary-wins'
          ? `Both servers heard Switchy, and <strong>${winnerName} (${winnerIp})</strong> answered first! Because they share a lease database, Baron won’t hand out <strong>${offeredIp}</strong> to someone else.`
          : `Both servers heard Switchy, and <strong>${winnerName} (${winnerIp})</strong> answered first! The client uses whichever offer arrives first — while the shared database keeps both servers in sync.`,
      deliveryKind: 'offer',
      deliveryLabel: `${winner === 'server1' ? 'Primary' : 'Secondary'} Won!`,
      pdfRef: 'PDF p. 11',
      sfx: 'offer',
      calloutText: primaryIsDown ? 'BACKUP SAVES!' : 'I’M FIRST!',
      calloutTarget: winner,
      calloutColor: '#f2b929',
      clientPose: 'idle',
      switchPose: 'bounce',
      server1Pose: primaryIsDown ? 'down' : winner === 'server1' ? 'bounce' : 'idle',
      server2Pose: winner === 'server2' ? 'bounce' : 'idle',
      stampedGiaddr: true,
      showDbSync: !primaryIsDown,
      poolState: 'offered',
      clientStatus: `Winner: ${winner === 'server1' ? 'Primary' : 'Secondary'}`,
      switchStatus: 'Relaying 1st Offer',
      server1Status: primaryIsDown ? 'OFFLINE ✕' : winner === 'server1' ? '1st OFFER! ★' : '2nd (Ignored)',
      server2Status: winner === 'server2' ? '1st OFFER! ★' : '2nd (Ignored)',
      flights: [
        ...(primaryIsDown
          ? []
          : [
              {
                from: (winner === 'server1' ? 'server2' : 'server1') as 'server1' | 'server2',
                to: 'switch' as const,
                label: 'OFFER (2nd)',
                sublabel: 'Too late',
                color: '#9e9182',
                dashed: true,
                delayMs: 260,
                durationMs: 920,
                arcHeight: winner === 'server1' ? 40 : -46,
              },
            ]),
        {
          from: winner,
          to: 'switch',
          label: 'OFFER (1st!)',
          sublabel: offeredIp,
          color: '#f2b929',
          durationMs: 650,
          arcHeight: winner === 'server1' ? -52 : 42,
        },
        {
          from: 'switch',
          to: 'client',
          label: 'OFFER',
          sublabel: offeredIp,
          color: '#f2b929',
          dashed: true,
          delayMs: 580,
          durationMs: 600,
          arcHeight: -38,
        },
      ],
      packet: {
        messageType: 'DHCPOFFER (Race Winner)',
        mode: `Client accepts ${winnerName}`,
        srcIp: winnerIp,
        dstIp: vlan.gateway,
        udpPorts: 'Server 67 → Switch 67 → 68',
        giaddr: vlan.gateway,
        yiaddr: offeredIp,
        options: [`Winning Server ID: ${winnerIp}`, 'Shared Lease DB prevents duplicates'],
      },
    },
    {
      id: 'fo-3',
      shortLabel: '3.SYNC',
      badgeTop: 'STEP',
      badgeText: '3',
      title: 'ACK Confirmed & Lease Database Synced!',
      narration:
        `<strong>${winnerName}</strong> ACKs <strong>${offeredIp}</strong> for <strong>${vlan.leaseTime}</strong>! ${primaryIsDown ? `When Primary returns, it syncs from Secondary’s shared lease table so no duplicate IP is ever issued.` : `The failover pair immediately syncs <strong>${offeredIp}</strong> across the <strong>Shared Lease DB</strong> pipe so neither server ever double-books it!`}`,
      deliveryKind: 'ack',
      deliveryLabel: 'Failover Synced!',
      pdfRef: 'PDF p. 11',
      sfx: 'ack',
      calloutText: 'NO DUPLICATES!',
      calloutTarget: 'client',
      calloutColor: '#2f8255',
      clientPose: 'happy',
      switchPose: 'happy',
      server1Pose: primaryIsDown ? 'down' : 'stamp',
      server2Pose: 'stamp',
      stampedGiaddr: true,
      clientGotIp: true,
      showConfetti: true,
      showDbSync: true,
      poolState: 'leased',
      clientStatus: `IP: ${offeredIp} ✓`,
      switchStatus: 'Redundancy ✓',
      server1Status: primaryIsDown ? 'Syncs on boot' : 'DB Synced ✓',
      server2Status: 'DB Synced ✓',
      flights: [
        {
          from: winner,
          to: 'switch',
          label: 'ACK',
          sublabel: winnerIp,
          color: '#2f8255',
          durationMs: 620,
          arcHeight: winner === 'server1' ? -50 : 42,
        },
        {
          from: 'switch',
          to: 'client',
          label: 'ACK',
          sublabel: offeredIp,
          color: '#2f8255',
          dashed: true,
          delayMs: 560,
          durationMs: 620,
          arcHeight: -36,
        },
      ],
      packet: {
        messageType: 'DHCPACK (Failover Pair)',
        mode: `Committed by ${winnerName}`,
        srcIp: winnerIp,
        dstIp: `${vlan.gateway} → Client`,
        udpPorts: 'Server 67 → 67 → 68',
        giaddr: vlan.gateway,
        yiaddr: offeredIp,
        options: [
          `Mask: ${vlan.mask}`,
          `GW: ${vlan.gateway}`,
          `DNS: ${vlan.dns}`,
          `Lease: ${vlan.leaseTime}`,
        ],
      },
    },
  ];
}

export const CLI_SINGLE_HTML = `<span class="cmt">! Single DHCP Server (PDF p. 11)</span>
<span class="kw">interface</span> Vlan10
  <span class="kw">ip address</span> <span class="val">192.168.10.1 255.255.255.0</span>
  <span class="kw">ip helper-address</span> <span class="val">192.168.50.10</span>   <span class="cmt">! DHCP server</span>

<span class="kw">interface</span> Vlan20
  <span class="kw">ip address</span> <span class="val">192.168.20.1 255.255.255.0</span>
  <span class="kw">ip helper-address</span> <span class="val">192.168.50.10</span>   <span class="cmt">! same server*</span>`;

export const CLI_SINGLE_TEXT = `interface Vlan10
  ip address 192.168.10.1 255.255.255.0
  ip helper-address 192.168.50.10

interface Vlan20
  ip address 192.168.20.1 255.255.255.0
  ip helper-address 192.168.50.10`;

export const CLI_REDUNDANT_HTML = `<span class="cmt">! Failover Pair — Redundancy (PDF p. 11)</span>
<span class="kw">interface</span> Vlan10
  <span class="kw">ip address</span> <span class="val">192.168.10.1 255.255.255.0</span>
  <span class="kw">ip helper-address</span> <span class="val">192.168.50.10</span>   <span class="cmt">! primary</span>
  <span class="kw">ip helper-address</span> <span class="val">192.168.50.11</span>   <span class="cmt">! secondary</span>`;

export const CLI_REDUNDANT_TEXT = `interface Vlan10
  ip address 192.168.10.1 255.255.255.0
  ip helper-address 192.168.50.10
  ip helper-address 192.168.50.11`;
