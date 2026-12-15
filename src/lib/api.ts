import { supabase } from './supabase';
import type { MenuItem, OrderItem, PersonOrder, Session } from '../types';
import type { Person } from './spaces';

interface SessionRow {
  id: string;
  code: string;
  title: string;
  status: 'open' | 'closed';
  deadline: string | null;
  mobile_money_info: string | null;
  mobile_money_link: string | null;
  menu: MenuItem[];
  created_at: string;
}

interface OrderRow {
  id: string;
  person_name: string;
  whatsapp_phone?: string | null;
  items: OrderItem[];
  note: string | null;
  paid: boolean;
  amount_given: number | null;
  created_at: string;
  by_organizer: boolean;
}

function toSession(row: SessionRow): Session {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    status: row.status,
    deadline: row.deadline ? new Date(row.deadline).getTime() : undefined,
    mobileMoneyInfo: row.mobile_money_info ?? undefined,
    mobileMoneyLink: row.mobile_money_link ?? undefined,
    menu: Array.isArray(row.menu) ? row.menu : [],
    createdAt: new Date(row.created_at).getTime(),
  };
}

function toOrder(row: OrderRow): PersonOrder {
  return {
    id: row.id,
    personName: row.person_name,
    whatsappPhone: row.whatsapp_phone ?? undefined,
    items: Array.isArray(row.items) ? row.items : [],
    note: row.note ?? undefined,
    paid: row.paid,
    amountGiven: row.amount_given ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
    byOrganizer: row.by_organizer,
  };
}

export class ApiError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

/** Le PIN enregistré n'est plus bon (ou trop d'essais) : inutile d'insister. */
export function isPinError(err: unknown): boolean {
  return err instanceof ApiError && (err.code === 'PIN_INCORRECT' || err.code === 'PIN_LOCKED');
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Connexion impossible.';
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.');
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const offline = /fetch|network/i.test(error.message);
    throw new ApiError(
      offline ? 'Connexion impossible. Vérifie ton réseau et réessaie.' : error.message,
      error.code,
    );
  }
  return data as T;
}

type CartLine = Pick<OrderItem, 'menuItemId' | 'quantity'>;

export interface SessionPatch {
  title?: string;
  status?: 'open' | 'closed';
  deadline?: number | null;
  mobileMoneyInfo?: string | null;
  mobileMoneyLink?: string | null;
  menu?: MenuItem[];
  newPin?: string;
}

export const api = {
  async getSession(code: string) {
    return toSession(await rpc<SessionRow>('get_session', { p_code: code }));
  },

  async getMyOrders(code: string, token: string) {
    const rows = await rpc<OrderRow[]>('get_my_orders', {
      p_code: code,
      p_client_token: token,
    });
    return rows.map(toOrder);
  },

  async placeMyOrder(code: string, person: Person, items: CartLine[], note: string) {
    return toOrder(
      await rpc<OrderRow>('place_my_order', {
        p_code: code,
        p_client_token: person.token,
        p_person_name: person.name,
        p_whatsapp_phone: person.phone,
        p_items: items,
        p_note: note,
      }),
    );
  },

  async updateMyOrder(
    code: string,
    token: string,
    orderId: string,
    items: CartLine[],
    note: string,
  ) {
    return toOrder(
      await rpc<OrderRow>('update_my_order', {
        p_code: code,
        p_client_token: token,
        p_order_id: orderId,
        p_items: items,
        p_note: note,
      }),
    );
  },

  async createSession(input: {
    title: string;
    pin: string;
    menu: MenuItem[];
    deadline?: number;
    mobileMoneyInfo?: string;
    mobileMoneyLink?: string;
  }) {
    return toSession(
      await rpc<SessionRow>('create_session', {
        p_title: input.title,
        p_pin: input.pin,
        p_menu: input.menu,
        p_deadline: input.deadline ? new Date(input.deadline).toISOString() : null,
        p_mobile_money_info: input.mobileMoneyInfo ?? null,
        p_mobile_money_link: input.mobileMoneyLink ?? null,
      }),
    );
  },

  async adminGet(code: string, pin: string) {
    const data = await rpc<{ session: SessionRow; orders: OrderRow[] }>(
      'admin_get',
      { p_code: code, p_pin: pin },
    );
    return { session: toSession(data.session), orders: data.orders.map(toOrder) };
  },

  async adminPlaceOrder(
    code: string,
    pin: string,
    personName: string,
    items: CartLine[],
    whatsappPhone: string | undefined,
    note: string | undefined,
    paid: boolean,
  ) {
    return toOrder(
      await rpc<OrderRow>('admin_place_order', {
        p_code: code,
        p_pin: pin,
        p_person_name: personName,
        p_items: items,
        p_whatsapp_phone: whatsappPhone ?? null,
        p_note: note ?? null,
        p_paid: paid,
      }),
    );
  },

  async adminUpdateOrder(
    code: string,
    pin: string,
    orderId: string,
    patch: { paid?: boolean; amountGiven?: number | null },
  ) {
    const dbPatch: Record<string, unknown> = {};
    if (patch.paid !== undefined) dbPatch.paid = patch.paid;
    if (patch.amountGiven !== undefined) dbPatch.amount_given = patch.amountGiven;
    await rpc('admin_update_order', {
      p_code: code,
      p_pin: pin,
      p_order_id: orderId,
      p_patch: dbPatch,
    });
  },

  async adminDeleteOrder(code: string, pin: string, orderId: string) {
    await rpc('admin_delete_order', { p_code: code, p_pin: pin, p_order_id: orderId });
  },

  async adminClearOrders(code: string, pin: string) {
    await rpc('admin_clear_orders', { p_code: code, p_pin: pin });
  },

  async adminUpdateSession(
    code: string,
    pin: string,
    patch: SessionPatch,
  ) {
    const dbPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.status !== undefined) dbPatch.status = patch.status;
    if (patch.deadline !== undefined)
      dbPatch.deadline = patch.deadline ? new Date(patch.deadline).toISOString() : null;
    if (patch.mobileMoneyInfo !== undefined) dbPatch.mobile_money_info = patch.mobileMoneyInfo;
    if (patch.mobileMoneyLink !== undefined) dbPatch.mobile_money_link = patch.mobileMoneyLink;
    if (patch.menu !== undefined) dbPatch.menu = patch.menu;
    if (patch.newPin !== undefined) dbPatch.new_pin = patch.newPin;
    return toSession(
      await rpc<SessionRow>('admin_update_session', {
        p_code: code,
        p_pin: pin,
        p_patch: dbPatch,
      }),
    );
  },
};

/** S'abonne aux « pings » temps réel d'une session. Retourne la fonction de désabonnement. */
export function subscribeToSession(code: string, onChange: () => void): () => void {
  if (!supabase) return () => {};
  const client = supabase;
  const channel = client
    .channel(`ana:${code}`)
    .on('broadcast', { event: 'changed' }, onChange)
    .subscribe();
  return () => {
    client.removeChannel(channel);
  };
}
