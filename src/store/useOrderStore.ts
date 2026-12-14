import { useCallback, useEffect, useState } from 'react';
import { INITIAL_MENU } from '../data/menu';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  MenuCategory,
  MenuItem,
  OrderItem,
  OrderSession,
  PersonOrder,
} from '../types';

const STORAGE_KEY_SESSIONS = 'ana_sessions_v2';
const STORAGE_KEY_ACTIVE_ID = 'ana_active_session_v2';
const STORAGE_KEY_MENU = 'ana_menu_v2';
const STORAGE_KEY_NAMES = 'ana_recent_names_v2';
const STORAGE_KEY_CLIENT_TOKEN = 'ana_client_token_v1';
const STORAGE_KEY_MOMO_DEFAULT = 'ana_momo_default_v1';

function generateSessionCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getOrCreateClientToken(): string {
  const existing = localStorage.getItem(STORAGE_KEY_CLIENT_TOKEN);
  if (existing) return existing;
  const fresh = crypto.randomUUID();
  localStorage.setItem(STORAGE_KEY_CLIENT_TOKEN, fresh);
  return fresh;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface CreateSessionOptions {
  title?: string;
  deadline?: number;
  mobileMoneyInfo?: string;
  mobileMoneyLink?: string;
  adminPin?: string;
}

function createDefaultLocalSession(
  opts: CreateSessionOptions = {},
  menu: MenuItem[] = INITIAL_MENU,
): OrderSession {
  const now = new Date();
  const dateLabel = now.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return {
    id: crypto.randomUUID(),
    code: generateSessionCode(),
    title: opts.title?.trim() || `Commande · ${dateLabel}`,
    createdAt: Date.now(),
    status: 'open',
    deadline: opts.deadline,
    mobileMoneyInfo: opts.mobileMoneyInfo?.trim() || undefined,
    mobileMoneyLink: opts.mobileMoneyLink?.trim() || undefined,
    adminPin: opts.adminPin?.trim() || '1234',
    menu,
    orders: [],
  };
}

interface DbSessionRow {
  id: string;
  code: string;
  title: string;
  status: 'open' | 'closed';
  deadline: string | null;
  mobile_money_info: string | null;
  mobile_money_link: string | null;
  admin_pin: string;
  menu: MenuItem[];
  created_at: string;
}

interface DbOrderRow {
  id: string;
  session_id: string;
  client_token: string;
  person_name: string;
  items: OrderItem[];
  note: string | null;
  paid: boolean;
  amount_given: number | null;
  created_at: string;
}

function mapDbOrder(row: DbOrderRow): PersonOrder {
  return {
    id: row.id,
    clientToken: row.client_token,
    personName: row.person_name,
    items: Array.isArray(row.items) ? row.items : [],
    note: row.note ?? undefined,
    paid: row.paid,
    amountGiven: row.amount_given ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
  };
}

function mapDbSession(row: DbSessionRow, orders: PersonOrder[]): OrderSession {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    status: row.status,
    deadline: row.deadline ? new Date(row.deadline).getTime() : undefined,
    mobileMoneyInfo: row.mobile_money_info ?? undefined,
    mobileMoneyLink: row.mobile_money_link ?? undefined,
    adminPin: row.admin_pin || '1234',
    menu: Array.isArray(row.menu) && row.menu.length > 0 ? row.menu : INITIAL_MENU,
    createdAt: new Date(row.created_at).getTime(),
    orders,
  };
}

