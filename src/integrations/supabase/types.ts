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
      branch_collections: {
        Row: {
          amount: number
          branch_id: string
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          payment_date: string
          payment_method: string
          transfer_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          branch_id: string
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string
          transfer_id?: string | null
        }
        Update: {
          amount?: number
          branch_id?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string
          transfer_id?: string | null
        }
        Relationships: []
      }
      branch_receivable_cancellations: {
        Row: {
          company_id: string
          created_at: string
          created_by: string
          id: string
          reason: string
          transfer_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by: string
          id?: string
          reason: string
          transfer_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string
          id?: string
          reason?: string
          transfer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_receivable_cancellations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "branch_receivable_cancellations_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: true
            referencedRelation: "transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      branch_supply_policies: {
        Row: {
          branch_id: string
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          loading_cost: number
          minimum_order_value: number
          profit_percentage: number
          transportation_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          loading_cost?: number
          minimum_order_value?: number
          profit_percentage?: number
          transportation_cost?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          loading_cost?: number
          minimum_order_value?: number
          profit_percentage?: number
          transportation_cost?: number
          updated_at?: string
        }
        Relationships: []
      }
      branches: {
        Row: {
          active: boolean
          address: string | null
          code: string | null
          company_id: string
          created_at: string
          id: string
          manager_id: string | null
          name: string
          service_rate: number
          tables_count: number
          tax_includes_service: boolean
          tax_rate: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          code?: string | null
          company_id: string
          created_at?: string
          id?: string
          manager_id?: string | null
          name: string
          service_rate?: number
          tables_count?: number
          tax_includes_service?: boolean
          tax_rate?: number
        }
        Update: {
          active?: boolean
          address?: string | null
          code?: string | null
          company_id?: string
          created_at?: string
          id?: string
          manager_id?: string | null
          name?: string
          service_rate?: number
          tables_count?: number
          tax_includes_service?: boolean
          tax_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "branches_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          active: boolean
          branch_id: string | null
          code: string | null
          company_id: string
          created_at: string
          id: string
          identifier_code: string | null
          menu_engineering_class: string | null
          name: string
          storage_type: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          branch_id?: string | null
          code?: string | null
          company_id: string
          created_at?: string
          id?: string
          identifier_code?: string | null
          menu_engineering_class?: string | null
          name: string
          storage_type?: string | null
        }
        Update: {
          active?: boolean
          branch_id?: string | null
          code?: string | null
          company_id?: string
          created_at?: string
          id?: string
          identifier_code?: string | null
          menu_engineering_class?: string | null
          name?: string
          storage_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      category_packing_items: {
        Row: {
          category_name: string
          company_id: string
          cost: number
          created_at: string
          id: string
          packing_name: string
          period_id: string
        }
        ComputedFields: never
        Insert: {
          category_name: string
          company_id: string
          cost?: number
          created_at?: string
          id?: string
          packing_name: string
          period_id: string
        }
        Update: {
          category_name?: string
          company_id?: string
          cost?: number
          created_at?: string
          id?: string
          packing_name?: string
          period_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_packing_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_packing_items_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "menu_costing_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      category_side_costs: {
        Row: {
          category_name: string
          company_id: string
          cost: number
          cost_name: string
          created_at: string
          id: string
          period_id: string
        }
        ComputedFields: never
        Insert: {
          category_name: string
          company_id: string
          cost?: number
          cost_name: string
          created_at?: string
          id?: string
          period_id: string
        }
        Update: {
          category_name?: string
          company_id?: string
          cost?: number
          cost_name?: string
          created_at?: string
          id?: string
          period_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_side_costs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_side_costs_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "menu_costing_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          active: boolean
          code: string
          created_at: string
          id: string
          max_branches: number
          max_users: number
          max_warehouses: number
          name: string
          owner_id: string | null
          subscription_end: string | null
          subscription_minutes: number | null
          subscription_start: string | null
          subscription_status: string
          subscription_type: string
          trial_end_date: string | null
          trial_start_date: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          id?: string
          max_branches?: number
          max_users?: number
          max_warehouses?: number
          name: string
          owner_id?: string | null
          subscription_end?: string | null
          subscription_minutes?: number | null
          subscription_start?: string | null
          subscription_status?: string
          subscription_type?: string
          trial_end_date?: string | null
          trial_start_date?: string | null
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          id?: string
          max_branches?: number
          max_users?: number
          max_warehouses?: number
          name?: string
          owner_id?: string | null
          subscription_end?: string | null
          subscription_minutes?: number | null
          subscription_start?: string | null
          subscription_status?: string
          subscription_type?: string
          trial_end_date?: string | null
          trial_start_date?: string | null
        }
        Relationships: []
      }
      company_activity: {
        Row: {
          company_id: string
          last_login_at: string | null
          login_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          last_login_at?: string | null
          login_count?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          last_login_at?: string | null
          login_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_activity_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_subscription_log: {
        Row: {
          action: string
          company_id: string
          created_at: string
          created_by: string | null
          duration_days: number | null
          duration_months: number | null
          id: string
          new_end: string | null
          new_type: string
          notes: string | null
          previous_end: string | null
          previous_type: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string
          company_id: string
          created_at?: string
          created_by?: string | null
          duration_days?: number | null
          duration_months?: number | null
          id?: string
          new_end?: string | null
          new_type: string
          notes?: string | null
          previous_end?: string | null
          previous_type?: string | null
        }
        Update: {
          action?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          duration_days?: number | null
          duration_months?: number | null
          id?: string
          new_end?: string | null
          new_type?: string
          notes?: string | null
          previous_end?: string | null
          previous_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_subscription_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_adjustment_items: {
        Row: {
          cost_adjustment_id: string
          id: string
          name: string
          new_cost: number
          old_cost: number
          stock_item_id: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          cost_adjustment_id: string
          id?: string
          name: string
          new_cost?: number
          old_cost?: number
          stock_item_id?: string | null
          unit?: string | null
        }
        Update: {
          cost_adjustment_id?: string
          id?: string
          name?: string
          new_cost?: number
          old_cost?: number
          stock_item_id?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_adjustment_items_cost_adjustment_id_fkey"
            columns: ["cost_adjustment_id"]
            isOneToOne: false
            referencedRelation: "cost_adjustments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_adjustment_items_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_adjustments: {
        Row: {
          branch_id: string | null
          branch_name: string | null
          company_id: string
          created_at: string
          created_by: string | null
          date: string
          id: string
          is_edited: boolean
          notes: string | null
          record_number: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          branch_name?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          is_edited?: boolean
          notes?: string | null
          record_number?: string | null
          status?: string
        }
        Update: {
          branch_id?: string | null
          branch_name?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          is_edited?: boolean
          notes?: string | null
          record_number?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_adjustments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_adjustments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_feedback: {
        Row: {
          company_id: string
          created_at: string
          customer_id: string | null
          customer_name: string
          customer_phone: string | null
          id: string
          message: string
          reply: string | null
          resolved_at: string | null
          status: string
          type: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          customer_id?: string | null
          customer_name: string
          customer_phone?: string | null
          id?: string
          message: string
          reply?: string | null
          resolved_at?: string | null
          status?: string
          type?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string | null
          id?: string
          message?: string
          reply?: string | null
          resolved_at?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_feedback_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_feedback_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          company_id: string
          created_at: string
          id: string
          name: string
          notes: string | null
          phone: string
          phone2: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          phone: string
          phone2?: string | null
        }
        Update: {
          address?: string | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          phone?: string
          phone2?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_companies: {
        Row: {
          active: boolean
          commission_percent: number
          company_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          commission_percent?: number
          company_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          commission_percent?: number
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_companies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_drivers: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          id: string
          name: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          id?: string
          name: string
          phone?: string | null
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_drivers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      departments: {
        Row: {
          active: boolean
          code: string | null
          company_id: string
          created_at: string
          id: string
          manager: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string | null
          company_id: string
          created_at?: string
          id?: string
          manager?: string | null
          name: string
        }
        Update: {
          active?: boolean
          code?: string | null
          company_id?: string
          created_at?: string
          id?: string
          manager?: string | null
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      home_testimonials: {
        Row: {
          active: boolean
          created_at: string
          id: string
          logo_url: string | null
          order_index: number
          quote: string
          restaurant_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          logo_url?: string | null
          order_index?: number
          quote: string
          restaurant_name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          logo_url?: string | null
          order_index?: number
          quote?: string
          restaurant_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_categories: {
        Row: {
          active: boolean
          code: string | null
          company_id: string
          created_at: string
          department_id: string | null
          id: string
          identifier_code: string | null
          name: string
          permissible_percentage: number
          storage_type: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string | null
          company_id: string
          created_at?: string
          department_id?: string | null
          id?: string
          identifier_code?: string | null
          name: string
          permissible_percentage?: number
          storage_type?: string | null
        }
        Update: {
          active?: boolean
          code?: string | null
          company_id?: string
          created_at?: string
          department_id?: string | null
          id?: string
          identifier_code?: string | null
          name?: string
          permissible_percentage?: number
          storage_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_categories_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_category_departments: {
        Row: {
          category_id: string
          company_id: string
          created_at: string
          department_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          company_id: string
          created_at?: string
          department_id: string
          id?: string
        }
        Update: {
          category_id?: string
          company_id?: string
          created_at?: string
          department_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_category_departments_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_category_departments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_category_departments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      job_roles: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          default_permissions: string[]
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          default_permissions?: string[]
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          default_permissions?: string[]
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_costing_periods: {
        Row: {
          avg_check: number
          bills: number
          branch_id: string | null
          capacity: number
          company_id: string
          consumables_bar_categories: NonNullable<Json>
          consumables_kitchen_categories: NonNullable<Json>
          created_at: string
          custom_expenses: NonNullable<Json>
          default_consumables_pct: number
          default_consumables_pct_bar: number
          default_packing_cost: number
          end_date: string
          expected_sales: number
          expense_classifications: NonNullable<Json>
          id: string
          maintenance: number
          media: number
          name: string
          other_expenses: number
          rent: number
          salaries: number
          start_date: string
          status: string
          tax_rate: number
          turn_over: number
          venue_type: string
        }
        ComputedFields: never
        Insert: {
          avg_check?: number
          bills?: number
          branch_id?: string | null
          capacity?: number
          company_id: string
          consumables_bar_categories?: NonNullable<Json>
          consumables_kitchen_categories?: NonNullable<Json>
          created_at?: string
          custom_expenses?: NonNullable<Json>
          default_consumables_pct?: number
          default_consumables_pct_bar?: number
          default_packing_cost?: number
          end_date: string
          expected_sales?: number
          expense_classifications?: NonNullable<Json>
          id?: string
          maintenance?: number
          media?: number
          name: string
          other_expenses?: number
          rent?: number
          salaries?: number
          start_date: string
          status?: string
          tax_rate?: number
          turn_over?: number
          venue_type?: string
        }
        Update: {
          avg_check?: number
          bills?: number
          branch_id?: string | null
          capacity?: number
          company_id?: string
          consumables_bar_categories?: NonNullable<Json>
          consumables_kitchen_categories?: NonNullable<Json>
          created_at?: string
          custom_expenses?: NonNullable<Json>
          default_consumables_pct?: number
          default_consumables_pct_bar?: number
          default_packing_cost?: number
          end_date?: string
          expected_sales?: number
          expense_classifications?: NonNullable<Json>
          id?: string
          maintenance?: number
          media?: number
          name?: string
          other_expenses?: number
          rent?: number
          salaries?: number
          start_date?: string
          status?: string
          tax_rate?: number
          turn_over?: number
          venue_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_costing_periods_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_costing_periods_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_offer_ingredients: {
        Row: {
          avg_cost: number
          conversion_factor: number
          created_at: string
          id: string
          name: string
          offer_item_id: string
          qty: number
          stock_item_id: string | null
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          avg_cost?: number
          conversion_factor?: number
          created_at?: string
          id?: string
          name: string
          offer_item_id: string
          qty?: number
          stock_item_id?: string | null
          unit?: string | null
        }
        Update: {
          avg_cost?: number
          conversion_factor?: number
          created_at?: string
          id?: string
          name?: string
          offer_item_id?: string
          qty?: number
          stock_item_id?: string | null
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_offer_ingredients_offer_item_id_fkey"
            columns: ["offer_item_id"]
            isOneToOne: false
            referencedRelation: "menu_offer_items"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_offer_items: {
        Row: {
          created_at: string
          id: string
          name: string
          offer_id: string
          sort_order: number
          source_pos_item_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          offer_id: string
          sort_order?: number
          source_pos_item_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          offer_id?: string
          sort_order?: number
          source_pos_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_offer_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "menu_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_offers: {
        Row: {
          branch_id: string | null
          code: string | null
          company_id: string
          consumables_pct: number
          created_at: string
          id: string
          indirect_expenses_pct: number
          name: string
          notes: string | null
          order_type: string
          packing_cost: number
          sale_price: number
          side_cost: number
          status: string
          tax_rate: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          code?: string | null
          company_id: string
          consumables_pct?: number
          created_at?: string
          id?: string
          indirect_expenses_pct?: number
          name: string
          notes?: string | null
          order_type?: string
          packing_cost?: number
          sale_price?: number
          side_cost?: number
          status?: string
          tax_rate?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          code?: string | null
          company_id?: string
          consumables_pct?: number
          created_at?: string
          id?: string
          indirect_expenses_pct?: number
          name?: string
          notes?: string | null
          order_type?: string
          packing_cost?: number
          sale_price?: number
          side_cost?: number
          status?: string
          tax_rate?: number
          updated_at?: string
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          admin_email: string
          code: string
          created_at: string
          expires_at: string
          id: string
          used: boolean
        }
        ComputedFields: never
        Insert: {
          admin_email: string
          code: string
          created_at?: string
          expires_at: string
          id?: string
          used?: boolean
        }
        Update: {
          admin_email?: string
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          used?: boolean
        }
        Relationships: []
      }
      pos_api_keys: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          created_by: string | null
          default_branch_id: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          created_by?: string | null
          default_branch_id?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          created_by?: string | null
          default_branch_id?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_api_keys_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_api_keys_default_branch_id_fkey"
            columns: ["default_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_channels: {
        Row: {
          active: boolean
          code: string | null
          color: string | null
          company_id: string
          created_at: string
          id: string
          is_default: boolean
          markup_percent: number
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string | null
          color?: string | null
          company_id: string
          created_at?: string
          id?: string
          is_default?: boolean
          markup_percent?: number
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string | null
          color?: string | null
          company_id?: string
          created_at?: string
          id?: string
          is_default?: boolean
          markup_percent?: number
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      pos_item_channel_prices: {
        Row: {
          active: boolean
          channel_id: string
          company_id: string
          created_at: string
          id: string
          pos_item_id: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          channel_id: string
          company_id: string
          created_at?: string
          id?: string
          pos_item_id: string
          price?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          channel_id?: string
          company_id?: string
          created_at?: string
          id?: string
          pos_item_id?: string
          price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_item_channel_prices_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "pos_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_item_channel_prices_pos_item_id_fkey"
            columns: ["pos_item_id"]
            isOneToOne: false
            referencedRelation: "pos_items"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_item_cost_settings: {
        Row: {
          company_id: string
          consumables_pct: number | null
          created_at: string
          id: string
          packing_cost: number
          pos_item_id: string
          side_cost: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          consumables_pct?: number | null
          created_at?: string
          id?: string
          packing_cost?: number
          pos_item_id: string
          side_cost?: number
        }
        Update: {
          company_id?: string
          consumables_pct?: number | null
          created_at?: string
          id?: string
          packing_cost?: number
          pos_item_id?: string
          side_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_item_cost_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_item_cost_settings_pos_item_id_fkey"
            columns: ["pos_item_id"]
            isOneToOne: false
            referencedRelation: "pos_items"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_items: {
        Row: {
          active: boolean
          branch_id: string | null
          category: string | null
          category_id: string | null
          code: string | null
          company_id: string
          created_at: string
          id: string
          menu_engineering_class: string | null
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          branch_id?: string | null
          category?: string | null
          category_id?: string | null
          code?: string | null
          company_id: string
          created_at?: string
          id?: string
          menu_engineering_class?: string | null
          name: string
          price?: number
        }
        Update: {
          active?: boolean
          branch_id?: string | null
          category?: string | null
          category_id?: string | null
          code?: string | null
          company_id?: string
          created_at?: string
          id?: string
          menu_engineering_class?: string | null
          name?: string
          price?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_items_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_return_items: {
        Row: {
          cost_snapshot: Json | null
          id: string
          item_name: string
          pos_item_id: string | null
          quantity: number
          return_id: string
          total: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          cost_snapshot?: Json | null
          id?: string
          item_name: string
          pos_item_id?: string | null
          quantity?: number
          return_id: string
          total?: number
          unit_price?: number
        }
        Update: {
          cost_snapshot?: Json | null
          id?: string
          item_name?: string
          pos_item_id?: string | null
          quantity?: number
          return_id?: string
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_return_items_pos_item_id_fkey"
            columns: ["pos_item_id"]
            isOneToOne: false
            referencedRelation: "pos_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_return_items_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "pos_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_returns: {
        Row: {
          branch_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          date: string
          id: string
          payment_method: string | null
          reason: string | null
          return_number: string | null
          sale_id: string
          shift_id: string | null
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          payment_method?: string | null
          reason?: string | null
          return_number?: string | null
          sale_id: string
          shift_id?: string | null
          total_amount?: number
        }
        Update: {
          branch_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          date?: string
          id?: string
          payment_method?: string | null
          reason?: string | null
          return_number?: string | null
          sale_id?: string
          shift_id?: string | null
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_returns_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_returns_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_returns_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "pos_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_returns_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "pos_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_sale_items: {
        Row: {
          cost_snapshot: Json | null
          id: string
          notes: string | null
          pos_item_id: string | null
          quantity: number
          sale_id: string
          total: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          cost_snapshot?: Json | null
          id?: string
          notes?: string | null
          pos_item_id?: string | null
          quantity?: number
          sale_id: string
          total?: number
          unit_price?: number
        }
        Update: {
          cost_snapshot?: Json | null
          id?: string
          notes?: string | null
          pos_item_id?: string | null
          quantity?: number
          sale_id?: string
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_sale_items_pos_item_id_fkey"
            columns: ["pos_item_id"]
            isOneToOne: false
            referencedRelation: "pos_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "pos_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_sales: {
        Row: {
          assigned_cashier_id: string | null
          branch_id: string | null
          channel_id: string | null
          company_id: string
          created_at: string
          customer_address: string | null
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          customer_rating: number | null
          date: string
          delivery_company_id: string | null
          delivery_fee: number
          delivery_status: string | null
          discount_amount: number
          discount_in_pnl: boolean
          driver_id: string | null
          driver_settled: boolean
          driver_settled_at: string | null
          expected_delivery_time: string | null
          id: string
          invoice_number: string | null
          notes: string | null
          order_type: string
          payment_method: string
          service_amount: number
          service_rate: number
          shift_id: string | null
          status: string
          table_number: string | null
          tax_amount: number
          tax_enabled: boolean
          tax_includes_service: boolean
          tax_rate: number
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          assigned_cashier_id?: string | null
          branch_id?: string | null
          channel_id?: string | null
          company_id: string
          created_at?: string
          customer_address?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_rating?: number | null
          date?: string
          delivery_company_id?: string | null
          delivery_fee?: number
          delivery_status?: string | null
          discount_amount?: number
          discount_in_pnl?: boolean
          driver_id?: string | null
          driver_settled?: boolean
          driver_settled_at?: string | null
          expected_delivery_time?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          order_type?: string
          payment_method?: string
          service_amount?: number
          service_rate?: number
          shift_id?: string | null
          status?: string
          table_number?: string | null
          tax_amount?: number
          tax_enabled?: boolean
          tax_includes_service?: boolean
          tax_rate?: number
          total_amount?: number
        }
        Update: {
          assigned_cashier_id?: string | null
          branch_id?: string | null
          channel_id?: string | null
          company_id?: string
          created_at?: string
          customer_address?: string | null
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_rating?: number | null
          date?: string
          delivery_company_id?: string | null
          delivery_fee?: number
          delivery_status?: string | null
          discount_amount?: number
          discount_in_pnl?: boolean
          driver_id?: string | null
          driver_settled?: boolean
          driver_settled_at?: string | null
          expected_delivery_time?: string | null
          id?: string
          invoice_number?: string | null
          notes?: string | null
          order_type?: string
          payment_method?: string
          service_amount?: number
          service_rate?: number
          shift_id?: string | null
          status?: string
          table_number?: string | null
          tax_amount?: number
          tax_enabled?: boolean
          tax_includes_service?: boolean
          tax_rate?: number
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_sales_assigned_cashier_id_fkey"
            columns: ["assigned_cashier_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sales_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sales_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "pos_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sales_delivery_company_id_fkey"
            columns: ["delivery_company_id"]
            isOneToOne: false
            referencedRelation: "delivery_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sales_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "delivery_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sales_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "pos_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_shift_definitions: {
        Row: {
          active: boolean
          cashier_profile_id: string | null
          company_id: string
          created_at: string
          definition_code: string | null
          id: string
          pos_password: string | null
          shift_name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cashier_profile_id?: string | null
          company_id: string
          created_at?: string
          definition_code?: string | null
          id?: string
          pos_password?: string | null
          shift_name: string
        }
        Update: {
          active?: boolean
          cashier_profile_id?: string | null
          company_id?: string
          created_at?: string
          definition_code?: string | null
          id?: string
          pos_password?: string | null
          shift_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_shift_definitions_cashier_profile_id_fkey"
            columns: ["cashier_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_shift_expenses: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          shift_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          company_id: string
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          shift_id: string
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          shift_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_shift_expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_shift_expenses_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "pos_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_shifts: {
        Row: {
          actual_cash: number | null
          branch_id: string | null
          closed_at: string | null
          closed_by: string | null
          closing_notes: string | null
          company_id: string
          created_at: string
          expected_cash: number | null
          id: string
          invoice_count: number | null
          opened_at: string
          opened_by: string | null
          opening_cash: number
          shift_name: string | null
          shift_number: string | null
          status: string
          total_cash_sales: number | null
          total_expenses: number | null
          total_returns_cash: number | null
          total_returns_visa: number | null
          total_sales: number | null
          total_visa_sales: number | null
          variance: number | null
        }
        ComputedFields: never
        Insert: {
          actual_cash?: number | null
          branch_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closing_notes?: string | null
          company_id: string
          created_at?: string
          expected_cash?: number | null
          id?: string
          invoice_count?: number | null
          opened_at?: string
          opened_by?: string | null
          opening_cash?: number
          shift_name?: string | null
          shift_number?: string | null
          status?: string
          total_cash_sales?: number | null
          total_expenses?: number | null
          total_returns_cash?: number | null
          total_returns_visa?: number | null
          total_sales?: number | null
          total_visa_sales?: number | null
          variance?: number | null
        }
        Update: {
          actual_cash?: number | null
          branch_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          closing_notes?: string | null
          company_id?: string
          created_at?: string
          expected_cash?: number | null
          id?: string
          invoice_count?: number | null
          opened_at?: string
          opened_by?: string | null
          opening_cash?: number
          shift_name?: string | null
          shift_number?: string | null
          status?: string
          total_cash_sales?: number | null
          total_expenses?: number | null
          total_returns_cash?: number | null
          total_returns_visa?: number | null
          total_sales?: number | null
          total_visa_sales?: number | null
          variance?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pos_shifts_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_shifts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_sync_configs: {
        Row: {
          active: boolean
          api_key_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          database_name: string
          db_password_encrypted: string
          db_type: string
          db_username: string
          id: string
          last_sync_at: string | null
          last_sync_status: string | null
          name: string
          port: number
          selected_tables: NonNullable<Json>
          server_host: string
          sync_interval_seconds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          api_key_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          database_name: string
          db_password_encrypted?: string
          db_type: string
          db_username: string
          id?: string
          last_sync_at?: string | null
          last_sync_status?: string | null
          name?: string
          port?: number
          selected_tables?: NonNullable<Json>
          server_host: string
          sync_interval_seconds?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          api_key_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          database_name?: string
          db_password_encrypted?: string
          db_type?: string
          db_username?: string
          id?: string
          last_sync_at?: string | null
          last_sync_status?: string | null
          name?: string
          port?: number
          selected_tables?: NonNullable<Json>
          server_host?: string
          sync_interval_seconds?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_sync_configs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "pos_api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_sync_configs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_sync_logs: {
        Row: {
          company_id: string
          created_at: string
          error_count: number
          error_message: string | null
          event: string
          id: string
          metadata: Json | null
          records_count: number
          source: string
          status: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          error_count?: number
          error_message?: string | null
          event: string
          id?: string
          metadata?: Json | null
          records_count?: number
          source: string
          status?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          error_count?: number
          error_message?: string | null
          event?: string
          id?: string
          metadata?: Json | null
          records_count?: number
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_sync_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      production_edit_history: {
        Row: {
          changes: NonNullable<Json>
          edited_at: string
          editor_name: string | null
          id: string
          production_record_id: string
        }
        ComputedFields: never
        Insert: {
          changes?: NonNullable<Json>
          edited_at?: string
          editor_name?: string | null
          id?: string
          production_record_id: string
        }
        Update: {
          changes?: NonNullable<Json>
          edited_at?: string
          editor_name?: string | null
          id?: string
          production_record_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_edit_history_production_record_id_fkey"
            columns: ["production_record_id"]
            isOneToOne: false
            referencedRelation: "production_records"
            referencedColumns: ["id"]
          },
        ]
      }
      production_ingredients: {
        Row: {
          id: string
          name: string
          production_record_id: string
          required_qty: number
          stock_item_id: string | null
          total_cost: number
          unit: string | null
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          production_record_id: string
          required_qty?: number
          stock_item_id?: string | null
          total_cost?: number
          unit?: string | null
          unit_cost?: number
        }
        Update: {
          id?: string
          name?: string
          production_record_id?: string
          required_qty?: number
          stock_item_id?: string | null
          total_cost?: number
          unit?: string | null
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "production_ingredients_production_record_id_fkey"
            columns: ["production_record_id"]
            isOneToOne: false
            referencedRelation: "production_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_ingredients_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      production_recipe_ingredients: {
        Row: {
          affects_waste: boolean
          id: string
          qty: number
          recipe_id: string
          stock_item_id: string
        }
        ComputedFields: never
        Insert: {
          affects_waste?: boolean
          id?: string
          qty?: number
          recipe_id: string
          stock_item_id: string
        }
        Update: {
          affects_waste?: boolean
          id?: string
          qty?: number
          recipe_id?: string
          stock_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "production_recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_recipe_ingredients_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      production_recipes: {
        Row: {
          acceptable_waste_max: number
          acceptable_waste_min: number
          branch_id: string | null
          company_id: string
          default_break_qty: number
          id: string
          last_updated: string
          produced_qty: number
          stock_item_id: string
          track_waste: boolean
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          acceptable_waste_max?: number
          acceptable_waste_min?: number
          branch_id?: string | null
          company_id: string
          default_break_qty?: number
          id?: string
          last_updated?: string
          produced_qty?: number
          stock_item_id: string
          track_waste?: boolean
          warehouse_id?: string | null
        }
        Update: {
          acceptable_waste_max?: number
          acceptable_waste_min?: number
          branch_id?: string | null
          company_id?: string
          default_break_qty?: number
          id?: string
          last_updated?: string
          produced_qty?: number
          stock_item_id?: string
          track_waste?: boolean
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_recipes_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_recipes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_recipes_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_recipes_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      production_records: {
        Row: {
          branch_id: string | null
          branch_name: string | null
          company_id: string
          created_at: string
          creator_name: string | null
          date: string
          department_id: string | null
          id: string
          is_edited: boolean
          notes: string | null
          produced_qty: number
          product_id: string | null
          product_name: string
          record_number: string | null
          status: string
          total_production_cost: number
          unit: string | null
          unit_cost: number
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          branch_name?: string | null
          company_id: string
          created_at?: string
          creator_name?: string | null
          date?: string
          department_id?: string | null
          id?: string
          is_edited?: boolean
          notes?: string | null
          produced_qty?: number
          product_id?: string | null
          product_name: string
          record_number?: string | null
          status?: string
          total_production_cost?: number
          unit?: string | null
          unit_cost?: number
          warehouse_id?: string | null
        }
        Update: {
          branch_id?: string | null
          branch_name?: string | null
          company_id?: string
          created_at?: string
          creator_name?: string | null
          date?: string
          department_id?: string | null
          id?: string
          is_edited?: boolean
          notes?: string | null
          produced_qty?: number
          product_id?: string | null
          product_name?: string
          record_number?: string | null
          status?: string
          total_production_cost?: number
          unit?: string | null
          unit_cost?: number
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "production_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_records_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_records_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_records_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          branch_id: string | null
          company_id: string
          created_at: string
          email: string
          full_name: string
          id: string
          job_role_id: string | null
          permissions: string[]
          phone: string | null
          pos_password: string | null
          role: string
          status: string
          subscription_end: string | null
          subscription_minutes: number | null
          subscription_start: string | null
          subscription_type: string | null
          updated_at: string
          user_code: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          branch_id?: string | null
          company_id: string
          created_at?: string
          email: string
          full_name: string
          id?: string
          job_role_id?: string | null
          permissions?: string[]
          phone?: string | null
          pos_password?: string | null
          role?: string
          status?: string
          subscription_end?: string | null
          subscription_minutes?: number | null
          subscription_start?: string | null
          subscription_type?: string | null
          updated_at?: string
          user_code?: string | null
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          branch_id?: string | null
          company_id?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          job_role_id?: string | null
          permissions?: string[]
          phone?: string | null
          pos_password?: string | null
          role?: string
          status?: string
          subscription_end?: string | null
          subscription_minutes?: number | null
          subscription_start?: string | null
          subscription_type?: string | null
          updated_at?: string
          user_code?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_job_role_id_fkey"
            columns: ["job_role_id"]
            isOneToOne: false
            referencedRelation: "job_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_items: {
        Row: {
          discount_amount: number
          discount_type: string
          discount_value: number
          id: string
          name: string
          net_total: number
          purchase_order_id: string
          quantity: number
          stock_item_id: string | null
          total: number
          unit: string
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          discount_amount?: number
          discount_type?: string
          discount_value?: number
          id?: string
          name: string
          net_total?: number
          purchase_order_id: string
          quantity?: number
          stock_item_id?: string | null
          total?: number
          unit: string
          unit_cost?: number
        }
        Update: {
          discount_amount?: number
          discount_type?: string
          discount_value?: number
          id?: string
          name?: string
          net_total?: number
          purchase_order_id?: string
          quantity?: number
          stock_item_id?: string | null
          total?: number
          unit?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_items_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_items_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          branch_id: string | null
          company_id: string
          created_at: string
          creator_name: string | null
          date: string
          department_id: string | null
          due_date: string | null
          id: string
          invoice_discount_amount: number
          invoice_discount_type: string
          invoice_discount_value: number
          invoice_number: string | null
          is_edited: boolean | null
          items_discount_total: number
          net_total: number
          notes: string | null
          paid_amount: number
          payment_type: string
          status: string
          supplier_id: string | null
          supplier_name: string
          total_amount: number
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          company_id: string
          created_at?: string
          creator_name?: string | null
          date?: string
          department_id?: string | null
          due_date?: string | null
          id?: string
          invoice_discount_amount?: number
          invoice_discount_type?: string
          invoice_discount_value?: number
          invoice_number?: string | null
          is_edited?: boolean | null
          items_discount_total?: number
          net_total?: number
          notes?: string | null
          paid_amount?: number
          payment_type?: string
          status?: string
          supplier_id?: string | null
          supplier_name: string
          total_amount?: number
          warehouse_id?: string | null
        }
        Update: {
          branch_id?: string | null
          company_id?: string
          created_at?: string
          creator_name?: string | null
          date?: string
          department_id?: string | null
          due_date?: string | null
          id?: string
          invoice_discount_amount?: number
          invoice_discount_type?: string
          invoice_discount_value?: number
          invoice_number?: string | null
          is_edited?: boolean | null
          items_discount_total?: number
          net_total?: number
          notes?: string | null
          paid_amount?: number
          payment_type?: string
          status?: string
          supplier_id?: string | null
          supplier_name?: string
          total_amount?: number
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_ingredients: {
        Row: {
          id: string
          qty: number
          recipe_id: string
          stock_item_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          qty?: number
          recipe_id: string
          stock_item_id: string
        }
        Update: {
          id?: string
          qty?: number
          recipe_id?: string
          stock_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          branch_id: string | null
          company_id: string
          id: string
          last_updated: string
          menu_item_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          company_id: string
          id?: string
          last_updated?: string
          menu_item_id: string
        }
        Update: {
          branch_id?: string | null
          company_id?: string
          id?: string
          last_updated?: string
          menu_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "pos_items"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_item_branch_costs: {
        Row: {
          avg_cost: number
          branch_id: string
          company_id: string
          created_at: string
          current_stock: number
          id: string
          stock_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avg_cost?: number
          branch_id: string
          company_id: string
          created_at?: string
          current_stock?: number
          id?: string
          stock_item_id: string
          updated_at?: string
        }
        Update: {
          avg_cost?: number
          branch_id?: string
          company_id?: string
          created_at?: string
          current_stock?: number
          id?: string
          stock_item_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      stock_item_branch_prices: {
        Row: {
          branch_id: string
          company_id: string
          created_at: string
          id: string
          manual_base_price: number | null
          stock_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          company_id: string
          created_at?: string
          id?: string
          manual_base_price?: number | null
          stock_item_id: string
          updated_at?: string
        }
        Update: {
          branch_id?: string
          company_id?: string
          created_at?: string
          id?: string
          manual_base_price?: number | null
          stock_item_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_item_branch_prices_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_item_branch_prices_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_item_categories: {
        Row: {
          category_id: string
          company_id: string
          created_at: string
          id: string
          stock_item_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          company_id: string
          created_at?: string
          id?: string
          stock_item_id: string
        }
        Update: {
          category_id?: string
          company_id?: string
          created_at?: string
          id?: string
          stock_item_id?: string
        }
        Relationships: []
      }
      stock_item_departments: {
        Row: {
          company_id: string
          created_at: string
          department_id: string
          id: string
          stock_item_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          department_id: string
          id?: string
          stock_item_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          department_id?: string
          id?: string
          stock_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_item_departments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_item_departments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_item_departments_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_item_locations: {
        Row: {
          branch_id: string | null
          company_id: string
          created_at: string
          id: string
          stock_item_id: string
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          company_id: string
          created_at?: string
          id?: string
          stock_item_id: string
          warehouse_id?: string | null
        }
        Update: {
          branch_id?: string | null
          company_id?: string
          created_at?: string
          id?: string
          stock_item_id?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_item_locations_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_item_locations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_item_locations_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_item_locations_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_item_supply_pricing: {
        Row: {
          auto_calculate: boolean
          company_id: string
          created_at: string
          id: string
          is_available_for_transfer: boolean
          last_calculated_at: string | null
          manual_base_price: number | null
          manual_overhead_share: number
          manual_transport_share: number
          manufacturing_cost: number
          package_size: number
          packaging_cost: number
          packaging_type: string
          stock_item_id: string
          supply_type: string
          unit_volume: number
          unit_weight: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_calculate?: boolean
          company_id: string
          created_at?: string
          id?: string
          is_available_for_transfer?: boolean
          last_calculated_at?: string | null
          manual_base_price?: number | null
          manual_overhead_share?: number
          manual_transport_share?: number
          manufacturing_cost?: number
          package_size?: number
          packaging_cost?: number
          packaging_type?: string
          stock_item_id: string
          supply_type?: string
          unit_volume?: number
          unit_weight?: number
          updated_at?: string
        }
        Update: {
          auto_calculate?: boolean
          company_id?: string
          created_at?: string
          id?: string
          is_available_for_transfer?: boolean
          last_calculated_at?: string | null
          manual_base_price?: number | null
          manual_overhead_share?: number
          manual_transport_share?: number
          manufacturing_cost?: number
          package_size?: number
          packaging_cost?: number
          packaging_type?: string
          stock_item_id?: string
          supply_type?: string
          unit_volume?: number
          unit_weight?: number
          updated_at?: string
        }
        Relationships: []
      }
      stock_items: {
        Row: {
          active: boolean
          avg_cost: number
          category_id: string | null
          code: string | null
          company_id: string
          conversion_factor: number | null
          created_at: string
          current_stock: number
          department_id: string | null
          id: string
          is_consumable: boolean
          max_level: number
          menu_engineering_class: string | null
          min_level: number
          name: string
          recipe_unit: string | null
          reorder_level: number
          standard_cost: number
          stock_unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          avg_cost?: number
          category_id?: string | null
          code?: string | null
          company_id: string
          conversion_factor?: number | null
          created_at?: string
          current_stock?: number
          department_id?: string | null
          id?: string
          is_consumable?: boolean
          max_level?: number
          menu_engineering_class?: string | null
          min_level?: number
          name: string
          recipe_unit?: string | null
          reorder_level?: number
          standard_cost?: number
          stock_unit?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          avg_cost?: number
          category_id?: string | null
          code?: string | null
          company_id?: string
          conversion_factor?: number | null
          created_at?: string
          current_stock?: number
          department_id?: string | null
          id?: string
          is_consumable?: boolean
          max_level?: number
          menu_engineering_class?: string | null
          min_level?: number
          name?: string
          recipe_unit?: string | null
          reorder_level?: number
          standard_cost?: number
          stock_unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "inventory_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_items_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      stocktake_edit_history: {
        Row: {
          changes: NonNullable<Json>
          edited_at: string
          editor_name: string | null
          id: string
          stocktake_id: string
        }
        ComputedFields: never
        Insert: {
          changes?: NonNullable<Json>
          edited_at?: string
          editor_name?: string | null
          id?: string
          stocktake_id: string
        }
        Update: {
          changes?: NonNullable<Json>
          edited_at?: string
          editor_name?: string | null
          id?: string
          stocktake_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stocktake_edit_history_stocktake_id_fkey"
            columns: ["stocktake_id"]
            isOneToOne: false
            referencedRelation: "stocktakes"
            referencedColumns: ["id"]
          },
        ]
      }
      stocktake_items: {
        Row: {
          avg_cost: number
          book_qty: number
          counted_qty: number
          id: string
          stock_item_id: string | null
          stocktake_id: string
        }
        ComputedFields: never
        Insert: {
          avg_cost?: number
          book_qty?: number
          counted_qty?: number
          id?: string
          stock_item_id?: string | null
          stocktake_id: string
        }
        Update: {
          avg_cost?: number
          book_qty?: number
          counted_qty?: number
          id?: string
          stock_item_id?: string | null
          stocktake_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stocktake_items_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktake_items_stocktake_id_fkey"
            columns: ["stocktake_id"]
            isOneToOne: false
            referencedRelation: "stocktakes"
            referencedColumns: ["id"]
          },
        ]
      }
      stocktakes: {
        Row: {
          branch_id: string | null
          company_id: string
          created_at: string
          creator_name: string | null
          date: string
          department_id: string | null
          id: string
          is_edited: boolean
          manual_data: Json | null
          notes: string | null
          record_number: string | null
          status: string
          total_actual_value: number
          type: string
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          company_id: string
          created_at?: string
          creator_name?: string | null
          date?: string
          department_id?: string | null
          id?: string
          is_edited?: boolean
          manual_data?: Json | null
          notes?: string | null
          record_number?: string | null
          status?: string
          total_actual_value?: number
          type?: string
          warehouse_id?: string | null
        }
        Update: {
          branch_id?: string | null
          company_id?: string
          created_at?: string
          creator_name?: string | null
          date?: string
          department_id?: string | null
          id?: string
          is_edited?: boolean
          manual_data?: Json | null
          notes?: string | null
          record_number?: string | null
          status?: string
          total_actual_value?: number
          type?: string
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stocktakes_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktakes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktakes_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocktakes_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      storage_types: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "storage_types_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          creator_name: string | null
          id: string
          notes: string | null
          payment_date: string
          payment_method: string
          purchase_order_id: string | null
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          creator_name?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string
          purchase_order_id?: string | null
          supplier_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          creator_name?: string | null
          id?: string
          notes?: string | null
          payment_date?: string
          payment_method?: string
          purchase_order_id?: string | null
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          active: boolean
          address: string | null
          code: string | null
          company_id: string
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          opening_balance: number
          opening_balance_date: string | null
          payment_terms: string | null
          phone: string | null
          tax_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          code?: string | null
          company_id: string
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          opening_balance?: number
          opening_balance_date?: string | null
          payment_terms?: string | null
          phone?: string | null
          tax_id?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          code?: string | null
          company_id?: string
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          opening_balance?: number
          opening_balance_date?: string | null
          payment_terms?: string | null
          phone?: string | null
          tax_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          admin_reply: string | null
          admin_reply_at: string | null
          company_code: string
          company_id: string
          company_name: string
          created_at: string
          id: string
          is_reply_read: boolean
          message: string
          sender_id: string
          sender_name: string
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          admin_reply_at?: string | null
          company_code: string
          company_id: string
          company_name: string
          created_at?: string
          id?: string
          is_reply_read?: boolean
          message: string
          sender_id: string
          sender_name: string
          status?: string
          subject: string
        }
        Update: {
          admin_reply?: string | null
          admin_reply_at?: string | null
          company_code?: string
          company_id?: string
          company_name?: string
          created_at?: string
          id?: string
          is_reply_read?: boolean
          message?: string
          sender_id?: string
          sender_name?: string
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_items: {
        Row: {
          avg_cost: number
          code: string | null
          current_stock: number
          id: string
          name: string
          quantity: number
          stock_item_id: string | null
          total_cost: number
          transfer_id: string
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          avg_cost?: number
          code?: string | null
          current_stock?: number
          id?: string
          name: string
          quantity?: number
          stock_item_id?: string | null
          total_cost?: number
          transfer_id: string
          unit?: string | null
        }
        Update: {
          avg_cost?: number
          code?: string | null
          current_stock?: number
          id?: string
          name?: string
          quantity?: number
          stock_item_id?: string | null
          total_cost?: number
          transfer_id?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transfer_items_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_items_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_pricing_breakdown: {
        Row: {
          base_cost: number
          company_id: string
          created_at: string
          final_unit_price: number
          id: string
          loading_cost: number
          manufacturing_cost: number
          packaging_cost: number
          profit_amount: number
          transfer_item_id: string
          transport_cost: number
        }
        ComputedFields: never
        Insert: {
          base_cost?: number
          company_id: string
          created_at?: string
          final_unit_price?: number
          id?: string
          loading_cost?: number
          manufacturing_cost?: number
          packaging_cost?: number
          profit_amount?: number
          transfer_item_id: string
          transport_cost?: number
        }
        Update: {
          base_cost?: number
          company_id?: string
          created_at?: string
          final_unit_price?: number
          id?: string
          loading_cost?: number
          manufacturing_cost?: number
          packaging_cost?: number
          profit_amount?: number
          transfer_item_id?: string
          transport_cost?: number
        }
        Relationships: []
      }
      transfers: {
        Row: {
          company_id: string
          created_at: string
          creator_name: string | null
          date: string
          destination_department_id: string | null
          destination_id: string | null
          destination_name: string | null
          id: string
          is_edited: boolean
          loading_cost: number
          notes: string | null
          overhead_amount: number
          overhead_rate_applied: number
          record_number: string | null
          source_department_id: string | null
          source_id: string | null
          source_name: string | null
          status: string
          total_cost: number
          transportation_cost: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          creator_name?: string | null
          date?: string
          destination_department_id?: string | null
          destination_id?: string | null
          destination_name?: string | null
          id?: string
          is_edited?: boolean
          loading_cost?: number
          notes?: string | null
          overhead_amount?: number
          overhead_rate_applied?: number
          record_number?: string | null
          source_department_id?: string | null
          source_id?: string | null
          source_name?: string | null
          status?: string
          total_cost?: number
          transportation_cost?: number
        }
        Update: {
          company_id?: string
          created_at?: string
          creator_name?: string | null
          date?: string
          destination_department_id?: string | null
          destination_id?: string | null
          destination_name?: string | null
          id?: string
          is_edited?: boolean
          loading_cost?: number
          notes?: string | null
          overhead_amount?: number
          overhead_rate_applied?: number
          record_number?: string | null
          source_department_id?: string | null
          source_id?: string | null
          source_name?: string | null
          status?: string
          total_cost?: number
          transportation_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "transfers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_destination_department_id_fkey"
            columns: ["destination_department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfers_source_department_id_fkey"
            columns: ["source_department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      trial_leads: {
        Row: {
          admin_notes: string | null
          branches_count: number | null
          city: string | null
          company_id: string | null
          contact_name: string
          created_at: string
          current_system: string | null
          email: string
          id: string
          last_contact_at: string | null
          phone: string
          restaurant_name: string
          status: string
          trial_end_date: string | null
          trial_start_date: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          branches_count?: number | null
          city?: string | null
          company_id?: string | null
          contact_name: string
          created_at?: string
          current_system?: string | null
          email: string
          id?: string
          last_contact_at?: string | null
          phone: string
          restaurant_name: string
          status?: string
          trial_end_date?: string | null
          trial_start_date?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          admin_notes?: string | null
          branches_count?: number | null
          city?: string | null
          company_id?: string | null
          contact_name?: string
          created_at?: string
          current_system?: string | null
          email?: string
          id?: string
          last_contact_at?: string | null
          phone?: string
          restaurant_name?: string
          status?: string
          trial_end_date?: string | null
          trial_start_date?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trial_leads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          company_id: string
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      variance_item_notes: {
        Row: {
          action_status: string
          branch_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          period_from: string | null
          period_to: string | null
          stock_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_status?: string
          branch_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          period_from?: string | null
          period_to?: string | null
          stock_item_id: string
          updated_at?: string
        }
        Update: {
          action_status?: string
          branch_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          period_from?: string | null
          period_to?: string | null
          stock_item_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      warehouse_branches: {
        Row: {
          branch_id: string
          created_at: string
          id: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          created_at?: string
          id?: string
          warehouse_id: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          id?: string
          warehouse_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouse_branches_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouse_branches_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
      warehouse_overhead_expenses: {
        Row: {
          company_id: string
          created_at: string
          expense_name: string
          id: string
          is_active: boolean
          monthly_amount: number
          pool_id: string | null
          updated_at: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          expense_name: string
          id?: string
          is_active?: boolean
          monthly_amount?: number
          pool_id?: string | null
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          expense_name?: string
          id?: string
          is_active?: boolean
          monthly_amount?: number
          pool_id?: string | null
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: []
      }
      warehouse_overhead_monthly_rates: {
        Row: {
          company_id: string
          created_at: string
          expenses_total: number
          id: string
          month: string
          notes: string | null
          pool_id: string | null
          rate: number
          status: string
          transfers_total: number
          updated_at: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          expenses_total?: number
          id?: string
          month: string
          notes?: string | null
          pool_id?: string | null
          rate?: number
          status?: string
          transfers_total?: number
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          expenses_total?: number
          id?: string
          month?: string
          notes?: string | null
          pool_id?: string | null
          rate?: number
          status?: string
          transfers_total?: number
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: []
      }
      warehouse_overhead_pools: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          pool_type: string
          updated_at: string
          warehouse_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          pool_type?: string
          updated_at?: string
          warehouse_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          pool_type?: string
          updated_at?: string
          warehouse_id?: string
        }
        Relationships: []
      }
      warehouses: {
        Row: {
          active: boolean
          branch_id: string | null
          classification: string | null
          code: string | null
          company_id: string
          created_at: string
          estimated_overhead_rate: number
          id: string
          manager_id: string | null
          name: string
          overhead_allocation_method: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          branch_id?: string | null
          classification?: string | null
          code?: string | null
          company_id: string
          created_at?: string
          estimated_overhead_rate?: number
          id?: string
          manager_id?: string | null
          name: string
          overhead_allocation_method?: string
        }
        Update: {
          active?: boolean
          branch_id?: string | null
          classification?: string | null
          code?: string | null
          company_id?: string
          created_at?: string
          estimated_overhead_rate?: number
          id?: string
          manager_id?: string | null
          name?: string
          overhead_allocation_method?: string
        }
        Relationships: [
          {
            foreignKeyName: "warehouses_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "warehouses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      waste_edit_history: {
        Row: {
          changes: NonNullable<Json>
          edited_at: string
          editor_name: string | null
          id: string
          waste_record_id: string
        }
        ComputedFields: never
        Insert: {
          changes?: NonNullable<Json>
          edited_at?: string
          editor_name?: string | null
          id?: string
          waste_record_id: string
        }
        Update: {
          changes?: NonNullable<Json>
          edited_at?: string
          editor_name?: string | null
          id?: string
          waste_record_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waste_edit_history_waste_record_id_fkey"
            columns: ["waste_record_id"]
            isOneToOne: false
            referencedRelation: "waste_records"
            referencedColumns: ["id"]
          },
        ]
      }
      waste_items: {
        Row: {
          cost: number
          id: string
          name: string
          quantity: number
          reason: string | null
          source_product: string | null
          stock_item_id: string | null
          unit: string | null
          waste_record_id: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          id?: string
          name: string
          quantity?: number
          reason?: string | null
          source_product?: string | null
          stock_item_id?: string | null
          unit?: string | null
          waste_record_id: string
        }
        Update: {
          cost?: number
          id?: string
          name?: string
          quantity?: number
          reason?: string | null
          source_product?: string | null
          stock_item_id?: string | null
          unit?: string | null
          waste_record_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waste_items_stock_item_id_fkey"
            columns: ["stock_item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_items_waste_record_id_fkey"
            columns: ["waste_record_id"]
            isOneToOne: false
            referencedRelation: "waste_records"
            referencedColumns: ["id"]
          },
        ]
      }
      waste_records: {
        Row: {
          branch_id: string | null
          branch_name: string | null
          company_id: string
          created_at: string
          creator_name: string | null
          date: string
          department_id: string | null
          id: string
          is_edited: boolean
          notes: string | null
          record_number: string | null
          status: string
          total_cost: number
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          branch_name?: string | null
          company_id: string
          created_at?: string
          creator_name?: string | null
          date?: string
          department_id?: string | null
          id?: string
          is_edited?: boolean
          notes?: string | null
          record_number?: string | null
          status?: string
          total_cost?: number
          warehouse_id?: string | null
        }
        Update: {
          branch_id?: string | null
          branch_name?: string | null
          company_id?: string
          created_at?: string
          creator_name?: string | null
          date?: string
          department_id?: string | null
          id?: string
          is_edited?: boolean
          notes?: string | null
          record_number?: string | null
          status?: string
          total_cost?: number
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "waste_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_records_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waste_records_warehouse_id_fkey"
            columns: ["warehouse_id"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      current_user_has_pos_password: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      expire_ended_trials: { Args: Record<PropertyKey, never>; Returns: number }
      generate_branch_code: { Args: { p_company_id: string }; Returns: string }
      generate_category_code:
        | { Args: { p_company_id: string }; Returns: string }
        | {
            Args: { p_branch_id: string; p_company_id: string }
            Returns: string
          }
      generate_cost_adjustment_number: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_department_code: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_inventory_category_code: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_invoice_number: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_item_code: {
        Args: { p_branch_id?: string; p_company_id: string }
        Returns: string
      }
      generate_offer_code: { Args: { p_company_id: string }; Returns: string }
      generate_production_record_number: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_purchase_invoice_number: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_return_number: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_shift_definition_code: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_shift_number: { Args: { p_company_id: string }; Returns: string }
      generate_stock_item_code: {
        Args: { p_company_id: string; p_identifier_code: string }
        Returns: string
      }
      generate_stocktake_number: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_supplier_code: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_transfer_number: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_user_code: { Args: { p_company_id: string }; Returns: string }
      generate_warehouse_code: {
        Args: { p_company_id: string }
        Returns: string
      }
      generate_waste_record_number: {
        Args: { p_company_id: string }
        Returns: string
      }
      get_actual_global_stock: {
        Args: { p_stock_item_id: string }
        Returns: number
      }
      get_company_profiles_directory: {
        Args: { _company_id: string }
        Returns: {
          branch_id: string
          company_id: string
          full_name: string
          id: string
          job_role_id: string
          status: string
          user_code: string
          user_id: string
        }[]
      }
      get_company_shift_definitions: {
        Args: { _company_id: string }
        Returns: {
          active: boolean
          cashier_profile_id: string
          company_id: string
          created_at: string
          definition_code: string
          has_password: boolean
          id: string
          shift_name: string
        }[]
      }
      get_user_company_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_user_roles: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_company_admin: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      is_company_admin_or_owner: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      is_company_expired: { Args: { _company_id: string }; Returns: boolean }
      is_company_owner: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      save_production_with_costs: {
        Args: {
          p_changes?: Json
          p_cost_updates: Json
          p_editor_name?: string
          p_ingredients: Json
          p_record: Json
          p_record_id: string
        }
        Returns: string
      }
      verify_own_pos_password: { Args: { _password: string }; Returns: boolean }
      verify_shift_definition_password: {
        Args: { _definition_id: string; _password: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "user"
        | "manager"
        | "owner"
        | "accountant"
        | "support"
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
    Enums: {
      app_role: ["admin", "user", "manager", "owner", "accountant", "support"],
    },
  },
} as const
