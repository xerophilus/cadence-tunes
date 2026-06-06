/**
 * Hand-written DB types mirroring supabase/migrations/0001_phase0_schema.sql.
 *
 * Regenerate from the live project with the Supabase MCP `generate_typescript_types`
 * tool (or `supabase gen types typescript`) once the migration is applied; this
 * file is the Phase 0 stand-in so the app compiles before that step.
 */
export interface Database {
  public: {
    Tables: {
      workouts: {
        Row: {
          id: string;
          user_id: string;
          healthkit_uuid: string | null;
          workout_type: string | null;
          start_time: string;
          end_time: string;
          total_distance_m: number | null;
          total_energy_kcal: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          healthkit_uuid?: string | null;
          workout_type?: string | null;
          start_time: string;
          end_time: string;
          total_distance_m?: number | null;
          total_energy_kcal?: number | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['workouts']['Insert']>;
        Relationships: [];
      };
      song_segments: {
        Row: {
          id: string;
          workout_id: string;
          spotify_track_id: string;
          track_name: string | null;
          artist: string | null;
          played_full: boolean | null;
          segment_start: string;
          segment_end: string;
          workout_elapsed_sec_at_start: number | null;
          tempo_bpm: number | null;
          energy: number | null;
          valence: number | null;
          danceability: number | null;
          created_at: string;
        };
        Insert: Omit<
          Database['public']['Tables']['song_segments']['Row'],
          'id' | 'created_at'
        > & { id?: string; created_at?: string };
        Update: Partial<Database['public']['Tables']['song_segments']['Insert']>;
        Relationships: [];
      };
      segment_samples: {
        Row: {
          id: number;
          segment_id: string;
          offset_sec: number;
          heart_rate: number | null;
          speed_mps: number | null;
          cadence_spm: number | null;
        };
        Insert: Omit<Database['public']['Tables']['segment_samples']['Row'], 'id'> & {
          id?: number;
        };
        Update: Partial<Database['public']['Tables']['segment_samples']['Insert']>;
        Relationships: [];
      };
      tracks: {
        Row: {
          spotify_track_id: string;
          track_name: string | null;
          artist: string | null;
          tempo_bpm: number | null;
          energy: number | null;
          valence: number | null;
          danceability: number | null;
          exposure_count: number;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['tracks']['Row']> & {
          spotify_track_id: string;
        };
        Update: Partial<Database['public']['Tables']['tracks']['Insert']>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      increment_track_exposure: {
        Args: {
          p_track_id: string;
          p_track_name: string | null;
          p_artist: string | null;
          p_tempo_bpm: number | null;
          p_energy: number | null;
          p_valence: number | null;
          p_danceability: number | null;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
