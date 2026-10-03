export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      car_suggestions: {
        Row: {
          created_at: string
          id: string
          manufacturer: string
          model: string
          notes: string | null
          status: string
          trim: string | null
          user_id: string
          year: number | null
        }
        Insert: {
          created_at?: string
          id?: string
          manufacturer: string
          model: string
          notes?: string | null
          status?: string
          trim?: string | null
          user_id: string
          year?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          manufacturer?: string
          model?: string
          notes?: string | null
          status?: string
          trim?: string | null
          user_id?: string
          year?: number | null
        }
        Relationships: []
      }
      cars: {
        Row: {
          created_at: string
          generation: string | null
          id: string
          manufacturer_id: string
          model: string
          trim: string | null
          updated_at: string
          year: number
        }
        Insert: {
          created_at?: string
          generation?: string | null
          id?: string
          manufacturer_id: string
          model: string
          trim?: string | null
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          generation?: string | null
          id?: string
          manufacturer_id?: string
          model?: string
          trim?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "cars_manufacturer_id_fkey"
            columns: ["manufacturer_id"]
            isOneToOne: false
            referencedRelation: "manufacturers"
            referencedColumns: ["id"]
          },
        ]
      }
      drives: {
        Row: {
          car_id: string
          comfort: number
          created_at: string
          date_driven: string
          fuel_economy: number
          handling: number
          id: string
          looks: number
          ownership_status: string
          photo_path: string | null
          power: number
          review: string | null
          sound: number
          updated_at: string
          user_id: string
        }
        Insert: {
          car_id: string
          comfort: number
          created_at?: string
          date_driven: string
          fuel_economy: number
          handling: number
          id?: string
          looks: number
          ownership_status: string
          photo_path?: string | null
          power: number
          review?: string | null
          sound: number
          updated_at?: string
          user_id: string
        }
        Update: {
          car_id?: string
          comfort?: number
          created_at?: string
          date_driven?: string
          fuel_economy?: number
          handling?: number
          id?: string
          looks?: number
          ownership_status?: string
          photo_path?: string | null
          power?: number
          review?: string | null
          sound?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "drives_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          requester_id: string
          state: string
          user_high: string
          user_low: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          requester_id: string
          state?: string
          user_high: string
          user_low: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          requester_id?: string
          state?: string
          user_high?: string
          user_low?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "friendships_user_high_fkey"
            columns: ["user_high"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "friendships_user_low_fkey"
            columns: ["user_low"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      manufacturers: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      profile_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "profile_follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          favorite_daily_id: string | null
          favorite_fun_id: string | null
          is_admin: boolean
          journal_visibility: string
          updated_at: string
          user_id: string
          username: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          favorite_daily_id?: string | null
          favorite_fun_id?: string | null
          is_admin?: boolean
          journal_visibility?: string
          updated_at?: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          favorite_daily_id?: string | null
          favorite_fun_id?: string | null
          is_admin?: boolean
          journal_visibility?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_favorite_daily_id_fkey"
            columns: ["favorite_daily_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_favorite_fun_id_fkey"
            columns: ["favorite_fun_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_friendship: {
        Args: { p_user_id: string }
        Returns: {
          accepted_at: string | null
          created_at: string
          id: string
          requester_id: string
          state: string
          user_high: string
          user_low: string
        }[]
        SetofOptions: {
          from: "*"
          to: "friendships"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cancel_friendship: { Args: { p_user_id: string }; Returns: undefined }
      community_drive_page: {
        Args: {
          p_before_created?: string
          p_before_id?: string
          p_limit?: number
        }
        Returns: {
          car_id: string
          comfort: number
          created_at: string
          date_driven: string
          fuel_economy: number
          handling: number
          id: string
          looks: number
          ownership_status: string
          photo_path: string | null
          power: number
          review: string | null
          sound: number
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "drives"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      connection_directory: {
        Args: { p_after_id?: string; p_limit?: number; p_mode: string }
        Returns: {
          can_view_journal: boolean
          display_name: string
          following: boolean
          journal_visibility: string
          relationship_state: string
          user_id: string
          username: string
        }[]
      }
      decline_friendship: { Args: { p_user_id: string }; Returns: undefined }
      driver_directory: {
        Args: { p_limit?: number; p_search?: string; p_user_ids?: string[] }
        Returns: {
          can_view_journal: boolean
          display_name: string
          journal_visibility: string
          user_id: string
          username: string
        }[]
      }
      family_drive_page: {
        Args: {
          p_before_created?: string
          p_before_id?: string
          p_limit?: number
        }
        Returns: {
          car_id: string
          comfort: number
          created_at: string
          date_driven: string
          fuel_economy: number
          handling: number
          id: string
          looks: number
          ownership_status: string
          photo_path: string | null
          power: number
          review: string | null
          sound: number
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "drives"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      following_drive_page: {
        Args: {
          p_before_created?: string
          p_before_id?: string
          p_limit?: number
        }
        Returns: {
          car_id: string
          comfort: number
          created_at: string
          date_driven: string
          fuel_economy: number
          handling: number
          id: string
          looks: number
          ownership_status: string
          photo_path: string | null
          power: number
          review: string | null
          sound: number
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "drives"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      incoming_request_count: { Args: never; Returns: number }
      profile_drive_page: {
        Args: {
          p_before_created?: string
          p_before_date?: string
          p_before_id?: string
          p_limit?: number
          p_search?: string
          p_user_id: string
          p_year?: number
        }
        Returns: {
          car_id: string
          comfort: number
          created_at: string
          date_driven: string
          fuel_economy: number
          handling: number
          id: string
          looks: number
          ownership_status: string
          photo_path: string | null
          power: number
          review: string | null
          sound: number
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "drives"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      profile_drive_stats: {
        Args: { p_user_id: string }
        Returns: {
          average_rpm: number
          cars_driven: number
          total_drives: number
        }[]
      }
      public_car_drive_page: {
        Args: {
          p_before_created?: string
          p_before_date?: string
          p_before_id?: string
          p_car_id: string
          p_limit?: number
        }
        Returns: {
          car_id: string
          comfort: number
          created_at: string
          date_driven: string
          fuel_economy: number
          handling: number
          id: string
          looks: number
          ownership_status: string
          photo_path: string | null
          power: number
          review: string | null
          sound: number
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "drives"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      public_car_stats: {
        Args: { p_car_id: string }
        Returns: {
          average_rpm: number
          drivers: number
          total_drives: number
        }[]
      }
      remove_friendship: { Args: { p_user_id: string }; Returns: undefined }
      request_friendship: {
        Args: { p_user_id: string }
        Returns: {
          accepted_at: string | null
          created_at: string
          id: string
          requester_id: string
          state: string
          user_high: string
          user_low: string
        }[]
        SetofOptions: {
          from: "*"
          to: "friendships"
          isOneToOne: false
          isSetofReturn: true
        }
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
