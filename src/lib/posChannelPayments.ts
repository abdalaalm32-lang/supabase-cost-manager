/** Shift-close breakdown: sales grouped by sales channel, then by payment method. */
export const POS_NO_CHANNEL_LABEL = "بدون قناة";
const DEFAULT_PAYMENT_METHOD = "كاش";

type SaleRow = {
  channel_id?: string | null;
  payment_method?: string | null;
  total_amount?: number | string | null;
};
type ChannelRow = { id: string; name: string; sort_order?: number | null };

export interface ChannelPaymentSummary {
  channelId: string | null;
  channelName: string;
  count: number;
  total: number;
  methods: { method: string; count: number; total: number }[];
}

/**
 * Every sale is counted exactly once, under its channel and its payment method.
 * Sales without a channel (or with a deleted one) are kept in a separate row so the
 * channel totals always add up to the shift total.
 */
export function summarizeSalesByChannelAndPayment(
  sales: SaleRow[] | null | undefined,
  channels: ChannelRow[] | null | undefined,
): ChannelPaymentSummary[] {
  const known = new Map((channels ?? []).map((c) => [c.id, c]));
  const groups = new Map<string, ChannelPaymentSummary>();

  for (const sale of sales ?? []) {
    const channel = sale.channel_id ? known.get(sale.channel_id) : undefined;
    const key = channel?.id ?? "";
    let group = groups.get(key);
    if (!group) {
      group = { channelId: channel?.id ?? null, channelName: channel?.name ?? POS_NO_CHANNEL_LABEL, count: 0, total: 0, methods: [] };
      groups.set(key, group);
    }
    const amount = Number(sale.total_amount) || 0;
    const method = sale.payment_method ?? DEFAULT_PAYMENT_METHOD;
    group.count += 1;
    group.total += amount;
    let row = group.methods.find((m) => m.method === method);
    if (!row) {
      row = { method, count: 0, total: 0 };
      group.methods.push(row);
    }
    row.count += 1;
    row.total += amount;
  }

  const order = (g: ChannelPaymentSummary) =>
    g.channelId ? Number(known.get(g.channelId)?.sort_order ?? 0) : Number.MAX_SAFE_INTEGER;
  return Array.from(groups.values()).sort((a, b) => order(a) - order(b) || a.channelName.localeCompare(b.channelName, "ar"));
}
