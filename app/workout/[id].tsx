import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { listSegments, type SegmentListItem } from '../../src/supabase/repository';

export default function WorkoutDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [segments, setSegments] = useState<SegmentListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    listSegments(id)
      .then(setSegments)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [id]);

  if (error) return <Text style={styles.error}>{error}</Text>;
  if (!segments) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.list}
      data={segments}
      keyExtractor={(s) => s.id}
      ListEmptyComponent={<Text style={styles.empty}>No songs captured for this workout.</Text>}
      renderItem={({ item, index }) => <SegmentRow item={item} index={index} />}
    />
  );
}

function fmtElapsed(sec: number | null): string {
  if (sec == null) return '–';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function SegmentRow({ item, index }: { item: SegmentListItem; index: number }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>
        {index + 1}. {item.trackName ?? 'Unknown track'}
      </Text>
      <Text style={styles.rowSub}>{item.artist ?? 'Unknown artist'}</Text>
      <Text style={styles.rowMeta}>
        @ {fmtElapsed(item.workoutElapsedSecAtStart)} · {item.sampleCount} samples
        {item.playedFull === false ? ' · skipped' : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: '#0b0b0f' },
  center: { flex: 1, backgroundColor: '#0b0b0f', justifyContent: 'center' },
  list: { padding: 16 },
  row: { backgroundColor: '#15151d', padding: 16, borderRadius: 12, marginBottom: 10 },
  rowTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  rowSub: { color: '#cbd', marginTop: 2, fontSize: 14 },
  rowMeta: { color: '#889', marginTop: 6, fontSize: 12 },
  empty: { color: '#778', textAlign: 'center', marginTop: 40 },
  error: { color: '#ff6b6b', padding: 24 },
});
