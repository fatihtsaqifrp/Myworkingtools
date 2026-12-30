import assert from 'node:assert/strict';
import test from 'node:test';
import { readVideoNetworkStats } from '../src/components/tools/video-room/network-stats.ts';

function report(local, remote = { candidateType: 'host' }) {
  return new Map([
    ['transport', { type: 'transport', selectedCandidatePairId: 'pair' }],
    ['pair', { type: 'candidate-pair', localCandidateId: 'local', remoteCandidateId: 'remote', currentRoundTripTime: 0.028 }],
    ['local', local],
    ['remote', remote],
  ]);
}

test('recognizes the selected Chromium peer-reflexive candidate using TURN TLS', () => {
  assert.deepEqual(readVideoNetworkStats(report({ candidateType: 'prflx', relayProtocol: 'tls' })),
    { rtt: 28, relay: true, relayProtocol: 'tls' });
});

test('identifies TURN UDP and distinguishes direct UDP from TURN without protocol statistics', () => {
  assert.deepEqual(readVideoNetworkStats(report({ candidateType: 'relay', relayProtocol: 'udp' })),
    { rtt: 28, relay: true, relayProtocol: 'udp' });
  assert.deepEqual(readVideoNetworkStats(report({ candidateType: 'host', protocol: 'udp' })),
    { rtt: 28, relay: false, relayProtocol: null });
  assert.deepEqual(readVideoNetworkStats(report({ candidateType: 'host' }, { candidateType: 'relay' })),
    { rtt: 28, relay: true, relayProtocol: null });
});

test('handles browsers that report nominated ICE pairs without transport stats', () => {
  const stats = report({ candidateType: 'host' });
  stats.delete('transport');
  Object.assign(stats.get('pair'), { nominated: true, state: 'succeeded' });
  assert.equal(readVideoNetworkStats(stats)?.rtt, 28);
  assert.equal(readVideoNetworkStats(new Map()), null);
});
