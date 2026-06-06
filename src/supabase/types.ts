// Generated from the live CadenceTunes Supabase project (ref: wqyqpapecypaabozhkyn)
// via the Supabase `generate_typescript_types` tool. Regenerate after any schema
// change:  supabase gen types typescript --project-id wqyqpapecypaabozhkyn
//
// ONE HAND-EDIT: the codegen types `increment_track_exposure` args as non-null
// `number`, but the SQL signature accepts NULL (tempo/energy/valence/danceability
// are null in Phase 0). The nullable args below are marked `| null` so callers in
// repository.ts type-check. Re-apply this edit if you regenerate.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      segment_samples: {
        Row: {
          cadence_spm: number | null
          heart_rate: number | null
          id: number
          offset_sec: number
          segment_id: string
          speed_mps: number | null
        }
        Insert: {
          cadence_spm?: number | null
          heart_rate?: number | null
          id?: never
          offset_sec: number
          segment_id: string
          speed_mps?: number | null
        }
        Update: {
          cadence_spm?: number | null
          heart_rate?: number | null
          id?: never
          offset_sec?: number
          segment_id?: string
          speed_mps?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "segment_samples_segment_id_fkey"
            columns: ["segment_id"]
            isOneToOne: false
            referencedRelation: "song_segments"
            referencedColumns: ["id"]
          },
        ]
      }
      song_segments: {
        Row: {
          artist: string | null
          created_at: string
          danceability: number | null
          energy: number | null
          id: string
          played_full: boolean | null
          segment_end: string
          segment_start: string
          spotify_track_id: string
          tempo_bpm: number | null
          track_name: string | null
          valence: number | null
          workout_elapsed_sec_at_start: number | null
          workout_id: string
        }
        Insert: {
          artist?: string | null
          created_at?: string
          danceability?: number | null
          energy?: number | null
          id?: string
          played_full?: boolean | null
          segment_end: string
          segment_start: string
          spotify_track_id: string
          tempo_bpm?: number | null
          track_name?: string | null
          valence?: number | null
          workout_elapsed_sec_at_start?: number | null
          workout_id: string
        }
        Update: {
          artist?: string | null
          created_at?: string
          danceability?: number | null
          energy?: number | null
          id?: string
          played_full?: boolean | null
          segment_end?: string
          segment_start?: string
          spotify_track_id?: string
          tempo_bpm?: number | null
          track_name?: string | null
          valence?: number | null
          workout_elapsed_sec_at_start?: number | null
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "song_segments_workout_id_fkey"
            columns: ["workout_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["id"]
          },
        ]
      }
      tracks: {
        Row: {
          artist: string | null
          danceability: number | null
          energy: number | null
          exposure_count: number
          isrc: string | null
          spotify_track_id: string
          tempo_bpm: number | null
          track_name: string | null
          updated_at: string
          valence: number | null
        }
        Insert: {
          artist?: string | null
          danceability?: number | null
          energy?: number | null
          exposure_count?: number
          isrc?: string | null
          spotify_track_id: string
          tempo_bpm?: number | null
          track_name?: string | null
          updated_at?: string
          valence?: number | null
        }
        Update: {
          artist?: string | null
          danceability?: number | null
          energy?: number | null
          exposure_count?: number
          isrc?: string | null
          spotify_track_id?: string
          tempo_bpm?: number | null
          track_name?: string | null
          updated_at?: string
          valence?: number | null
        }
        Relationships: []
      }
      workouts: {
        Row: {
          created_at: string
          end_time: string
          healthkit_uuid: string | null
          id: string
          start_time: string
          total_distance_m: number | null
          total_energy_kcal: number | null
          user_id: string
          workout_type: string | null
        }
        Insert: {
          created_at?: string
          end_time: string
          healthkit_uuid?: string | null
          id?: string
          start_time: string
          total_distance_m?: number | null
          total_energy_kcal?: number | null
          user_id: string
          workout_type?: string | null
        }
        Update: {
          created_at?: string
          end_time?: string
          healthkit_uuid?: string | null
          id?: string
          start_time?: string
          total_distance_m?: number | null
          total_energy_kcal?: number | null
          user_id?: string
          workout_type?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      increment_track_exposure: {
        // Args hand-marked nullable to match the SQL signature (see header note).
        Args: {
          p_artist: string | null
          p_danceability: number | null
          p_energy: number | null
          p_isrc: string | null
          p_tempo_bpm: number | null
          p_track_id: string
          p_track_name: string | null
          p_valence: number | null
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
