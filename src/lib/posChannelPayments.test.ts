import { describe, expect, it } from "vitest";
import { POS_NO_CHANNEL_LABEL, summarizeSalesByChannelAndPayment } from "./posChannelPayments";

const channels = [
  { id: "hall", name: "صالة", sort_order: 1 },
  { id: "talabat", name: "طلبات", sort_order: 2 },
];

describe("summarizeSalesByChannelAndPayment", () => {
  it("splits one channel by payment method (طلبات كاش وفيزا)", () => {
    const result = summarizeSalesByChannelAndPayment(
      [
        { channel_id: "talabat", payment_method: "كاش", total_amount: 100 },
        { channel_id: "talabat", payment_method: "فيزا", total_amount: 250 },
        { channel_id: "talabat", payment_method: "كاش", total_amount: 50 },
        { channel_id: "hall", payment_method: "كاش", total_amount: 70 },
      ],
      channels,
    );
    expect(result.map((r) => r.channelName)).toEqual(["صالة", "طلبات"]);
    const talabat = result[1];
    expect(talabat.total).toBe(400);
    expect(talabat.count).toBe(3);
    expect(talabat.methods).toEqual([
      { method: "كاش", count: 2, total: 150 },
      { method: "فيزا", count: 1, total: 250 },
    ]);
  });

  it("keeps sales without a known channel so totals equal the shift total", () => {
    const sales = [
      { channel_id: null, payment_method: null, total_amount: 30 },
      { channel_id: "deleted", payment_method: "فيزا", total_amount: 20 },
      { channel_id: "hall", payment_method: "فودافون كاش", total_amount: 10 },
    ];
    const result = summarizeSalesByChannelAndPayment(sales, channels);
    expect(result.reduce((s, r) => s + r.total, 0)).toBe(60);
    const none = result[result.length - 1];
    expect(none.channelName).toBe(POS_NO_CHANNEL_LABEL);
    expect(none.methods).toEqual([
      { method: "كاش", count: 1, total: 30 },
      { method: "فيزا", count: 1, total: 20 },
    ]);
  });
});
