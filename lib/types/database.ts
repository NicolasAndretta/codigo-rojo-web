export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          role: "admin" | "client";
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name?: string | null;
          role?: "admin" | "client";
          created_at?: string;
        };
        Update: {
          full_name?: string | null;
          role?: "admin" | "client";
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: number;
          name: string;
          slug: string;
          parent_id: number | null;
          display_order: number;
          created_at: string;
        };
        Insert: {
          id?: never;
          name: string;
          slug: string;
          parent_id?: number | null;
          display_order?: number;
          created_at?: string;
        };
        Update: {
          name?: string;
          slug?: string;
          parent_id?: number | null;
          display_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            referencedRelation: "categories";
            referencedColumns: ["id"];
          }
        ];
      };
      products: {
        Row: {
          id: number;
          name: string;
          description: string | null;
          price: number;
          category_id: number | null;
          images: string[];
          is_active: boolean;
          precio_transferencia: number | null;
          /** La dirección de la ficha: /producto/<slug>. La pone la base (migración 017). */
          slug: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          name: string;
          description?: string | null;
          price: number;
          category_id?: number | null;
          images?: string[];
          is_active?: boolean;
          precio_transferencia?: number | null;
          slug?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          name?: string;
          description?: string | null;
          price?: number;
          category_id?: number | null;
          images?: string[];
          is_active?: boolean;
          precio_transferencia?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            referencedRelation: "categories";
            referencedColumns: ["id"];
          }
        ];
      };
      product_variants: {
        Row: {
          id: number;
          product_id: number;
          size: "XS" | "S" | "M" | "L" | "XL" | "XXL" | "34" | "36" | "38" | "40" | "42" | "44" | "46" | "48" | "50" | "1" | "2" | "3" | "4" | "5" | "Único";
          stock: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          product_id: number;
          size: "XS" | "S" | "M" | "L" | "XL" | "XXL" | "34" | "36" | "38" | "40" | "42" | "44" | "46" | "48" | "50" | "1" | "2" | "3" | "4" | "5" | "Único";
          stock?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          stock?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey";
            columns: ["product_id"];
            referencedRelation: "products";
            referencedColumns: ["id"];
          }
        ];
      };
      orders: {
        Row: {
          id: number;
          user_id: string | null;
          status: "pending" | "paid" | "preparing" | "shipped" | "delivered" | "cancelled";
          total: number;
          delivery_type: "pickup" | "delivery" | null;
          delivery_point: "haedo" | "ramos_mejia" | "domicilio" | null;
          delivery_address: string | null;
          delivery_notes: string | null;
          customer_name: string | null;
          customer_phone: string | null;
          customer_email: string | null;
          coupon_discount_id: number | null;
          mp_payment_id: string | null;
          mp_preference_id: string | null;
          stock_insuficiente: boolean;
          medio_pago: MedioPago;
          monto_a_transferir: number | null;
          vence_el: string | null;
          stock_reservado: boolean;
          token_publico: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          user_id?: string | null;
          status?: "pending" | "paid" | "preparing" | "shipped" | "delivered" | "cancelled";
          total: number;
          delivery_type?: "pickup" | "delivery" | null;
          delivery_point?: "haedo" | "ramos_mejia" | "domicilio" | null;
          delivery_address?: string | null;
          delivery_notes?: string | null;
          customer_name?: string | null;
          customer_phone?: string | null;
          customer_email?: string | null;
          coupon_discount_id?: number | null;
          mp_payment_id?: string | null;
          mp_preference_id?: string | null;
          stock_insuficiente?: boolean;
          medio_pago?: MedioPago;
          monto_a_transferir?: number | null;
          vence_el?: string | null;
          stock_reservado?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          status?: "pending" | "paid" | "preparing" | "shipped" | "delivered" | "cancelled";
          delivery_point?: "haedo" | "ramos_mejia" | "domicilio" | null;
          delivery_address?: string | null;
          delivery_notes?: string | null;
          customer_name?: string | null;
          customer_phone?: string | null;
          customer_email?: string | null;
          coupon_discount_id?: number | null;
          mp_payment_id?: string | null;
          mp_preference_id?: string | null;
          medio_pago?: MedioPago;
          monto_a_transferir?: number | null;
          vence_el?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      order_items: {
        Row: {
          id: number;
          order_id: number;
          product_id: number;
          variant_id: number;
          quantity: number;
          unit_price: number;
        };
        Insert: {
          id?: never;
          order_id: number;
          product_id: number;
          variant_id: number;
          quantity: number;
          unit_price: number;
        };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            referencedRelation: "orders";
            referencedColumns: ["id"];
          }
        ];
      };
      shipping_addresses: {
        Row: {
          id: number;
          order_id: number;
          full_name: string;
          phone: string;
          street: string;
          number: string;
          floor_apt: string | null;
          localidad: string;
          provincia: string;
          codigo_postal: string;
          notes: string | null;
        };
        Insert: {
          id?: never;
          order_id: number;
          full_name: string;
          phone: string;
          street: string;
          number: string;
          floor_apt?: string | null;
          localidad: string;
          provincia: string;
          codigo_postal: string;
          notes?: string | null;
        };
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "shipping_addresses_order_id_fkey";
            columns: ["order_id"];
            referencedRelation: "orders";
            referencedColumns: ["id"];
          }
        ];
      };
      discounts: {
        Row: {
          id: number;
          scope: "product" | "category" | "coupon";
          value_type: "percent" | "fixed";
          value: number;
          target_product_id: number | null;
          target_category_id: number | null;
          code: string | null;
          starts_at: string | null;
          ends_at: string | null;
          max_uses: number | null;
          uses_count: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: never;
          scope: "product" | "category" | "coupon";
          value_type: "percent" | "fixed";
          value: number;
          target_product_id?: number | null;
          target_category_id?: number | null;
          code?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          max_uses?: number | null;
          uses_count?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          value_type?: "percent" | "fixed";
          value?: number;
          starts_at?: string | null;
          ends_at?: string | null;
          max_uses?: number | null;
          uses_count?: number;
          is_active?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "discounts_target_product_id_fkey";
            columns: ["target_product_id"];
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "discounts_target_category_id_fkey";
            columns: ["target_category_id"];
            referencedRelation: "categories";
            referencedColumns: ["id"];
          }
        ];
      };
      /** Migración 010. Solo el servidor (service role) la lee: tiene el token de la tienda. */
      arrepentimientos: {
        Row: {
          id: number;
          codigo: string;
          nombre: string;
          telefono: string;
          email: string | null;
          numero_pedido: string | null;
          motivo: string | null;
          estado: "nuevo" | "resuelto";
          creado_el: string;
          resuelto_el: string | null;
        };
        Insert: {
          codigo: string;
          nombre: string;
          telefono: string;
          email?: string | null;
          numero_pedido?: string | null;
          motivo?: string | null;
        };
        Update: {
          estado?: "nuevo" | "resuelto";
          resuelto_el?: string | null;
        };
        Relationships: [];
      };
      tienda_config: {
        Row: {
          id: number;
          transferencia_activa: boolean;
          efectivo_activo: boolean;
          descuento_transferencia: number;
          alias: string | null;
          titular: string | null;
          sena_porcentaje: number;
          horas_para_pagar: number;
          actualizada_el: string;
          /** Migración 014. Opcionales: sin la 014 no vienen. */
          anuncio_activo?: boolean;
          anuncio_mensajes?: string[];
          anuncio_descuento?: boolean;
        };
        Insert: {
          id?: number;
          transferencia_activa?: boolean;
          efectivo_activo?: boolean;
          descuento_transferencia?: number;
          alias?: string | null;
          titular?: string | null;
          sena_porcentaje?: number;
          horas_para_pagar?: number;
          actualizada_el?: string;
          anuncio_activo?: boolean;
          anuncio_mensajes?: string[];
          anuncio_descuento?: boolean;
        };
        Update: {
          transferencia_activa?: boolean;
          efectivo_activo?: boolean;
          descuento_transferencia?: number;
          alias?: string | null;
          titular?: string | null;
          sena_porcentaje?: number;
          horas_para_pagar?: number;
          actualizada_el?: string;
          anuncio_activo?: boolean;
          anuncio_mensajes?: string[];
          anuncio_descuento?: boolean;
        };
        Relationships: [];
      };
      mp_conexion: {
        Row: {
          id: number;
          mp_user_id: string;
          mp_nickname: string | null;
          mp_email: string | null;
          access_token: string;
          refresh_token: string | null;
          expires_at: string | null;
          conectada_el: string;
          actualizada_el: string;
        };
        Insert: {
          id?: number;
          mp_user_id: string;
          mp_nickname?: string | null;
          mp_email?: string | null;
          access_token: string;
          refresh_token?: string | null;
          expires_at?: string | null;
          conectada_el?: string;
          actualizada_el?: string;
        };
        Update: {
          mp_nickname?: string | null;
          mp_email?: string | null;
          access_token?: string;
          refresh_token?: string | null;
          expires_at?: string | null;
          actualizada_el?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      mark_order_paid: {
        Args: { p_order_id: number; p_payment_id: string };
        Returns: boolean;
      };
      /** true si revirtió; false si la orden ya no estaba en 'paid'. */
      mark_order_refunded: {
        Args: { p_order_id: number };
        Returns: boolean;
      };
      validate_coupon: {
        Args: { p_code: string };
        Returns: {
          id: number;
          value_type: "percent" | "fixed";
          value: number;
        }[];
      };
      redeem_coupon: {
        Args: { p_discount_id: number };
        Returns: undefined;
      };
      /** Migración 012. false si alguna prenda no alcanza (y no toca nada). */
      reservar_stock: {
        Args: { p_order_id: number };
        Returns: boolean;
      };
      confirmar_pago_manual: {
        Args: { p_order_id: number };
        Returns: boolean;
      };
      cancelar_reserva: {
        Args: { p_order_id: number };
        Returns: boolean;
      };
      /** Cuántos pedidos vencidos canceló. */
      vencer_reservas: {
        Args: Record<string, never>;
        Returns: number;
      };
    };
    Enums: {
      user_role: "admin" | "client";
      product_size: "XS" | "S" | "M" | "L" | "XL" | "XXL" | "34" | "36" | "38" | "40" | "42" | "44" | "46" | "48" | "50" | "1" | "2" | "3" | "4" | "5" | "Único";
      order_status: "pending" | "paid" | "preparing" | "shipped" | "delivered" | "cancelled";
      delivery_type: "pickup" | "delivery";
      delivery_point: "haedo" | "ramos_mejia" | "domicilio";
      discount_scope: "product" | "category" | "coupon";
      discount_value_type: "percent" | "fixed";
    };
    CompositeTypes: Record<string, never>;
  };
};

