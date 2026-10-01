import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Brand } from "../constants/brand";
import { MAX_RPM, REDLINE_RPM } from "../lib/rpm";

const GAUGE_SIZE = 230;
const GAUGE_RADIUS = GAUGE_SIZE / 2;
const RING_NAVY = GAUGE_SIZE + 30;
const RING_RED = GAUGE_SIZE + 20;
const RING_AZURE = GAUGE_SIZE + 10;
const START_ANGLE = -130;
const SWEEP = 260;
const TICK_VALUES = Array.from({ length: 21 }, (_, i) => i * 500);
const LABEL_VALUES = [0, 2000, 4000, 6000, 8000, 10000];

export function RpmCard({ label, rpm, children }: { label: string; rpm: number | null; children?: ReactNode }) {
  const value = rpm ?? 0;
  const redline = value >= REDLINE_RPM;
  const needleAngle = START_ANGLE + Math.min(1, value / MAX_RPM) * SWEEP;
  return <View style={styles.card}>
    <Text style={styles.cardLabel}>{label}</Text>
    <View accessible accessibilityRole="text"
      accessibilityLabel={`${label}: ${rpm === null ? "No ratings yet" : `${value.toLocaleString()} RPM`}. Tachometer scale 0 to 10,000 RPM; redline starts at 9,000.`}
      style={styles.gaugeWrapper}>
      <View style={styles.gaugeRingNavy} />
      <View style={styles.gaugeRingRed} />
      <View style={styles.gaugeRingAzure} />
      <View style={styles.gaugeFace}>
        {TICK_VALUES.map(tick => {
          const angle = START_ANGLE + tick / MAX_RPM * SWEEP;
          const major = tick % 1000 === 0;
          const width = major ? 3 : 2;
          return <View key={tick} style={[styles.tickAnchor, { transform: [{ rotate: `${angle}deg` }] }]}>
            <View style={[styles.tick, { width, height: major ? 14 : 7, left: -width / 2,
              top: -(GAUGE_RADIUS - 6), backgroundColor: tick >= REDLINE_RPM ? Brand.red : major ? Brand.cream : "#3A4560" }]} />
          </View>;
        })}
        {LABEL_VALUES.map(tick => {
          const angle = START_ANGLE + tick / MAX_RPM * SWEEP;
          return <View key={tick} style={[styles.tickAnchor, { transform: [{ rotate: `${angle}deg` }] }]}>
            <View style={[styles.gaugeLabelBox, { top: -(GAUGE_RADIUS - 38), transform: [{ rotate: `${-angle}deg` }] }]}>
              <Text style={[styles.gaugeLabelText, tick >= REDLINE_RPM && { color: Brand.red }]}>{tick / 1000}</Text>
            </View>
          </View>;
        })}
        <View style={[styles.tickAnchor, { transform: [{ rotate: `${needleAngle}deg` }] }]}>
          <View style={[styles.needle, { height: GAUGE_RADIUS - 34, top: -(GAUGE_RADIUS - 34),
            backgroundColor: redline ? Brand.red : Brand.cream }]} />
          <View style={[styles.needleTail, { backgroundColor: redline ? Brand.red : Brand.cream }]} />
        </View>
        <View style={styles.hub}><View style={styles.hubDot} /></View>
        <View style={styles.gaugeDigitalWrap}>
          <Text style={styles.gaugeDigital}>{rpm === null ? "—" : value.toLocaleString()}</Text>
          <Text style={styles.gaugeDigitalUnit}>{rpm === null ? "No ratings yet" : "RPM"}</Text>
        </View>
      </View>
    </View>
    {children}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#0D1526", borderRadius: 24, padding: 22, marginBottom: 30,
    borderWidth: 1, borderColor: "#1C2740" },
  cardLabel: { color: "#7C8AA5", fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  gaugeWrapper: { width: RING_NAVY, height: RING_NAVY, alignSelf: "center", marginTop: 18, marginBottom: 4 },
  gaugeRingNavy: { position: "absolute", width: RING_NAVY, height: RING_NAVY,
    borderRadius: RING_NAVY / 2, backgroundColor: Brand.navy },
  gaugeRingRed: { position: "absolute", left: (RING_NAVY - RING_RED) / 2, top: (RING_NAVY - RING_RED) / 2,
    width: RING_RED, height: RING_RED, borderRadius: RING_RED / 2, backgroundColor: Brand.red },
  gaugeRingAzure: { position: "absolute", left: (RING_NAVY - RING_AZURE) / 2, top: (RING_NAVY - RING_AZURE) / 2,
    width: RING_AZURE, height: RING_AZURE, borderRadius: RING_AZURE / 2, backgroundColor: Brand.azure },
  gaugeFace: { position: "absolute", left: (RING_NAVY - GAUGE_SIZE) / 2, top: (RING_NAVY - GAUGE_SIZE) / 2,
    width: GAUGE_SIZE, height: GAUGE_SIZE, borderRadius: GAUGE_RADIUS, backgroundColor: "#0A1220" },
  tickAnchor: { position: "absolute", left: GAUGE_RADIUS, top: GAUGE_RADIUS, width: 0, height: 0 },
  tick: { position: "absolute", borderRadius: 2 },
  gaugeLabelBox: { position: "absolute", width: 30, height: 16, left: -15, alignItems: "center", justifyContent: "center" },
  gaugeLabelText: { color: Brand.cream, fontSize: 12, fontWeight: "800" },
  needle: { position: "absolute", width: 4, left: -2, borderRadius: 2 },
  needleTail: { position: "absolute", width: 4, height: 16, left: -2, top: 0, borderRadius: 2 },
  hub: { position: "absolute", left: GAUGE_RADIUS - 10, top: GAUGE_RADIUS - 10, width: 20, height: 20,
    borderRadius: 10, backgroundColor: Brand.cream, borderWidth: 2, borderColor: Brand.navy,
    alignItems: "center", justifyContent: "center" },
  hubDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Brand.red },
  gaugeDigitalWrap: { position: "absolute", left: 0, right: 0, top: GAUGE_RADIUS + 26, alignItems: "center" },
  gaugeDigital: { color: Brand.cream, fontSize: 30, fontWeight: "900", letterSpacing: -1 },
  gaugeDigitalUnit: { color: "#7C8AA5", fontSize: 10, fontWeight: "800", letterSpacing: 3, marginTop: 2 },
});