export function useOrderStore() {
  const [clientToken] = useState<string>(() => getOrCreateClientToken());

  const [localMenu, setLocalMenu] = useState<MenuItem[]>(() =>
    loadJson<MenuItem[]>(STORAGE_KEY_MENU, INITIAL_MENU),
  );

  const [sessions, setSessions] = useState<OrderSession[]>(() => {
    if (isSupabaseConfigured) return [];
    const saved = loadJson<OrderSession[]>(STORAGE_KEY_SESSIONS, []);
    return saved.length > 0 ? saved : [createDefaultLocalSession()];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEY_ACTIVE_ID) || '';
  });

  const [recentNames, setRecentNames] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEY_NAMES, []),
  );

  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(null);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null;

  const menu = activeSession?.menu ?? localMenu;

  // Persist local state when in local mode
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_MENU, JSON.stringify(localMenu));
  }, [localMenu]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions));
    }
  }, [sessions]);

  useEffect(() => {
    if (activeSession) {
      localStorage.setItem(STORAGE_KEY_ACTIVE_ID, activeSession.id);
    }
  }, [activeSession]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_NAMES, JSON.stringify(recentNames));
  }, [recentNames]);

  // Load & subscribe to Supabase when configured
  const loadSupabaseSessionByCode = useCallback(async (code: string) => {
    if (!supabase) return null;
    const { data: sessionRow, error: sErr } = await supabase
      .from('sessions')
      .select('*')
      .eq('code', code.toUpperCase())
      .maybeSingle<DbSessionRow>();

    if (sErr) throw sErr;
    if (!sessionRow) return null;

    const { data: orderRows, error: oErr } = await supabase
      .from('orders')
      .select('*')
      .eq('session_id', sessionRow.id)
      .order('created_at', { ascending: false })
      .returns<DbOrderRow[]>();

    if (oErr) throw oErr;
    return mapDbSession(sessionRow, (orderRows ?? []).map(mapDbOrder));
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let cancelled = false;

    const init = async () => {
      setLoading(true);
      setSyncError(null);
      try {
        const params = new URLSearchParams(window.location.search);
        const urlCode = params.get('s')?.trim().toUpperCase();

        if (urlCode) {
          const found = await loadSupabaseSessionByCode(urlCode);
          if (!cancelled) {
            if (found) {
              setSessions([found]);
              setActiveSessionId(found.id);
            } else {
              setSyncError(`Session « ${urlCode} » introuvable.`);
            }
          }
        } else {
          // Load recent sessions
          const { data: sessionRows, error } = await supabase!
            .from('sessions')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(10)
            .returns<DbSessionRow[]>();

          if (error) throw error;

          if (sessionRows && sessionRows.length > 0) {
            const targetId =
              localStorage.getItem(STORAGE_KEY_ACTIVE_ID) || sessionRows[0].id;
            const activeRow =
              sessionRows.find((s) => s.id === targetId) ?? sessionRows[0];

            const { data: orderRows } = await supabase!
              .from('orders')
              .select('*')
              .eq('session_id', activeRow.id)
              .order('created_at', { ascending: false })
              .returns<DbOrderRow[]>();

            const mapped = sessionRows.map((row) =>
              mapDbSession(
                row,
                row.id === activeRow.id
                  ? (orderRows ?? []).map(mapDbOrder)
                  : [],
              ),
            );
            if (!cancelled) {
              setSessions(mapped);
              setActiveSessionId(activeRow.id);
            }
          } else {
            // Create initial session in Supabase
            const defaultMomo = loadJson<{ info?: string; link?: string }>(
              STORAGE_KEY_MOMO_DEFAULT,
              {},
            );
            const initial = createDefaultLocalSession(
              {
                mobileMoneyInfo: defaultMomo.info,
                mobileMoneyLink: defaultMomo.link,
              },
              INITIAL_MENU,
            );
            const { data: created, error: cErr } = await supabase!
              .from('sessions')
              .insert({
                code: initial.code,
                title: initial.title,
                status: initial.status,
                mobile_money_info: initial.mobileMoneyInfo ?? null,
                mobile_money_link: initial.mobileMoneyLink ?? null,
                admin_pin: initial.adminPin,
                menu: INITIAL_MENU,
              })
              .select('*')
              .single<DbSessionRow>();

            if (cErr) throw cErr;
            if (!cancelled && created) {
              const mapped = mapDbSession(created, []);
              setSessions([mapped]);
              setActiveSessionId(mapped.id);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setSyncError(
            err instanceof Error ? err.message : 'Erreur de connexion Supabase',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [loadSupabaseSessionByCode]);

  // Realtime subscription for activeSession
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !activeSession?.id) return;

    const sessionId = activeSession.id;

    // Fetch orders when switching activeSessionId
    supabase
      .from('orders')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .returns<DbOrderRow[]>()
      .then(({ data }) => {
        if (!data) return;
        const orders = data.map(mapDbOrder);
        setSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? { ...s, orders } : s)),
        );
      });

    const channel = supabase
      .channel(`ana-session-${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newOrder = mapDbOrder(payload.new as DbOrderRow);
            setSessions((prev) =>
              prev.map((s) => {
                if (s.id !== sessionId) return s;
                if (s.orders.some((o) => o.id === newOrder.id)) return s;
                return { ...s, orders: [newOrder, ...s.orders] };
              }),
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapDbOrder(payload.new as DbOrderRow);
            setSessions((prev) =>
              prev.map((s) =>
                s.id === sessionId
                  ? {
                      ...s,
                      orders: s.orders.map((o) =>
                        o.id === updated.id ? updated : o,
                      ),
                    }
                  : s,
              ),
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id: string }).id;
            setSessions((prev) =>
              prev.map((s) =>
                s.id === sessionId
                  ? {
                      ...s,
                      orders: s.orders.filter((o) => o.id !== deletedId),
                    }
                  : s,
              ),
            );
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'sessions',
          filter: `id=eq.${sessionId}`,
        },
        (payload) => {
          const row = payload.new as DbSessionRow;
          setSessions((prev) =>
            prev.map((s) =>
              s.id === sessionId ? mapDbSession(row, s.orders) : s,
            ),
          );
        },
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [activeSession?.id]);

  const rememberName = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setRecentNames((prev) => {
      const filtered = prev.filter(
        (n) => n.toLowerCase() !== clean.toLowerCase(),
      );
      return [clean, ...filtered].slice(0, 16);
    });
  };

  const addOrder = async (
    personName: string,
    items: OrderItem[],
    note?: string,
    paid = false,
    amountGiven?: number,
  ): Promise<PersonOrder | null> => {
    if (!activeSession || items.length === 0) return null;
    const cleanName = personName.trim() || 'Anonyme';
    rememberName(cleanName);

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('orders')
        .insert({
          session_id: activeSession.id,
          client_token: clientToken,
          person_name: cleanName,
          items,
          note: note?.trim() || null,
          paid,
          amount_given: amountGiven ?? null,
        })
        .select('*')
        .single<DbOrderRow>();

      if (error || !data) {
        setSyncError(error?.message || "Impossible d'envoyer la commande.");
        return null;
      }
      const mapped = mapDbOrder(data);
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id &&
          !s.orders.some((o) => o.id === mapped.id)
            ? { ...s, orders: [mapped, ...s.orders] }
            : s,
        ),
      );
      return mapped;
    }

    const newOrder: PersonOrder = {
      id: crypto.randomUUID(),
      clientToken,
      personName: cleanName,
      items,
      note: note?.trim() || undefined,
      paid,
      amountGiven,
      createdAt: Date.now(),
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, orders: [newOrder, ...s.orders] }
          : s,
      ),
    );
    return newOrder;
  };

  const updateOrder = async (orderId: string, patch: Partial<PersonOrder>) => {
    if (!activeSession) return;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              orders: s.orders.map((o) =>
                o.id === orderId ? { ...o, ...patch } : o,
              ),
            }
          : s,
      ),
    );

    if (isSupabaseConfigured && supabase) {
      const dbPatch: Record<string, unknown> = {};
      if (patch.personName !== undefined) dbPatch.person_name = patch.personName;
      if (patch.items !== undefined) dbPatch.items = patch.items;
      if (patch.note !== undefined) dbPatch.note = patch.note ?? null;
      if (patch.paid !== undefined) dbPatch.paid = patch.paid;
      if (patch.amountGiven !== undefined)
        dbPatch.amount_given = patch.amountGiven ?? null;

      await supabase.from('orders').update(dbPatch).eq('id', orderId);
    }
  };

  const deleteOrder = async (orderId: string) => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, orders: s.orders.filter((o) => o.id !== orderId) }
          : s,
      ),
    );
    if (isSupabaseConfigured && supabase) {
      await supabase.from('orders').delete().eq('id', orderId);
    }
  };

  const togglePaid = async (orderId: string) => {
    if (!activeSession) return;
    const current = activeSession.orders.find((o) => o.id === orderId);
    if (!current) return;
    await updateOrder(orderId, { paid: !current.paid });
  };

  const createNewSession = async (opts: CreateSessionOptions = {}) => {
    if (opts.mobileMoneyInfo || opts.mobileMoneyLink) {
      localStorage.setItem(
        STORAGE_KEY_MOMO_DEFAULT,
        JSON.stringify({
          info: opts.mobileMoneyInfo,
          link: opts.mobileMoneyLink,
        }),
      );
    }

    const base = createDefaultLocalSession(opts, menu);

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('sessions')
        .insert({
          code: base.code,
          title: base.title,
          status: 'open',
          deadline: base.deadline
            ? new Date(base.deadline).toISOString()
            : null,
          mobile_money_info: base.mobileMoneyInfo ?? null,
          mobile_money_link: base.mobileMoneyLink ?? null,
          admin_pin: base.adminPin,
          menu,
        })
        .select('*')
        .single<DbSessionRow>();

      if (error || !data) {
        setSyncError(error?.message || 'Erreur lors de la création.');
        return null;
      }
      const mapped = mapDbSession(data, []);
      setSessions((prev) => [mapped, ...prev]);
      setActiveSessionId(mapped.id);
      return mapped;
    }

    setSessions((prev) => [base, ...prev]);
    setActiveSessionId(base.id);
    return base;
  };

  const updateSessionSettings = async (
    sessionId: string,
    patch: Partial<
      Pick<
        OrderSession,
        | 'title'
        | 'status'
        | 'deadline'
        | 'mobileMoneyInfo'
        | 'mobileMoneyLink'
        | 'adminPin'
      >
    >,
  ) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, ...patch } : s)),
    );

    if (patch.mobileMoneyInfo !== undefined || patch.mobileMoneyLink !== undefined) {
      const target = sessions.find((s) => s.id === sessionId);
      localStorage.setItem(
        STORAGE_KEY_MOMO_DEFAULT,
        JSON.stringify({
          info: patch.mobileMoneyInfo ?? target?.mobileMoneyInfo,
          link: patch.mobileMoneyLink ?? target?.mobileMoneyLink,
        }),
      );
    }

    if (isSupabaseConfigured && supabase) {
      const dbPatch: Record<string, unknown> = {};
      if (patch.title !== undefined) dbPatch.title = patch.title;
      if (patch.status !== undefined) dbPatch.status = patch.status;
      if ('deadline' in patch)
        dbPatch.deadline = patch.deadline
          ? new Date(patch.deadline).toISOString()
          : null;
      if ('mobileMoneyInfo' in patch)
        dbPatch.mobile_money_info = patch.mobileMoneyInfo ?? null;
      if ('mobileMoneyLink' in patch)
        dbPatch.mobile_money_link = patch.mobileMoneyLink ?? null;
      if (patch.adminPin !== undefined) dbPatch.admin_pin = patch.adminPin;

      await supabase.from('sessions').update(dbPatch).eq('id', sessionId);
    }
  };

  const toggleSessionStatus = async (sessionId: string) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;
    await updateSessionSettings(sessionId, {
      status: target.status === 'open' ? 'closed' : 'open',
    });
  };

  const clearCurrentSessionOrders = async () => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, orders: [] } : s)),
    );
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from('orders')
        .delete()
        .eq('session_id', activeSession.id);
    }
  };

  const syncMenuUpdate = async (updater: (prev: MenuItem[]) => MenuItem[]) => {
    const nextMenu = updater(menu);
    setLocalMenu(nextMenu);
    if (activeSession) {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id ? { ...s, menu: nextMenu } : s,
        ),
      );
      if (isSupabaseConfigured && supabase) {
        await supabase
          .from('sessions')
          .update({ menu: nextMenu })
          .eq('id', activeSession.id);
      }
    }
  };

  const toggleMenuItemAvailability = (id: string) => {
    syncMenuUpdate((prev) =>
      prev.map((m) => (m.id === id ? { ...m, available: !m.available } : m)),
    );
  };

  const updateMenuItemPrice = (id: string, price: number) => {
    if (Number.isNaN(price) || price < 0) return;
    syncMenuUpdate((prev) =>
      prev.map((m) => (m.id === id ? { ...m, price } : m)),
    );
  };

  const addMenuItem = (
    category: MenuCategory,
    name: string,
    price: number,
    spicy?: boolean,
    variantLabel?: string,
  ) => {
    const newItem: MenuItem = {
      id: `custom-${crypto.randomUUID().slice(0, 8)}`,
      category,
      name: name.trim(),
      price,
      spicy,
      variantLabel: variantLabel?.trim() || undefined,
      available: true,
    };
    syncMenuUpdate((prev) => [...prev, newItem]);
  };

  const deleteMenuItem = (id: string) => {
    syncMenuUpdate((prev) => prev.filter((m) => m.id !== id));
  };

  const resetMenuToDefault = () => {
    syncMenuUpdate(() => INITIAL_MENU);
  };

  return {
    clientToken,
    menu,
    sessions,
    activeSession,
    recentNames,
    loading,
    syncError,
    isSupabaseConfigured,
    setActiveSessionId,
    addOrder,
    updateOrder,
    deleteOrder,
    togglePaid,
    createNewSession,
    updateSessionSettings,
    toggleSessionStatus,
    clearCurrentSessionOrders,
    toggleMenuItemAvailability,
    updateMenuItemPrice,
    addMenuItem,
    deleteMenuItem,
    resetMenuToDefault,
  };
}
