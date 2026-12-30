type RelayProtocol = 'udp' | 'tcp' | 'tls';

export type VideoNetworkStats = {
  rtt: number | null;
  relay: boolean;
  relayProtocol: RelayProtocol | null;
};

export function readVideoNetworkStats(report?: RTCStatsReport): VideoNetworkStats | null {
  if (!report) return null;
  const entries = Array.from(report.values());
  const transport = entries.find((entry) => entry.type === 'transport' && entry.selectedCandidatePairId);
  const pair = (transport && report.get(transport.selectedCandidatePairId)) ?? entries.find((entry) =>
    entry.type === 'candidate-pair' && entry.nominated && entry.state === 'succeeded');
  if (!pair) return null;

  const local = report.get(pair.localCandidateId);
  const remote = report.get(pair.remoteCandidateId);
  const protocol: unknown = local?.relayProtocol;
  const relayProtocol = protocol === 'udp' || protocol === 'tcp' || protocol === 'tls' ? protocol : null;
  // Chromium can expose a selected peer-reflexive candidate with relayProtocol set.
  return {
    rtt: typeof pair.currentRoundTripTime === 'number' ? Math.round(pair.currentRoundTripTime * 1000) : null,
    relay: relayProtocol !== null || local?.candidateType === 'relay' || remote?.candidateType === 'relay',
    relayProtocol,
  };
}