// Helpers de tipos para uso en componentes
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type ProductVariant = Database["public"]["Tables"]["product_variants"]["Row"];
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItem = Database["public"]["Tables"]["order_items"]["Row"];
export type ShippingAddress = Database["public"]["Tables"]["shipping_addresses"]["Row"];
export type Discount = Database["public"]["Tables"]["discounts"]["Row"];
export type Arrepentimiento = Database["public"]["Tables"]["arrepentimientos"]["Row"];
export type TiendaConfig = Database["public"]["Tables"]["tienda_config"]["Row"];

/** Cómo se paga un pedido (migración 012). */
export type MedioPago = "mercadopago" | "transferencia" | "efectivo";

export type ProductSize = Database["public"]["Enums"]["product_size"];
export type OrderStatus = Database["public"]["Enums"]["order_status"];
export type DeliveryType = Database["public"]["Enums"]["delivery_type"];
export type DeliveryPoint = Database["public"]["Enums"]["delivery_point"];
export type DiscountScope = Database["public"]["Enums"]["discount_scope"];
export type DiscountValueType = Database["public"]["Enums"]["discount_value_type"];

export type ProductWithVariants = Product & {
  variants: ProductVariant[];
  category: Category | null;
};

// Categoría con sus subcategorías anidadas (para el árbol de filtros/admin)
export type CategoryWithChildren = Category & {
  children: Category[];
};
