import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Brand } from '../constants/brand';
import { Spacing } from '../constants/theme';
import type { FeedEntry } from '../lib/feed';
import { carTitle, carDetails } from '../lib/catalog';
import { formatDate } from '../lib/utils';
import { RATING_CATEGORIES } from '../types/rating';
import { CarText } from './car-text';
import { DrivePhoto } from './drive-photo';
import { CompactRpm } from './compact-rpm';

export function DrivePost({ entry, onOpenDriver, onOpenCar }: { entry: FeedEntry; onOpenDriver: () => void; onOpenCar: () => void }) {
  const { drive, driver, family } = entry;
  const [expanded, setExpanded] = useState(false);
  const name = driver?.displayName || driver?.username || 'Driver unavailable';
  return <View style={styles.post}>
    <View style={styles.authorRow}><Pressable accessibilityRole="button" accessibilityLabel={`Open ${name}'s journal`} onPress={onOpenDriver} style={styles.author}>
      <View style={styles.avatar}><Text style={styles.initial}>{name.charAt(0).toUpperCase()}</Text></View>
      <View style={styles.flex}><Text style={styles.name}>{name} <Text style={styles.soft}>drove</Text></Text>
        <Text style={styles.meta}>{driver ? `@${driver.username} · ` : ''}{formatDate(drive.createdAt.slice(0, 10))}</Text></View>
    </Pressable>{family && <Text style={styles.relationship}>Family</Text>}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={`View ${carTitle(drive.car)}, ${carDetails(drive.car)}`} onPress={onOpenCar} style={styles.identity}>
      <CarText accessibilityRole="header" style={styles.car}>{carTitle(drive.car)}</CarText><Text style={styles.meta}>{carDetails(drive.car)}</Text>
    </Pressable>
    <DrivePhoto reference={drive.photoPath} title={carTitle(drive.car)} style={styles.photo} />
    <CompactRpm rpm={drive.rpm} />
    <Text style={styles.meta}>Driven {formatDate(drive.dateDriven)} · {drive.ownershipStatus.replace(/_/g, ' ')}{driver?.journalVisibility === 'family_only' ? ' · Family-only journal' : ''}</Text>
    {!!drive.review && <Text style={styles.review} numberOfLines={expanded ? undefined : 3}>{drive.review}</Text>}
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} aria-expanded={expanded}
      accessibilityLabel={expanded ? 'Hide drive details' : 'Read full drive and ratings'} onPress={() => setExpanded(value => !value)} style={styles.detailsButton}>
      <Text style={styles.link}>{expanded ? 'Less ↑' : 'Read drive →'}</Text>
    </Pressable>
    {expanded && <View style={styles.details}>
      {RATING_CATEGORIES.map(category => <View key={category} style={styles.rating}>
        <Text style={styles.meta}>{category === 'fuel_economy' ? 'Fuel economy' : category.charAt(0).toUpperCase() + category.slice(1)}</Text>
        <Text style={styles.value}>{drive.ratings[category]}/10</Text>
      </View>)}
      {!drive.review && <Text style={styles.meta}>No written review.</Text>}
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  post: { paddingVertical: Spacing.three, borderBottomWidth: 1, borderBottomColor: Brand.border, gap: Spacing.two },
  flex: { flex: 1 }, authorRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
  author: { flex: 1, minWidth: 180, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: Brand.panel, alignItems: 'center', justifyContent: 'center' },
  initial: { color: Brand.cream, fontSize: 14 }, name: { color: Brand.cream, fontSize: 13, fontWeight: '600' },
  soft: { color: Brand.muted, fontWeight: '400' }, meta: { color: Brand.muted, fontSize: 12, lineHeight: 19 },
  relationship: { color: Brand.azure, fontSize: 12 }, identity: { minHeight: 48, paddingVertical: Spacing.one },
  car: { color: Brand.cream, fontSize: 40, fontWeight: '800' }, photo: { width: '100%', aspectRatio: 1 },
  review: { color: Brand.cream, fontSize: 15, lineHeight: 24 }, detailsButton: { minHeight: 48, justifyContent: 'center' },
  link: { color: Brand.azure, fontSize: 14, fontWeight: '600' }, details: { gap: Spacing.one },
  rating: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: Spacing.one, gap: Spacing.two },
  value: { color: Brand.cream, fontSize: 13 },
});
