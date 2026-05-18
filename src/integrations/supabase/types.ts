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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      ai_assistant_logs: {
        Row: {
          created_at: string | null
          id: string
          messages: Json | null
          outcome: string | null
          profile_id: string | null
          session_id: string
          submitted_request_id: string | null
          total_messages: number | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          messages?: Json | null
          outcome?: string | null
          profile_id?: string | null
          session_id: string
          submitted_request_id?: string | null
          total_messages?: number | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          messages?: Json | null
          outcome?: string | null
          profile_id?: string | null
          session_id?: string
          submitted_request_id?: string | null
          total_messages?: number | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_assistant_logs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_assistant_logs_submitted_request_id_fkey"
            columns: ["submitted_request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_assistant_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          author_id: string | null
          body: string
          created_at: string | null
          id: string
          is_active: boolean | null
          show_from: string | null
          show_until: string | null
          title: string
          type: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          show_from?: string | null
          show_until?: string | null
          title: string
          type?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          show_from?: string | null
          show_until?: string | null
          title?: string
          type?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_chain_steps: {
        Row: {
          approver_profile_id: string | null
          approver_type: string | null
          approver_workspace_role: string | null
          chain_id: string
          created_at: string | null
          id: string
          step_name: string | null
          step_number: number
        }
        Insert: {
          approver_profile_id?: string | null
          approver_type?: string | null
          approver_workspace_role?: string | null
          chain_id: string
          created_at?: string | null
          id?: string
          step_name?: string | null
          step_number: number
        }
        Update: {
          approver_profile_id?: string | null
          approver_type?: string | null
          approver_workspace_role?: string | null
          chain_id?: string
          created_at?: string | null
          id?: string
          step_name?: string | null
          step_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_chain_steps_approver_profile_id_fkey"
            columns: ["approver_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_chain_steps_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "approval_chains"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_chains: {
        Row: {
          approval_mode: string | null
          created_at: string | null
          description: string | null
          id: string
          name: string
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          approval_mode?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          approval_mode?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_chains_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_instances: {
        Row: {
          approver_id: string
          chain_id: string
          comments: string | null
          created_at: string | null
          decided_at: string | null
          id: string
          notified_at: string | null
          request_id: string
          status: string | null
          step_name: string | null
          step_number: number
        }
        Insert: {
          approver_id: string
          chain_id: string
          comments?: string | null
          created_at?: string | null
          decided_at?: string | null
          id?: string
          notified_at?: string | null
          request_id: string
          status?: string | null
          step_name?: string | null
          step_number: number
        }
        Update: {
          approver_id?: string
          chain_id?: string
          comments?: string | null
          created_at?: string | null
          decided_at?: string | null
          id?: string
          notified_at?: string | null
          request_id?: string
          status?: string | null
          step_name?: string | null
          step_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_instances_approver_id_fkey"
            columns: ["approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_instances_chain_id_fkey"
            columns: ["chain_id"]
            isOneToOne: false
            referencedRelation: "approval_chains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_instances_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_types: {
        Row: {
          created_at: string | null
          icon: string | null
          id: string
          is_active: boolean | null
          name: string
        }
        Insert: {
          created_at?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          created_at?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      assets: {
        Row: {
          asset_tag: string | null
          asset_type_id: string | null
          assigned_to_id: string | null
          cost_centre: string | null
          cpu: string | null
          created_at: string | null
          custom_fields: Json | null
          id: string
          ip_address: unknown
          location_id: string | null
          mac_address: string | null
          make: string | null
          model: string | null
          name: string
          notes: string | null
          operating_system: string | null
          org_department_id: string | null
          os_version: string | null
          purchase_cost: number | null
          purchase_date: string | null
          ram: string | null
          serial_number: string | null
          status: string | null
          updated_at: string | null
          vendor: string | null
          warranty_expiry: string | null
        }
        Insert: {
          asset_tag?: string | null
          asset_type_id?: string | null
          assigned_to_id?: string | null
          cost_centre?: string | null
          cpu?: string | null
          created_at?: string | null
          custom_fields?: Json | null
          id?: string
          ip_address?: unknown
          location_id?: string | null
          mac_address?: string | null
          make?: string | null
          model?: string | null
          name: string
          notes?: string | null
          operating_system?: string | null
          org_department_id?: string | null
          os_version?: string | null
          purchase_cost?: number | null
          purchase_date?: string | null
          ram?: string | null
          serial_number?: string | null
          status?: string | null
          updated_at?: string | null
          vendor?: string | null
          warranty_expiry?: string | null
        }
        Update: {
          asset_tag?: string | null
          asset_type_id?: string | null
          assigned_to_id?: string | null
          cost_centre?: string | null
          cpu?: string | null
          created_at?: string | null
          custom_fields?: Json | null
          id?: string
          ip_address?: unknown
          location_id?: string | null
          mac_address?: string | null
          make?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          operating_system?: string | null
          org_department_id?: string | null
          os_version?: string | null
          purchase_cost?: number | null
          purchase_date?: string | null
          ram?: string | null
          serial_number?: string | null
          status?: string | null
          updated_at?: string | null
          vendor?: string | null
          warranty_expiry?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assets_asset_type_id_fkey"
            columns: ["asset_type_id"]
            isOneToOne: false
            referencedRelation: "asset_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_org_department_id_fkey"
            columns: ["org_department_id"]
            isOneToOne: false
            referencedRelation: "org_departments"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_rules: {
        Row: {
          actions: Json | null
          conditions: Json | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          sort_order: number | null
          trigger_event: string | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          actions?: Json | null
          conditions?: Json | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          sort_order?: number | null
          trigger_event?: string | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          actions?: Json | null
          conditions?: Json | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          sort_order?: number | null
          trigger_event?: string | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_rules_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      canned_responses: {
        Row: {
          body: string
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          name: string
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          body: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          body?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "canned_responses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "canned_responses_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogue_groups: {
        Row: {
          colour: string | null
          created_at: string | null
          description: string | null
          icon: string | null
          id: string
          is_active: boolean | null
          is_visible_to_staff: boolean | null
          name: string
          sort_order: number | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          colour?: string | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          is_visible_to_staff?: boolean | null
          name: string
          sort_order?: number | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          colour?: string | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          is_visible_to_staff?: boolean | null
          name?: string
          sort_order?: number | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogue_groups_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogue_services: {
        Row: {
          approval_chain_id: string | null
          created_at: string | null
          default_assigned_team_id: string | null
          default_priority: string | null
          description: string | null
          form_schema_id: string | null
          group_id: string
          icon: string | null
          id: string
          is_active: boolean | null
          is_visible_to_staff: boolean | null
          name: string
          requires_approval: boolean | null
          restricted_to_departments: string[] | null
          restricted_to_locations: string[] | null
          short_description: string | null
          sla_policy_id: string | null
          sort_order: number | null
          updated_at: string | null
          workflow_id: string | null
          workspace_id: string
        }
        Insert: {
          approval_chain_id?: string | null
          created_at?: string | null
          default_assigned_team_id?: string | null
          default_priority?: string | null
          description?: string | null
          form_schema_id?: string | null
          group_id: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          is_visible_to_staff?: boolean | null
          name: string
          requires_approval?: boolean | null
          restricted_to_departments?: string[] | null
          restricted_to_locations?: string[] | null
          short_description?: string | null
          sla_policy_id?: string | null
          sort_order?: number | null
          updated_at?: string | null
          workflow_id?: string | null
          workspace_id: string
        }
        Update: {
          approval_chain_id?: string | null
          created_at?: string | null
          default_assigned_team_id?: string | null
          default_priority?: string | null
          description?: string | null
          form_schema_id?: string | null
          group_id?: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          is_visible_to_staff?: boolean | null
          name?: string
          requires_approval?: boolean | null
          restricted_to_departments?: string[] | null
          restricted_to_locations?: string[] | null
          short_description?: string | null
          sla_policy_id?: string | null
          sort_order?: number | null
          updated_at?: string | null
          workflow_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogue_services_approval_chain_id_fkey"
            columns: ["approval_chain_id"]
            isOneToOne: false
            referencedRelation: "approval_chains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogue_services_default_assigned_team_id_fkey"
            columns: ["default_assigned_team_id"]
            isOneToOne: false
            referencedRelation: "workspace_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogue_services_form_schema_id_fkey"
            columns: ["form_schema_id"]
            isOneToOne: false
            referencedRelation: "form_schemas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogue_services_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "catalogue_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogue_services_sla_policy_id_fkey"
            columns: ["sla_policy_id"]
            isOneToOne: false
            referencedRelation: "sla_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogue_services_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "request_workflows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "catalogue_services_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      deflection_events: {
        Row: {
          ai_response_shown: boolean | null
          article_id_clicked: string | null
          articles_shown: string[] | null
          created_at: string | null
          diagnostic_tree_id: string | null
          entry_point: string
          id: string
          outcome: string | null
          profile_id: string | null
          self_service_shown: boolean | null
          session_id: string
          submitted_request_id: string | null
          time_spent_seconds: number | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          ai_response_shown?: boolean | null
          article_id_clicked?: string | null
          articles_shown?: string[] | null
          created_at?: string | null
          diagnostic_tree_id?: string | null
          entry_point: string
          id?: string
          outcome?: string | null
          profile_id?: string | null
          self_service_shown?: boolean | null
          session_id: string
          submitted_request_id?: string | null
          time_spent_seconds?: number | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          ai_response_shown?: boolean | null
          article_id_clicked?: string | null
          articles_shown?: string[] | null
          created_at?: string | null
          diagnostic_tree_id?: string | null
          entry_point?: string
          id?: string
          outcome?: string | null
          profile_id?: string | null
          self_service_shown?: boolean | null
          session_id?: string
          submitted_request_id?: string | null
          time_spent_seconds?: number | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deflection_events_article_id_clicked_fkey"
            columns: ["article_id_clicked"]
            isOneToOne: false
            referencedRelation: "kb_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deflection_events_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deflection_events_submitted_request_id_fkey"
            columns: ["submitted_request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deflection_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      diagnostic_nodes: {
        Row: {
          body: string | null
          created_at: string | null
          id: string
          kb_article_id: string | null
          node_key: string
          node_type: string | null
          options: Json | null
          prefill_description: string | null
          prefill_title: string | null
          sort_order: number | null
          title: string
          tree_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string | null
          id?: string
          kb_article_id?: string | null
          node_key: string
          node_type?: string | null
          options?: Json | null
          prefill_description?: string | null
          prefill_title?: string | null
          sort_order?: number | null
          title: string
          tree_id: string
        }
        Update: {
          body?: string | null
          created_at?: string | null
          id?: string
          kb_article_id?: string | null
          node_key?: string
          node_type?: string | null
          options?: Json | null
          prefill_description?: string | null
          prefill_title?: string | null
          sort_order?: number | null
          title?: string
          tree_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "diagnostic_nodes_kb_article_id_fkey"
            columns: ["kb_article_id"]
            isOneToOne: false
            referencedRelation: "kb_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diagnostic_nodes_tree_id_fkey"
            columns: ["tree_id"]
            isOneToOne: false
            referencedRelation: "diagnostic_trees"
            referencedColumns: ["id"]
          },
        ]
      }
      diagnostic_trees: {
        Row: {
          catalogue_service_ids: string[] | null
          created_at: string | null
          description: string | null
          icon: string | null
          id: string
          is_active: boolean | null
          name: string
          slug: string
          total_deflections: number | null
          total_starts: number | null
          trigger_keywords: string[] | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          catalogue_service_ids?: string[] | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          slug: string
          total_deflections?: number | null
          total_starts?: number | null
          trigger_keywords?: string[] | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          catalogue_service_ids?: string[] | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          slug?: string
          total_deflections?: number | null
          total_starts?: number | null
          trigger_keywords?: string[] | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "diagnostic_trees_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      form_fields: {
        Row: {
          conditional_logic: Json | null
          created_at: string | null
          field_key: string
          field_type: string
          help_text: string | null
          id: string
          is_required: boolean | null
          is_visible_to_requester: boolean | null
          label: string
          options: Json | null
          placeholder: string | null
          schema_id: string
          sort_order: number | null
          validation_rules: Json | null
        }
        Insert: {
          conditional_logic?: Json | null
          created_at?: string | null
          field_key: string
          field_type: string
          help_text?: string | null
          id?: string
          is_required?: boolean | null
          is_visible_to_requester?: boolean | null
          label: string
          options?: Json | null
          placeholder?: string | null
          schema_id: string
          sort_order?: number | null
          validation_rules?: Json | null
        }
        Update: {
          conditional_logic?: Json | null
          created_at?: string | null
          field_key?: string
          field_type?: string
          help_text?: string | null
          id?: string
          is_required?: boolean | null
          is_visible_to_requester?: boolean | null
          label?: string
          options?: Json | null
          placeholder?: string | null
          schema_id?: string
          sort_order?: number | null
          validation_rules?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "form_fields_schema_id_fkey"
            columns: ["schema_id"]
            isOneToOne: false
            referencedRelation: "form_schemas"
            referencedColumns: ["id"]
          },
        ]
      }
      form_schemas: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          name: string
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_schemas_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      help_articles: {
        Row: {
          audience: string[] | null
          content: string
          created_at: string | null
          helpful_count: number | null
          id: string
          is_featured: boolean | null
          is_published: boolean | null
          last_reviewed_at: string | null
          not_helpful_count: number | null
          related_article_ids: string[] | null
          reviewed_by: string | null
          section_id: string | null
          slug: string
          sort_order: number | null
          summary: string | null
          tags: string[] | null
          title: string
          updated_at: string | null
          video_thumbnail_url: string | null
          video_url: string | null
          views: number | null
        }
        Insert: {
          audience?: string[] | null
          content: string
          created_at?: string | null
          helpful_count?: number | null
          id?: string
          is_featured?: boolean | null
          is_published?: boolean | null
          last_reviewed_at?: string | null
          not_helpful_count?: number | null
          related_article_ids?: string[] | null
          reviewed_by?: string | null
          section_id?: string | null
          slug: string
          sort_order?: number | null
          summary?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string | null
          video_thumbnail_url?: string | null
          video_url?: string | null
          views?: number | null
        }
        Update: {
          audience?: string[] | null
          content?: string
          created_at?: string | null
          helpful_count?: number | null
          id?: string
          is_featured?: boolean | null
          is_published?: boolean | null
          last_reviewed_at?: string | null
          not_helpful_count?: number | null
          related_article_ids?: string[] | null
          reviewed_by?: string | null
          section_id?: string | null
          slug?: string
          sort_order?: number | null
          summary?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string | null
          video_thumbnail_url?: string | null
          video_url?: string | null
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "help_articles_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "help_articles_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "help_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      help_search_log: {
        Row: {
          clicked_article_id: string | null
          created_at: string | null
          id: string
          profile_id: string | null
          query: string
          results_count: number | null
        }
        Insert: {
          clicked_article_id?: string | null
          created_at?: string | null
          id?: string
          profile_id?: string | null
          query: string
          results_count?: number | null
        }
        Update: {
          clicked_article_id?: string | null
          created_at?: string | null
          id?: string
          profile_id?: string | null
          query?: string
          results_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "help_search_log_clicked_article_id_fkey"
            columns: ["clicked_article_id"]
            isOneToOne: false
            referencedRelation: "help_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "help_search_log_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      help_sections: {
        Row: {
          audience: string[] | null
          colour: string | null
          created_at: string | null
          description: string | null
          icon: string | null
          id: string
          is_published: boolean | null
          slug: string
          sort_order: number | null
          title: string
          updated_at: string | null
        }
        Insert: {
          audience?: string[] | null
          colour?: string | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_published?: boolean | null
          slug: string
          sort_order?: number | null
          title: string
          updated_at?: string | null
        }
        Update: {
          audience?: string[] | null
          colour?: string | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_published?: boolean | null
          slug?: string
          sort_order?: number | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      help_tooltips: {
        Row: {
          body: string
          created_at: string | null
          id: string
          is_active: boolean | null
          linked_article_id: string | null
          page_key: string
          title: string
          updated_at: string | null
        }
        Insert: {
          body: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          linked_article_id?: string | null
          page_key: string
          title: string
          updated_at?: string | null
        }
        Update: {
          body?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          linked_article_id?: string | null
          page_key?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "help_tooltips_linked_article_id_fkey"
            columns: ["linked_article_id"]
            isOneToOne: false
            referencedRelation: "help_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      import_row_log: {
        Row: {
          created_at: string | null
          id: string
          message: string | null
          outcome: string | null
          request_id: string | null
          row_number: number | null
          run_id: string
          source_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          message?: string | null
          outcome?: string | null
          request_id?: string | null
          row_number?: number | null
          run_id: string
          source_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string | null
          outcome?: string | null
          request_id?: string | null
          row_number?: number | null
          run_id?: string
          source_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_row_log_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_row_log_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "import_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      import_runs: {
        Row: {
          completed_at: string | null
          created_at: string | null
          errors: number | null
          filename: string | null
          id: string
          imported: number | null
          imported_by: string
          notes: string | null
          skipped: number | null
          source_system: string | null
          started_at: string | null
          status: string | null
          total_rows: number | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          errors?: number | null
          filename?: string | null
          id?: string
          imported?: number | null
          imported_by: string
          notes?: string | null
          skipped?: number | null
          source_system?: string | null
          started_at?: string | null
          status?: string | null
          total_rows?: number | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          errors?: number | null
          filename?: string | null
          id?: string
          imported?: number | null
          imported_by?: string
          notes?: string | null
          skipped?: number | null
          source_system?: string | null
          started_at?: string | null
          status?: string | null
          total_rows?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "import_runs_imported_by_fkey"
            columns: ["imported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      itil_change_approvals: {
        Row: {
          approver_id: string
          change_id: string
          comments: string | null
          created_at: string | null
          decided_at: string | null
          id: string
          status: string | null
        }
        Insert: {
          approver_id: string
          change_id: string
          comments?: string | null
          created_at?: string | null
          decided_at?: string | null
          id?: string
          status?: string | null
        }
        Update: {
          approver_id?: string
          change_id?: string
          comments?: string | null
          created_at?: string | null
          decided_at?: string | null
          id?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "itil_change_approvals_approver_id_fkey"
            columns: ["approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_change_approvals_change_id_fkey"
            columns: ["change_id"]
            isOneToOne: false
            referencedRelation: "itil_changes"
            referencedColumns: ["id"]
          },
        ]
      }
      itil_change_notes: {
        Row: {
          author_id: string
          body: string
          change_id: string
          created_at: string | null
          id: string
          updated_at: string | null
        }
        Insert: {
          author_id: string
          body: string
          change_id: string
          created_at?: string | null
          id?: string
          updated_at?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          change_id?: string
          created_at?: string | null
          id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "itil_change_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_change_notes_change_id_fkey"
            columns: ["change_id"]
            isOneToOne: false
            referencedRelation: "itil_changes"
            referencedColumns: ["id"]
          },
        ]
      }
      itil_changes: {
        Row: {
          actual_end: string | null
          actual_start: string | null
          assigned_to_id: string | null
          business_justification: string | null
          change_number: string
          closure_notes: string | null
          created_at: string | null
          description: string
          id: string
          impact_assessment: string | null
          implementation_plan: string | null
          is_scheduled: boolean | null
          planned_end: string | null
          planned_start: string | null
          priority: string | null
          request_id: string | null
          requester_id: string
          risk_assessment: string | null
          risk_level: string | null
          rollback_plan: string | null
          schedule_id: string | null
          scheduled_for: string | null
          status: string | null
          test_plan: string | null
          title: string
          type: string | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          actual_end?: string | null
          actual_start?: string | null
          assigned_to_id?: string | null
          business_justification?: string | null
          change_number: string
          closure_notes?: string | null
          created_at?: string | null
          description: string
          id?: string
          impact_assessment?: string | null
          implementation_plan?: string | null
          is_scheduled?: boolean | null
          planned_end?: string | null
          planned_start?: string | null
          priority?: string | null
          request_id?: string | null
          requester_id: string
          risk_assessment?: string | null
          risk_level?: string | null
          rollback_plan?: string | null
          schedule_id?: string | null
          scheduled_for?: string | null
          status?: string | null
          test_plan?: string | null
          title: string
          type?: string | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          actual_end?: string | null
          actual_start?: string | null
          assigned_to_id?: string | null
          business_justification?: string | null
          change_number?: string
          closure_notes?: string | null
          created_at?: string | null
          description?: string
          id?: string
          impact_assessment?: string | null
          implementation_plan?: string | null
          is_scheduled?: boolean | null
          planned_end?: string | null
          planned_start?: string | null
          priority?: string | null
          request_id?: string | null
          requester_id?: string
          risk_assessment?: string | null
          risk_level?: string | null
          rollback_plan?: string | null
          schedule_id?: string | null
          scheduled_for?: string | null
          status?: string | null
          test_plan?: string | null
          title?: string
          type?: string | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "itil_changes_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_changes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_changes_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_changes_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "scheduled_template_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_changes_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      itil_problem_notes: {
        Row: {
          author_id: string
          body: string
          created_at: string | null
          id: string
          problem_id: string
          updated_at: string | null
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string | null
          id?: string
          problem_id: string
          updated_at?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string | null
          id?: string
          problem_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "itil_problem_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_problem_notes_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "itil_problems"
            referencedColumns: ["id"]
          },
        ]
      }
      itil_problem_requests: {
        Row: {
          created_at: string | null
          problem_id: string
          request_id: string
        }
        Insert: {
          created_at?: string | null
          problem_id: string
          request_id: string
        }
        Update: {
          created_at?: string | null
          problem_id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "itil_problem_requests_problem_id_fkey"
            columns: ["problem_id"]
            isOneToOne: false
            referencedRelation: "itil_problems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_problem_requests_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      itil_problems: {
        Row: {
          assigned_team_id: string | null
          assigned_to_id: string | null
          created_at: string | null
          description: string
          id: string
          is_known_error: boolean | null
          permanent_fix: string | null
          priority: string | null
          problem_number: string
          resolved_at: string | null
          root_cause: string | null
          status: string | null
          title: string
          updated_at: string | null
          workaround: string | null
          workspace_id: string
        }
        Insert: {
          assigned_team_id?: string | null
          assigned_to_id?: string | null
          created_at?: string | null
          description: string
          id?: string
          is_known_error?: boolean | null
          permanent_fix?: string | null
          priority?: string | null
          problem_number: string
          resolved_at?: string | null
          root_cause?: string | null
          status?: string | null
          title: string
          updated_at?: string | null
          workaround?: string | null
          workspace_id: string
        }
        Update: {
          assigned_team_id?: string | null
          assigned_to_id?: string | null
          created_at?: string | null
          description?: string
          id?: string
          is_known_error?: boolean | null
          permanent_fix?: string | null
          priority?: string | null
          problem_number?: string
          resolved_at?: string | null
          root_cause?: string | null
          status?: string | null
          title?: string
          updated_at?: string | null
          workaround?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "itil_problems_assigned_team_id_fkey"
            columns: ["assigned_team_id"]
            isOneToOne: false
            referencedRelation: "workspace_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_problems_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itil_problems_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_articles: {
        Row: {
          author_id: string | null
          category_id: string | null
          content: string
          created_at: string | null
          deflection_count: number | null
          helpful_count: number | null
          id: string
          not_helpful_count: number | null
          published_at: string | null
          shown_in_deflection_count: number | null
          slug: string | null
          status: string | null
          summary: string | null
          tags: string[] | null
          title: string
          updated_at: string | null
          views: number | null
          visibility: string | null
          workspace_id: string | null
        }
        Insert: {
          author_id?: string | null
          category_id?: string | null
          content: string
          created_at?: string | null
          deflection_count?: number | null
          helpful_count?: number | null
          id?: string
          not_helpful_count?: number | null
          published_at?: string | null
          shown_in_deflection_count?: number | null
          slug?: string | null
          status?: string | null
          summary?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string | null
          views?: number | null
          visibility?: string | null
          workspace_id?: string | null
        }
        Update: {
          author_id?: string | null
          category_id?: string | null
          content?: string
          created_at?: string | null
          deflection_count?: number | null
          helpful_count?: number | null
          id?: string
          not_helpful_count?: number | null
          published_at?: string | null
          shown_in_deflection_count?: number | null
          slug?: string | null
          status?: string | null
          summary?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string | null
          views?: number | null
          visibility?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kb_articles_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_articles_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "kb_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_articles_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      kb_categories: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          parent_id: string | null
          sort_order: number | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          parent_id?: string | null
          sort_order?: number | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          parent_id?: string | null
          sort_order?: number | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kb_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "kb_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kb_categories_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_email_routing: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          matter_id: string
          subject_pattern: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          matter_id: string
          subject_pattern: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          matter_id?: string
          subject_pattern?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_email_routing_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "legal_matters"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_matter_access: {
        Row: {
          access_type: string
          can_add_notes: boolean | null
          can_view_documents: boolean | null
          can_view_privileged: boolean | null
          external_email: string | null
          external_name: string | null
          external_token: string | null
          external_token_expires_at: string | null
          granted_at: string | null
          granted_by: string | null
          id: string
          matter_id: string
          profile_id: string | null
        }
        Insert: {
          access_type: string
          can_add_notes?: boolean | null
          can_view_documents?: boolean | null
          can_view_privileged?: boolean | null
          external_email?: string | null
          external_name?: string | null
          external_token?: string | null
          external_token_expires_at?: string | null
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          matter_id: string
          profile_id?: string | null
        }
        Update: {
          access_type?: string
          can_add_notes?: boolean | null
          can_view_documents?: boolean | null
          can_view_privileged?: boolean | null
          external_email?: string | null
          external_name?: string | null
          external_token?: string | null
          external_token_expires_at?: string | null
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          matter_id?: string
          profile_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_matter_access_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matter_access_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "legal_matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matter_access_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_matter_documents: {
        Row: {
          created_at: string | null
          description: string | null
          document_type: string | null
          email_date: string | null
          email_from: string | null
          email_message_id: string | null
          email_subject: string | null
          email_to: string | null
          file_name: string
          file_size: number | null
          id: string
          include_in_trim_export: boolean | null
          is_current_version: boolean | null
          is_privileged: boolean | null
          matter_id: string
          mime_type: string | null
          storage_path: string
          supersedes_document_id: string | null
          title: string
          trim_author: string | null
          trim_date_created: string | null
          trim_record_type: string | null
          trim_title_override: string | null
          updated_at: string | null
          uploaded_by: string | null
          version: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          document_type?: string | null
          email_date?: string | null
          email_from?: string | null
          email_message_id?: string | null
          email_subject?: string | null
          email_to?: string | null
          file_name: string
          file_size?: number | null
          id?: string
          include_in_trim_export?: boolean | null
          is_current_version?: boolean | null
          is_privileged?: boolean | null
          matter_id: string
          mime_type?: string | null
          storage_path: string
          supersedes_document_id?: string | null
          title: string
          trim_author?: string | null
          trim_date_created?: string | null
          trim_record_type?: string | null
          trim_title_override?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
          version?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          document_type?: string | null
          email_date?: string | null
          email_from?: string | null
          email_message_id?: string | null
          email_subject?: string | null
          email_to?: string | null
          file_name?: string
          file_size?: number | null
          id?: string
          include_in_trim_export?: boolean | null
          is_current_version?: boolean | null
          is_privileged?: boolean | null
          matter_id?: string
          mime_type?: string | null
          storage_path?: string
          supersedes_document_id?: string | null
          title?: string
          trim_author?: string | null
          trim_date_created?: string | null
          trim_record_type?: string | null
          trim_title_override?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_matter_documents_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "legal_matters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matter_documents_supersedes_document_id_fkey"
            columns: ["supersedes_document_id"]
            isOneToOne: false
            referencedRelation: "legal_matter_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matter_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_matter_milestones: {
        Row: {
          completed_date: string | null
          created_at: string | null
          created_by: string | null
          due_date: string
          id: string
          is_statutory: boolean | null
          matter_id: string
          notes: string | null
          title: string
        }
        Insert: {
          completed_date?: string | null
          created_at?: string | null
          created_by?: string | null
          due_date: string
          id?: string
          is_statutory?: boolean | null
          matter_id: string
          notes?: string | null
          title: string
        }
        Update: {
          completed_date?: string | null
          created_at?: string | null
          created_by?: string | null
          due_date?: string
          id?: string
          is_statutory?: boolean | null
          matter_id?: string
          notes?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_matter_milestones_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matter_milestones_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "legal_matters"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_matter_notes: {
        Row: {
          author_external_name: string | null
          author_id: string | null
          body: string
          created_at: string | null
          id: string
          is_internal: boolean | null
          is_privileged: boolean | null
          matter_id: string
          note_type: string | null
          updated_at: string | null
        }
        Insert: {
          author_external_name?: string | null
          author_id?: string | null
          body: string
          created_at?: string | null
          id?: string
          is_internal?: boolean | null
          is_privileged?: boolean | null
          matter_id: string
          note_type?: string | null
          updated_at?: string | null
        }
        Update: {
          author_external_name?: string | null
          author_id?: string | null
          body?: string
          created_at?: string | null
          id?: string
          is_internal?: boolean | null
          is_privileged?: boolean | null
          matter_id?: string
          note_type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_matter_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matter_notes_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "legal_matters"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_matter_parties: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          matter_id: string
          name: string
          notes: string | null
          organisation: string | null
          party_role: string
          phone: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          id?: string
          matter_id: string
          name: string
          notes?: string | null
          organisation?: string | null
          party_role: string
          phone?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          matter_id?: string
          name?: string
          notes?: string | null
          organisation?: string | null
          party_role?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "legal_matter_parties_matter_id_fkey"
            columns: ["matter_id"]
            isOneToOne: false
            referencedRelation: "legal_matters"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_matters: {
        Row: {
          actual_completion_date: string | null
          actual_cost: number | null
          assigned_to_id: string
          created_at: string | null
          created_by: string
          custom_fields: Json | null
          description: string | null
          estimated_cost: number | null
          external_counsel_engaged: boolean | null
          external_counsel_firm: string | null
          external_counsel_name: string | null
          id: string
          is_confidential: boolean | null
          is_privileged: boolean | null
          matter_number: string
          matter_type: string
          origin: string | null
          outcome: string | null
          outcome_summary: string | null
          priority: string | null
          received_date: string | null
          requesting_contact_id: string | null
          requesting_department_id: string | null
          source_request_id: string | null
          status: string
          statutory_deadline: string | null
          statutory_deadline_type: string | null
          tags: string[] | null
          target_completion_date: string | null
          title: string
          trim_classification: string | null
          trim_container_reference: string | null
          trim_export_completed_at: string | null
          trim_export_filename: string | null
          trim_export_requested_at: string | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          actual_completion_date?: string | null
          actual_cost?: number | null
          assigned_to_id: string
          created_at?: string | null
          created_by: string
          custom_fields?: Json | null
          description?: string | null
          estimated_cost?: number | null
          external_counsel_engaged?: boolean | null
          external_counsel_firm?: string | null
          external_counsel_name?: string | null
          id?: string
          is_confidential?: boolean | null
          is_privileged?: boolean | null
          matter_number: string
          matter_type: string
          origin?: string | null
          outcome?: string | null
          outcome_summary?: string | null
          priority?: string | null
          received_date?: string | null
          requesting_contact_id?: string | null
          requesting_department_id?: string | null
          source_request_id?: string | null
          status?: string
          statutory_deadline?: string | null
          statutory_deadline_type?: string | null
          tags?: string[] | null
          target_completion_date?: string | null
          title: string
          trim_classification?: string | null
          trim_container_reference?: string | null
          trim_export_completed_at?: string | null
          trim_export_filename?: string | null
          trim_export_requested_at?: string | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          actual_completion_date?: string | null
          actual_cost?: number | null
          assigned_to_id?: string
          created_at?: string | null
          created_by?: string
          custom_fields?: Json | null
          description?: string | null
          estimated_cost?: number | null
          external_counsel_engaged?: boolean | null
          external_counsel_firm?: string | null
          external_counsel_name?: string | null
          id?: string
          is_confidential?: boolean | null
          is_privileged?: boolean | null
          matter_number?: string
          matter_type?: string
          origin?: string | null
          outcome?: string | null
          outcome_summary?: string | null
          priority?: string | null
          received_date?: string | null
          requesting_contact_id?: string | null
          requesting_department_id?: string | null
          source_request_id?: string | null
          status?: string
          statutory_deadline?: string | null
          statutory_deadline_type?: string | null
          tags?: string[] | null
          target_completion_date?: string | null
          title?: string
          trim_classification?: string | null
          trim_container_reference?: string | null
          trim_export_completed_at?: string | null
          trim_export_filename?: string | null
          trim_export_requested_at?: string | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_matters_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matters_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matters_requesting_contact_id_fkey"
            columns: ["requesting_contact_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matters_requesting_department_id_fkey"
            columns: ["requesting_department_id"]
            isOneToOne: false
            referencedRelation: "org_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matters_source_request_id_fkey"
            columns: ["source_request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_matters_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          address: string | null
          city: string | null
          country: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          postcode: string | null
          state: string | null
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          postcode?: string | null
          state?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          postcode?: string | null
          state?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      manual_downloads: {
        Row: {
          created_at: string | null
          downloaded_by: string | null
          id: string
          manual_slug: string
        }
        Insert: {
          created_at?: string | null
          downloaded_by?: string | null
          id?: string
          manual_slug: string
        }
        Update: {
          created_at?: string | null
          downloaded_by?: string | null
          id?: string
          manual_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_downloads_downloaded_by_fkey"
            columns: ["downloaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string | null
          id: string
          is_read: boolean | null
          read_at: string | null
          recipient_id: string
          request_id: string | null
          title: string
          type: string
          workspace_id: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          read_at?: string | null
          recipient_id: string
          request_id?: string | null
          title: string
          type: string
          workspace_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          read_at?: string | null
          recipient_id?: string
          request_id?: string | null
          title?: string
          type?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      org_departments: {
        Row: {
          code: string | null
          created_at: string | null
          head_id: string | null
          id: string
          is_active: boolean | null
          name: string
          parent_id: string | null
          updated_at: string | null
        }
        Insert: {
          code?: string | null
          created_at?: string | null
          head_id?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          parent_id?: string | null
          updated_at?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string | null
          head_id?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          parent_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_departments_head_id_fkey"
            columns: ["head_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_departments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "org_departments"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_quick_actions: {
        Row: {
          action_type: string
          badge_colour: string | null
          badge_text: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          icon: string
          id: string
          is_active: boolean | null
          label: string
          open_in_new_tab: boolean | null
          restricted_to_department_ids: string[] | null
          sort_order: number | null
          target_kb_article_id: string | null
          target_service_id: string | null
          target_url: string | null
          target_workspace_slug: string | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          action_type: string
          badge_colour?: string | null
          badge_text?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          icon: string
          id?: string
          is_active?: boolean | null
          label: string
          open_in_new_tab?: boolean | null
          restricted_to_department_ids?: string[] | null
          sort_order?: number | null
          target_kb_article_id?: string | null
          target_service_id?: string | null
          target_url?: string | null
          target_workspace_slug?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          action_type?: string
          badge_colour?: string | null
          badge_text?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          icon?: string
          id?: string
          is_active?: boolean | null
          label?: string
          open_in_new_tab?: boolean | null
          restricted_to_department_ids?: string[] | null
          sort_order?: number | null
          target_kb_article_id?: string | null
          target_service_id?: string | null
          target_url?: string | null
          target_workspace_slug?: string | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_quick_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_quick_actions_target_kb_article_id_fkey"
            columns: ["target_kb_article_id"]
            isOneToOne: false
            referencedRelation: "kb_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_quick_actions_target_service_id_fkey"
            columns: ["target_service_id"]
            isOneToOne: false
            referencedRelation: "catalogue_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portal_quick_actions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          ad_object_id: string | null
          ad_synced_at: string | null
          ad_upn: string | null
          avatar_url: string | null
          created_at: string | null
          department_id: string | null
          display_name: string | null
          email: string
          employee_id: string | null
          full_name: string
          id: string
          is_active: boolean | null
          job_title: string | null
          location_id: string | null
          manager_id: string | null
          mobile: string | null
          phone: string | null
          platform_role: string | null
          preferences: Json | null
          reporting_access: boolean | null
          timezone: string | null
          updated_at: string | null
        }
        Insert: {
          ad_object_id?: string | null
          ad_synced_at?: string | null
          ad_upn?: string | null
          avatar_url?: string | null
          created_at?: string | null
          department_id?: string | null
          display_name?: string | null
          email: string
          employee_id?: string | null
          full_name: string
          id: string
          is_active?: boolean | null
          job_title?: string | null
          location_id?: string | null
          manager_id?: string | null
          mobile?: string | null
          phone?: string | null
          platform_role?: string | null
          preferences?: Json | null
          reporting_access?: boolean | null
          timezone?: string | null
          updated_at?: string | null
        }
        Update: {
          ad_object_id?: string | null
          ad_synced_at?: string | null
          ad_upn?: string | null
          avatar_url?: string | null
          created_at?: string | null
          department_id?: string | null
          display_name?: string | null
          email?: string
          employee_id?: string | null
          full_name?: string
          id?: string
          is_active?: boolean | null
          job_title?: string | null
          location_id?: string | null
          manager_id?: string | null
          mobile?: string | null
          phone?: string | null
          platform_role?: string | null
          preferences?: Json | null
          reporting_access?: boolean | null
          timezone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "org_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_manager_id_fkey"
            columns: ["manager_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_schedules: {
        Row: {
          created_at: string | null
          created_by: string
          day_of_month: number | null
          day_of_week: number | null
          frequency: string | null
          id: string
          is_active: boolean | null
          last_sent_at: string | null
          recipient_emails: string[] | null
          recipient_ids: string[] | null
          saved_report_id: string
          send_time: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by: string
          day_of_month?: number | null
          day_of_week?: number | null
          frequency?: string | null
          id?: string
          is_active?: boolean | null
          last_sent_at?: string | null
          recipient_emails?: string[] | null
          recipient_ids?: string[] | null
          saved_report_id: string
          send_time?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string
          day_of_month?: number | null
          day_of_week?: number | null
          frequency?: string | null
          id?: string
          is_active?: boolean | null
          last_sent_at?: string | null
          recipient_emails?: string[] | null
          recipient_ids?: string[] | null
          saved_report_id?: string
          send_time?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_schedules_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_schedules_saved_report_id_fkey"
            columns: ["saved_report_id"]
            isOneToOne: false
            referencedRelation: "saved_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      request_assets: {
        Row: {
          asset_id: string
          created_at: string | null
          request_id: string
        }
        Insert: {
          asset_id: string
          created_at?: string | null
          request_id: string
        }
        Update: {
          asset_id?: string
          created_at?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_assets_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_assets_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_attachments: {
        Row: {
          created_at: string | null
          file_name: string
          file_size: number | null
          id: string
          mime_type: string | null
          note_id: string | null
          request_id: string | null
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string | null
          file_name: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          note_id?: string | null
          request_id?: string | null
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string | null
          file_name?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          note_id?: string | null
          request_id?: string | null
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "request_attachments_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "request_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_attachments_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      request_history: {
        Row: {
          change_type: string | null
          changed_by: string
          created_at: string | null
          field_name: string | null
          id: string
          new_value: string | null
          note: string | null
          old_value: string | null
          request_id: string
        }
        Insert: {
          change_type?: string | null
          changed_by: string
          created_at?: string | null
          field_name?: string | null
          id?: string
          new_value?: string | null
          note?: string | null
          old_value?: string | null
          request_id: string
        }
        Update: {
          change_type?: string | null
          changed_by?: string
          created_at?: string | null
          field_name?: string | null
          id?: string
          new_value?: string | null
          note?: string | null
          old_value?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_notes: {
        Row: {
          author_id: string
          body: string
          created_at: string | null
          id: string
          is_internal: boolean | null
          is_solution: boolean | null
          request_id: string
          updated_at: string | null
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string | null
          id?: string
          is_internal?: boolean | null
          is_solution?: boolean | null
          request_id: string
          updated_at?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string | null
          id?: string
          is_internal?: boolean | null
          is_solution?: boolean | null
          request_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "request_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_notes_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_watchers: {
        Row: {
          created_at: string | null
          id: string
          profile_id: string
          request_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          profile_id: string
          request_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          profile_id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_watchers_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_watchers_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      request_workflows: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_default: boolean | null
          name: string
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_workflows_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      requests: {
        Row: {
          approval_chain_id: string | null
          approval_status: string | null
          assigned_team_id: string | null
          assigned_to_id: string | null
          closed_at: string | null
          closure_code: string | null
          created_at: string | null
          csat_comment: string | null
          csat_rating: number | null
          csat_submitted_at: string | null
          custom_fields: Json | null
          delegation_level: string | null
          description: string
          first_responded_at: string | null
          hold_reason: string | null
          hold_started_at: string | null
          id: string
          is_confidential: boolean | null
          is_scheduled: boolean | null
          is_sensitive: boolean | null
          itil_type: string | null
          legacy_id: string | null
          legacy_source: string | null
          location_id: string | null
          matter_reference: string | null
          on_hold: boolean | null
          org_department_id: string | null
          parent_request_id: string | null
          priority: string
          request_number: string
          requester_id: string
          resolution_due_at: string | null
          resolution_notes: string | null
          resolved_at: string | null
          response_due_at: string | null
          schedule_id: string | null
          scheduled_for: string | null
          service_id: string | null
          sla_policy_id: string | null
          sla_resolution_breached: boolean | null
          sla_response_breached: boolean | null
          source: string | null
          status_id: string
          tags: string[] | null
          title: string
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          approval_chain_id?: string | null
          approval_status?: string | null
          assigned_team_id?: string | null
          assigned_to_id?: string | null
          closed_at?: string | null
          closure_code?: string | null
          created_at?: string | null
          csat_comment?: string | null
          csat_rating?: number | null
          csat_submitted_at?: string | null
          custom_fields?: Json | null
          delegation_level?: string | null
          description: string
          first_responded_at?: string | null
          hold_reason?: string | null
          hold_started_at?: string | null
          id?: string
          is_confidential?: boolean | null
          is_scheduled?: boolean | null
          is_sensitive?: boolean | null
          itil_type?: string | null
          legacy_id?: string | null
          legacy_source?: string | null
          location_id?: string | null
          matter_reference?: string | null
          on_hold?: boolean | null
          org_department_id?: string | null
          parent_request_id?: string | null
          priority?: string
          request_number: string
          requester_id: string
          resolution_due_at?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          response_due_at?: string | null
          schedule_id?: string | null
          scheduled_for?: string | null
          service_id?: string | null
          sla_policy_id?: string | null
          sla_resolution_breached?: boolean | null
          sla_response_breached?: boolean | null
          source?: string | null
          status_id: string
          tags?: string[] | null
          title: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          approval_chain_id?: string | null
          approval_status?: string | null
          assigned_team_id?: string | null
          assigned_to_id?: string | null
          closed_at?: string | null
          closure_code?: string | null
          created_at?: string | null
          csat_comment?: string | null
          csat_rating?: number | null
          csat_submitted_at?: string | null
          custom_fields?: Json | null
          delegation_level?: string | null
          description?: string
          first_responded_at?: string | null
          hold_reason?: string | null
          hold_started_at?: string | null
          id?: string
          is_confidential?: boolean | null
          is_scheduled?: boolean | null
          is_sensitive?: boolean | null
          itil_type?: string | null
          legacy_id?: string | null
          legacy_source?: string | null
          location_id?: string | null
          matter_reference?: string | null
          on_hold?: boolean | null
          org_department_id?: string | null
          parent_request_id?: string | null
          priority?: string
          request_number?: string
          requester_id?: string
          resolution_due_at?: string | null
          resolution_notes?: string | null
          resolved_at?: string | null
          response_due_at?: string | null
          schedule_id?: string | null
          scheduled_for?: string | null
          service_id?: string | null
          sla_policy_id?: string | null
          sla_resolution_breached?: boolean | null
          sla_response_breached?: boolean | null
          source?: string | null
          status_id?: string
          tags?: string[] | null
          title?: string
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "requests_approval_chain_id_fkey"
            columns: ["approval_chain_id"]
            isOneToOne: false
            referencedRelation: "approval_chains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_assigned_team_id_fkey"
            columns: ["assigned_team_id"]
            isOneToOne: false
            referencedRelation: "workspace_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_assigned_to_id_fkey"
            columns: ["assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_org_department_id_fkey"
            columns: ["org_department_id"]
            isOneToOne: false
            referencedRelation: "org_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_parent_request_id_fkey"
            columns: ["parent_request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "scheduled_template_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "catalogue_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_sla_policy_id_fkey"
            columns: ["sla_policy_id"]
            isOneToOne: false
            referencedRelation: "sla_policies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "workflow_statuses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_reports: {
        Row: {
          config: Json | null
          created_at: string | null
          description: string | null
          id: string
          is_shared: boolean | null
          last_run_at: string | null
          name: string
          owner_id: string
          report_type: string
          updated_at: string | null
        }
        Insert: {
          config?: Json | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_shared?: boolean | null
          last_run_at?: string | null
          name: string
          owner_id: string
          report_type: string
          updated_at?: string | null
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_shared?: boolean | null
          last_run_at?: string | null
          name?: string
          owner_id?: string
          report_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "saved_reports_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_generation_log: {
        Row: {
          created_at: string | null
          error_message: string | null
          generated_change_id: string | null
          generated_request_id: string | null
          id: string
          outcome: string | null
          ran_at: string | null
          schedule_id: string
          scheduled_for: string
          template_id: string
        }
        Insert: {
          created_at?: string | null
          error_message?: string | null
          generated_change_id?: string | null
          generated_request_id?: string | null
          id?: string
          outcome?: string | null
          ran_at?: string | null
          schedule_id: string
          scheduled_for: string
          template_id: string
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          generated_change_id?: string | null
          generated_request_id?: string | null
          id?: string
          outcome?: string | null
          ran_at?: string | null
          schedule_id?: string
          scheduled_for?: string
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_generation_log_generated_change_id_fkey"
            columns: ["generated_change_id"]
            isOneToOne: false
            referencedRelation: "itil_changes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_generation_log_generated_request_id_fkey"
            columns: ["generated_request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_generation_log_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "scheduled_template_schedules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_generation_log_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "scheduled_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_template_schedules: {
        Row: {
          advance_notice_days: number | null
          created_at: string | null
          cron_expression: string | null
          days_of_week: number[] | null
          ends_at: string | null
          frequency: string
          id: string
          interval_value: number | null
          is_active: boolean | null
          last_run_at: string | null
          last_run_message: string | null
          last_run_outcome: string | null
          monthly_date: number | null
          monthly_pattern: string | null
          monthly_weekday: number | null
          next_run_at: string | null
          notify_additional_ids: string[] | null
          notify_assignee: boolean | null
          notify_team: boolean | null
          run_time: string
          skip_on_public_holidays: boolean | null
          skip_on_weekends: boolean | null
          starts_at: string
          template_id: string
          updated_at: string | null
        }
        Insert: {
          advance_notice_days?: number | null
          created_at?: string | null
          cron_expression?: string | null
          days_of_week?: number[] | null
          ends_at?: string | null
          frequency: string
          id?: string
          interval_value?: number | null
          is_active?: boolean | null
          last_run_at?: string | null
          last_run_message?: string | null
          last_run_outcome?: string | null
          monthly_date?: number | null
          monthly_pattern?: string | null
          monthly_weekday?: number | null
          next_run_at?: string | null
          notify_additional_ids?: string[] | null
          notify_assignee?: boolean | null
          notify_team?: boolean | null
          run_time?: string
          skip_on_public_holidays?: boolean | null
          skip_on_weekends?: boolean | null
          starts_at?: string
          template_id: string
          updated_at?: string | null
        }
        Update: {
          advance_notice_days?: number | null
          created_at?: string | null
          cron_expression?: string | null
          days_of_week?: number[] | null
          ends_at?: string | null
          frequency?: string
          id?: string
          interval_value?: number | null
          is_active?: boolean | null
          last_run_at?: string | null
          last_run_message?: string | null
          last_run_outcome?: string | null
          monthly_date?: number | null
          monthly_pattern?: string | null
          monthly_weekday?: number | null
          next_run_at?: string | null
          notify_additional_ids?: string[] | null
          notify_assignee?: boolean | null
          notify_team?: boolean | null
          run_time?: string
          skip_on_public_holidays?: boolean | null
          skip_on_weekends?: boolean | null
          starts_at?: string
          template_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_template_schedules_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "scheduled_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_templates: {
        Row: {
          change_assigned_to_id: string | null
          change_business_justification: string | null
          change_description: string | null
          change_implementation_plan: string | null
          change_priority: string | null
          change_risk_level: string | null
          change_rollback_plan: string | null
          change_test_plan: string | null
          change_title: string | null
          change_type: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          generates: string
          id: string
          is_active: boolean | null
          last_generated_at: string | null
          name: string
          next_run_at: string | null
          request_assigned_team_id: string | null
          request_assigned_to_id: string | null
          request_custom_fields: Json | null
          request_description: string | null
          request_itil_type: string | null
          request_priority: string | null
          request_service_id: string | null
          request_tags: string[] | null
          request_title: string | null
          submitter_id: string | null
          total_generated: number | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          change_assigned_to_id?: string | null
          change_business_justification?: string | null
          change_description?: string | null
          change_implementation_plan?: string | null
          change_priority?: string | null
          change_risk_level?: string | null
          change_rollback_plan?: string | null
          change_test_plan?: string | null
          change_title?: string | null
          change_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          generates: string
          id?: string
          is_active?: boolean | null
          last_generated_at?: string | null
          name: string
          next_run_at?: string | null
          request_assigned_team_id?: string | null
          request_assigned_to_id?: string | null
          request_custom_fields?: Json | null
          request_description?: string | null
          request_itil_type?: string | null
          request_priority?: string | null
          request_service_id?: string | null
          request_tags?: string[] | null
          request_title?: string | null
          submitter_id?: string | null
          total_generated?: number | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          change_assigned_to_id?: string | null
          change_business_justification?: string | null
          change_description?: string | null
          change_implementation_plan?: string | null
          change_priority?: string | null
          change_risk_level?: string | null
          change_rollback_plan?: string | null
          change_test_plan?: string | null
          change_title?: string | null
          change_type?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          generates?: string
          id?: string
          is_active?: boolean | null
          last_generated_at?: string | null
          name?: string
          next_run_at?: string | null
          request_assigned_team_id?: string | null
          request_assigned_to_id?: string | null
          request_custom_fields?: Json | null
          request_description?: string | null
          request_itil_type?: string | null
          request_priority?: string | null
          request_service_id?: string | null
          request_tags?: string[] | null
          request_title?: string | null
          submitter_id?: string | null
          total_generated?: number | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_templates_change_assigned_to_id_fkey"
            columns: ["change_assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_templates_request_assigned_team_id_fkey"
            columns: ["request_assigned_team_id"]
            isOneToOne: false
            referencedRelation: "workspace_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_templates_request_assigned_to_id_fkey"
            columns: ["request_assigned_to_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_templates_request_service_id_fkey"
            columns: ["request_service_id"]
            isOneToOne: false
            referencedRelation: "catalogue_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_templates_submitter_id_fkey"
            columns: ["submitter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      self_service_actions: {
        Row: {
          created_at: string | null
          description: string | null
          icon: string | null
          id: string
          integration_config: Json | null
          integration_type: string | null
          is_active: boolean | null
          name: string
          slug: string
          total_uses: number | null
          updated_at: string | null
          verification_required: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          integration_config?: Json | null
          integration_type?: string | null
          is_active?: boolean | null
          name: string
          slug: string
          total_uses?: number | null
          updated_at?: string | null
          verification_required?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          integration_config?: Json | null
          integration_type?: string | null
          is_active?: boolean | null
          name?: string
          slug?: string
          total_uses?: number | null
          updated_at?: string | null
          verification_required?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "self_service_actions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      sla_policies: {
        Row: {
          business_days: string[] | null
          business_end: string | null
          business_start: string | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          name: string
          resolution_critical: number | null
          resolution_high: number | null
          resolution_low: number | null
          resolution_medium: number | null
          response_critical: number | null
          response_high: number | null
          response_low: number | null
          response_medium: number | null
          updated_at: string | null
          use_business_hours: boolean | null
          workspace_id: string
        }
        Insert: {
          business_days?: string[] | null
          business_end?: string | null
          business_start?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name: string
          resolution_critical?: number | null
          resolution_high?: number | null
          resolution_low?: number | null
          resolution_medium?: number | null
          response_critical?: number | null
          response_high?: number | null
          response_low?: number | null
          response_medium?: number | null
          updated_at?: string | null
          use_business_hours?: boolean | null
          workspace_id: string
        }
        Update: {
          business_days?: string[] | null
          business_end?: string | null
          business_start?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name?: string
          resolution_critical?: number | null
          resolution_high?: number | null
          resolution_low?: number | null
          resolution_medium?: number | null
          response_critical?: number | null
          response_high?: number | null
          response_low?: number | null
          response_medium?: number | null
          updated_at?: string | null
          use_business_hours?: boolean | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sla_policies_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_workspace_access: {
        Row: {
          created_at: string | null
          id: string
          profile_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          profile_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          profile_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_workspace_access_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_workspace_access_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          agent_id: string
          created_at: string | null
          description: string | null
          id: string
          logged_at: string | null
          minutes_spent: number
          request_id: string
        }
        Insert: {
          agent_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          logged_at?: string | null
          minutes_spent: number
          request_id: string
        }
        Update: {
          agent_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          logged_at?: string | null
          minutes_spent?: number
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_statuses: {
        Row: {
          colour: string | null
          created_at: string | null
          id: string
          is_cancelled: boolean | null
          is_closed: boolean | null
          is_initial: boolean | null
          is_resolved: boolean | null
          label: string | null
          name: string
          requires_note: boolean | null
          slug: string
          sort_order: number | null
          workflow_id: string
        }
        Insert: {
          colour?: string | null
          created_at?: string | null
          id?: string
          is_cancelled?: boolean | null
          is_closed?: boolean | null
          is_initial?: boolean | null
          is_resolved?: boolean | null
          label?: string | null
          name: string
          requires_note?: boolean | null
          slug: string
          sort_order?: number | null
          workflow_id: string
        }
        Update: {
          colour?: string | null
          created_at?: string | null
          id?: string
          is_cancelled?: boolean | null
          is_closed?: boolean | null
          is_initial?: boolean | null
          is_resolved?: boolean | null
          label?: string | null
          name?: string
          requires_note?: boolean | null
          slug?: string
          sort_order?: number | null
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_statuses_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "request_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_transitions: {
        Row: {
          allowed_roles: string[] | null
          created_at: string | null
          from_status_id: string
          id: string
          label: string | null
          to_status_id: string
          workflow_id: string
        }
        Insert: {
          allowed_roles?: string[] | null
          created_at?: string | null
          from_status_id: string
          id?: string
          label?: string | null
          to_status_id: string
          workflow_id: string
        }
        Update: {
          allowed_roles?: string[] | null
          created_at?: string | null
          from_status_id?: string
          id?: string
          label?: string | null
          to_status_id?: string
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_transitions_from_status_id_fkey"
            columns: ["from_status_id"]
            isOneToOne: false
            referencedRelation: "workflow_statuses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_transitions_to_status_id_fkey"
            columns: ["to_status_id"]
            isOneToOne: false
            referencedRelation: "workflow_statuses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_transitions_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "request_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_agents: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          profile_id: string
          workspace_id: string
          workspace_role: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          profile_id: string
          workspace_id: string
          workspace_role?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          profile_id?: string
          workspace_id?: string
          workspace_role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspace_agents_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_agents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_team_members: {
        Row: {
          created_at: string | null
          id: string
          profile_id: string
          team_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          profile_id: string
          team_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          profile_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_team_members_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "workspace_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_teams: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          lead_id: string | null
          name: string
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          lead_id?: string | null
          name: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          lead_id?: string | null
          name?: string
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_teams_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_teams_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          colour: string
          created_at: string | null
          description: string | null
          icon: string | null
          id: string
          is_active: boolean | null
          module_approvals: boolean | null
          module_assets: boolean | null
          module_itil_changes: boolean | null
          module_itil_incidents: boolean | null
          module_itil_problems: boolean | null
          module_kb: boolean | null
          module_sla: boolean | null
          name: string
          settings: Json | null
          short_name: string
          slug: string
          sort_order: number | null
          updated_at: string | null
        }
        Insert: {
          colour: string
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          module_approvals?: boolean | null
          module_assets?: boolean | null
          module_itil_changes?: boolean | null
          module_itil_incidents?: boolean | null
          module_itil_problems?: boolean | null
          module_kb?: boolean | null
          module_sla?: boolean | null
          name: string
          settings?: Json | null
          short_name: string
          slug: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          colour?: string
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          module_approvals?: boolean | null
          module_assets?: boolean | null
          module_itil_changes?: boolean | null
          module_itil_incidents?: boolean | null
          module_itil_problems?: boolean | null
          module_kb?: boolean | null
          module_sla?: boolean | null
          name?: string
          settings?: Json | null
          short_name?: string
          slug?: string
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_agent_workspace_ids: { Args: { _user_id: string }; Returns: string[] }
      get_staff_visible_workspaces: {
        Args: { _user_id: string }
        Returns: string[]
      }
      has_reporting_access: { Args: { _user_id: string }; Returns: boolean }
      is_any_workspace_agent: { Args: { _user_id: string }; Returns: boolean }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      is_workspace_agent: {
        Args: { _user_id: string; _workspace_id: string }
        Returns: boolean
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
