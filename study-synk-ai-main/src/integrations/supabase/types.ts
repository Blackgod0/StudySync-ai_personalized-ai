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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      coding_recommendations: {
        Row: {
          created_at: string
          difficulty: string
          expires_at: string | null
          id: string
          is_completed: boolean | null
          is_dismissed: boolean | null
          reason: string
          recommendation_type: string
          topic: string
          user_id: string
        }
        Insert: {
          created_at?: string
          difficulty: string
          expires_at?: string | null
          id?: string
          is_completed?: boolean | null
          is_dismissed?: boolean | null
          reason: string
          recommendation_type: string
          topic: string
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty?: string
          expires_at?: string | null
          id?: string
          is_completed?: boolean | null
          is_dismissed?: boolean | null
          reason?: string
          recommendation_type?: string
          topic?: string
          user_id?: string
        }
        Relationships: []
      }
      coding_skills: {
        Row: {
          average_score: number
          average_time_seconds: number | null
          best_score: number
          created_at: string
          difficulty: string
          id: string
          language: string
          last_practiced_at: string | null
          mastery_level: string
          successful_attempts: number
          topic: string
          total_attempts: number
          updated_at: string
          user_id: string
        }
        Insert: {
          average_score?: number
          average_time_seconds?: number | null
          best_score?: number
          created_at?: string
          difficulty?: string
          id?: string
          language: string
          last_practiced_at?: string | null
          mastery_level?: string
          successful_attempts?: number
          topic: string
          total_attempts?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          average_score?: number
          average_time_seconds?: number | null
          best_score?: number
          created_at?: string
          difficulty?: string
          id?: string
          language?: string
          last_practiced_at?: string | null
          mastery_level?: string
          successful_attempts?: number
          topic?: string
          total_attempts?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      coding_submissions: {
        Row: {
          code: string
          created_at: string
          difficulty: string
          id: string
          language: string
          passed: boolean
          score: number
          space_complexity: string | null
          time_complexity: string | null
          title: string
          topics: string[] | null
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          difficulty: string
          id?: string
          language: string
          passed?: boolean
          score?: number
          space_complexity?: string | null
          time_complexity?: string | null
          title: string
          topics?: string[] | null
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          difficulty?: string
          id?: string
          language?: string
          passed?: boolean
          score?: number
          space_complexity?: string | null
          time_complexity?: string | null
          title?: string
          topics?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      custom_test_cases: {
        Row: {
          challenge_title: string
          created_at: string
          description: string | null
          expected_output: string
          id: string
          input: string
          user_id: string
        }
        Insert: {
          challenge_title: string
          created_at?: string
          description?: string | null
          expected_output: string
          id?: string
          input: string
          user_id: string
        }
        Update: {
          challenge_title?: string
          created_at?: string
          description?: string | null
          expected_output?: string
          id?: string
          input?: string
          user_id?: string
        }
        Relationships: []
      }
      plan_suggestions: {
        Row: {
          created_at: string
          details: Json | null
          id: string
          is_applied: boolean | null
          is_dismissed: boolean | null
          reason: string
          study_plan_id: string
          suggestion_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          details?: Json | null
          id?: string
          is_applied?: boolean | null
          is_dismissed?: boolean | null
          reason: string
          study_plan_id: string
          suggestion_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: Json | null
          id?: string
          is_applied?: boolean | null
          is_dismissed?: boolean | null
          reason?: string
          study_plan_id?: string
          suggestion_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_suggestions_study_plan_id_fkey"
            columns: ["study_plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          browser_reminder_enabled: boolean | null
          created_at: string
          display_name: string | null
          email_reminder_enabled: boolean | null
          id: string
          learning_style: string | null
          reminder_minutes_before: number | null
          updated_at: string
          user_id: string
          weekly_hours_goal: number | null
        }
        Insert: {
          avatar_url?: string | null
          browser_reminder_enabled?: boolean | null
          created_at?: string
          display_name?: string | null
          email_reminder_enabled?: boolean | null
          id?: string
          learning_style?: string | null
          reminder_minutes_before?: number | null
          updated_at?: string
          user_id: string
          weekly_hours_goal?: number | null
        }
        Update: {
          avatar_url?: string | null
          browser_reminder_enabled?: boolean | null
          created_at?: string
          display_name?: string | null
          email_reminder_enabled?: boolean | null
          id?: string
          learning_style?: string | null
          reminder_minutes_before?: number | null
          updated_at?: string
          user_id?: string
          weekly_hours_goal?: number | null
        }
        Relationships: []
      }
      study_plans: {
        Row: {
          attention_span: number | null
          challenges: string | null
          created_at: string
          current_level: string
          daily_hours: number | null
          end_date: string | null
          exam_date: string | null
          goal_type: string | null
          id: string
          learning_style: string
          preferred_language: string | null
          revision_frequency: string | null
          start_date: string | null
          status: string | null
          subject: string
          target_goal: string
          updated_at: string
          user_id: string
          weak_topics: string[] | null
          weekly_hours: number
        }
        Insert: {
          attention_span?: number | null
          challenges?: string | null
          created_at?: string
          current_level: string
          daily_hours?: number | null
          end_date?: string | null
          exam_date?: string | null
          goal_type?: string | null
          id?: string
          learning_style: string
          preferred_language?: string | null
          revision_frequency?: string | null
          start_date?: string | null
          status?: string | null
          subject: string
          target_goal: string
          updated_at?: string
          user_id: string
          weak_topics?: string[] | null
          weekly_hours: number
        }
        Update: {
          attention_span?: number | null
          challenges?: string | null
          created_at?: string
          current_level?: string
          daily_hours?: number | null
          end_date?: string | null
          exam_date?: string | null
          goal_type?: string | null
          id?: string
          learning_style?: string
          preferred_language?: string | null
          revision_frequency?: string | null
          start_date?: string | null
          status?: string | null
          subject?: string
          target_goal?: string
          updated_at?: string
          user_id?: string
          weak_topics?: string[] | null
          weekly_hours?: number
        }
        Relationships: []
      }
      study_progress: {
        Row: {
          created_at: string
          date: string
          hours_studied: number | null
          id: string
          notes: string | null
          study_plan_id: string | null
          topics_completed: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          date?: string
          hours_studied?: number | null
          id?: string
          notes?: string | null
          study_plan_id?: string | null
          topics_completed?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          hours_studied?: number | null
          id?: string
          notes?: string | null
          study_plan_id?: string | null
          topics_completed?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_progress_study_plan_id_fkey"
            columns: ["study_plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      study_schedules: {
        Row: {
          created_at: string
          day_date: string
          day_number: number
          description: string | null
          duration_minutes: number
          id: string
          is_completed: boolean | null
          priority_weight: number | null
          reminder_sent: boolean | null
          reminder_time: string | null
          resource_links: Json | null
          segment_type: string | null
          study_plan_id: string
          topic: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          day_date: string
          day_number: number
          description?: string | null
          duration_minutes: number
          id?: string
          is_completed?: boolean | null
          priority_weight?: number | null
          reminder_sent?: boolean | null
          reminder_time?: string | null
          resource_links?: Json | null
          segment_type?: string | null
          study_plan_id: string
          topic: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day_date?: string
          day_number?: number
          description?: string | null
          duration_minutes?: number
          id?: string
          is_completed?: boolean | null
          priority_weight?: number | null
          reminder_sent?: boolean | null
          reminder_time?: string | null
          resource_links?: Json | null
          segment_type?: string | null
          study_plan_id?: string
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_schedules_study_plan_id_fkey"
            columns: ["study_plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      test_results: {
        Row: {
          correct_answers: number
          created_at: string
          difficulty: string
          id: string
          study_plan_id: string | null
          time_taken_seconds: number | null
          topic: string
          total_questions: number
          user_id: string
        }
        Insert: {
          correct_answers: number
          created_at?: string
          difficulty: string
          id?: string
          study_plan_id?: string | null
          time_taken_seconds?: number | null
          topic: string
          total_questions: number
          user_id: string
        }
        Update: {
          correct_answers?: number
          created_at?: string
          difficulty?: string
          id?: string
          study_plan_id?: string | null
          time_taken_seconds?: number | null
          topic?: string
          total_questions?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_results_study_plan_id_fkey"
            columns: ["study_plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      todos: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          due_date: string
          due_time: string | null
          id: string
          is_completed: boolean | null
          priority: string | null
          reminder_time: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          due_date: string
          due_time?: string | null
          id?: string
          is_completed?: boolean | null
          priority?: string | null
          reminder_time?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          due_date?: string
          due_time?: string | null
          id?: string
          is_completed?: boolean | null
          priority?: string | null
          reminder_time?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
