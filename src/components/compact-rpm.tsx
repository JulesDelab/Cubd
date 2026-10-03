import { StyleSheet, Text, View } from 'react-native';
import { Brand } from '../constants/brand';
import { MAX_RPM, REDLINE_RPM } from '../lib/rpm';
import { formatRPM } from '../lib/utils';
import { CarText } from './car-text';

export function CompactRpm({ rpm }: { rpm: number }) {
  const angle = -120 + Math.max(0, Math.min(MAX_RPM, rpm)) / MAX_RPM * 240;
  return <View style={styles.row} accessible accessibilityRole="text" accessibilityLabel={`${formatRPM(rpm)}, out of 10,000. Redline at 9,000. Derived from six equally weighted ratings.`}>
    <View style={styles.score}><CarText style={styles.value}>{rpm.toLocaleString()} <Text style={styles.unit}>RPM</Text></CarText>
      <Text style={styles.note}>From six equal ratings</Text></View>
    <View style={styles.gauge} accessible={false} importantForAccessibility="no-hide-descendants">
      {Array.from({ length: 21 }, (_, index) => <View key={index} style={[styles.anchor, { transform: [{ rotate: `${-120 + index * 12}deg` }] }]}>
        <View style={[styles.tick, { height: index % 2 ? 5 : 9, backgroundColor: index / 20 * MAX_RPM >= REDLINE_RPM ? Brand.red : Brand.muted }]} />
      </View>)}
      <View style={[styles.anchor, { transform: [{ rotate: `${angle}deg` }] }]}><View style={styles.needle} /></View>
      <View style={styles.hub} /><Text style={styles.zero}>0</Text><Text style={styles.max}>10</Text>
      <Text style={styles.scale}>× 1000</Text>
    </View>
  </View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  score: { flexShrink: 1 }, value: { color: Brand.cream, fontSize: 42, fontWeight: '800' },
  unit: { color: Brand.muted, fontFamily: undefined, fontSize: 13 }, note: { color: Brand.muted, fontSize: 12, lineHeight: 19 },
  gauge: { width: 104, height: 88 }, anchor: { position: 'absolute', left: 51, top: 43, width: 2, height: 2 },
  tick: { position: 'absolute', top: -39, width: 2 }, needle: { position: 'absolute', top: -30, width: 2, height: 32, backgroundColor: Brand.azure },
  hub: { position: 'absolute', top: 40, left: 48, width: 8, height: 8, borderRadius: 4, backgroundColor: Brand.azure },
  zero: { position: 'absolute', left: 7, top: 64, color: Brand.muted, fontSize: 10 },
  max: { position: 'absolute', right: 4, top: 64, color: Brand.red, fontSize: 10 },
  scale: { position: 'absolute', top: 61, left: 35, color: Brand.muted, fontSize: 9 },
});
