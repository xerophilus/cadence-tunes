import { useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import { useAppStore } from '../src/state/store';
import type { WorkoutListItem } from '../src/supabase/repository';

export default function HomeScreen() {
  const {
    spotifyConnected,
    syncing,
    backfilling,
    workouts,
    lastSync,
    lastBackfill,
    error,
    connectSpotify,
    grantHealthKit,
    sync,
    backfillTempo,
    refreshWorkouts,
  } = useAppStore();

  const canSync = spotifyConnected && !syncing;

  const lastSyncText = useMemo(() => {
    if (!lastSync) return null;
    return `Synced: ${lastSync.newWorkouts} new, ${lastSync.skipped} already saved · ${lastSync.segments} songs · ${lastSync.samples} samples`;
  }, [lastSync]);

  return (
    <View style={styles.container}>
      <View style={styles.controls}>
        <Pressable
          style={[styles.button, spotifyConnected && styles.buttonDone]}
          onPress={connectSpotify}
        >
          <Text style={styles.buttonText}>
            {spotifyConnected ? '✓ Spotify connected' : 'Connect Spotify'}
          </Text>
        </Pressable>

        <Pressable style={styles.button} onPress={grantHealthKit}>
          <Text style={styles.buttonText}>Grant HealthKit</Text>
        </Pressable>

        <Pressable
          style={[styles.button, styles.syncButton, !canSync && styles.buttonDisabled]}
          onPress={sync}
          disabled={!canSync}
        >
          {syncing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sync workouts</Text>
          )}
        </Pressable>

        <Pressable
          style={[styles.button, backfilling && styles.buttonDisabled]}
          onPress={backfillTempo}
          disabled={backfilling}
        >
          {backfilling ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Backfill tempo</Text>
          )}
        </Pressable>
      </View>

      {lastSyncText ? <Text style={styles.note}>{lastSyncText}</Text> : null}
      {lastBackfill ? <Text style={styles.note}>{lastBackfill}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={workouts}
        keyExtractor={(w) => w.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={refreshWorkouts} tintColor="#fff" />
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            No workouts yet. Complete a run, then hit “Sync workouts”.
          </Text>
        }
        renderItem={({ item }) => <WorkoutRow item={item} />}
      />
    </View>
  );
}

function WorkoutRow({ item }: { item: WorkoutListItem }) {
  const start = new Date(item.startTime);
  const distanceKm = item.totalDistanceM ? (item.totalDistanceM / 1000).toFixed(2) : null;
  return (
    <Link href={{ pathname: '/workout/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.row}>
        <Text style={styles.rowTitle}>
          {item.workoutType ?? 'workout'} · {start.toLocaleDateString()}{' '}
          {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Text>
        <Text style={styles.rowSub}>
          {item.segmentCount} songs{distanceKm ? ` · ${distanceKm} km` : ''}
        </Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b0b0f' },
  controls: { padding: 16, gap: 10 },
  button: { backgroundColor: '#1f1f2b', padding: 14, borderRadius: 12, alignItems: 'center' },
  buttonDone: { backgroundColor: '#13351f' },
  syncButton: { backgroundColor: '#1db954' },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  note: { color: '#9aa', paddingHorizontal: 16, paddingBottom: 8, fontSize: 13 },
  error: { color: '#ff6b6b', paddingHorizontal: 16, paddingBottom: 8, fontSize: 13 },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  empty: { color: '#778', textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
  row: { backgroundColor: '#15151d', padding: 16, borderRadius: 12, marginBottom: 10 },
  rowTitle: { color: '#fff', fontSize: 16, fontWeight: '600', textTransform: 'capitalize' },
  rowSub: { color: '#9aa', marginTop: 4, fontSize: 14 },
});
