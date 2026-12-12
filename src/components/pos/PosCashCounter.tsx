import { useState } from "react";
import { Calculator, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CASH_DENOMINATIONS, sumCashCounts, type CashCounts } from "@/lib/cashDenominations";

interface PosCashCounterProps {
  /** Current invoice total, used to show what is left or the change to return. */
  invoiceTotal: number;
}

export function PosCashCounter({ invoiceTotal }: PosCashCounterProps) {
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<CashCounts>({});
  const total = sumCashCounts(counts);
  const diff = total - invoiceTotal;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-7 w-7"
        title="حاسبة الفئات النقدية"
        aria-label="حاسبة الفئات النقدية"
        onClick={() => setOpen(true)}
      >
        <Calculator className="h-4 w-4" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm max-h-[90vh] overflow-y-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Calculator className="h-5 w-5 text-primary" />
              حاسبة الفئات النقدية
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_90px_1fr] gap-2 text-[11px] font-bold text-muted-foreground px-1">
              <span>الفئة</span>
              <span className="text-center">العدد</span>
              <span className="text-left">القيمة</span>
            </div>
            {CASH_DENOMINATIONS.map((d) => {
              const count = Math.max(0, Math.floor(Number(counts[d])) || 0);
              return (
                <div key={d} className="grid grid-cols-[1fr_90px_1fr] gap-2 items-center rounded-lg border border-border/50 bg-muted/30 px-2 py-1.5">
                  <span className="font-bold text-sm">{d} جنيه</span>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    inputMode="numeric"
                    dir="ltr"
                    aria-label={`عدد فئة ${d} جنيه`}
                    className="h-8 text-center text-sm font-bold"
                    value={counts[d] ?? ""}
                    onChange={(e) => setCounts((prev) => ({ ...prev, [d]: e.target.value }))}
                  />
                  <span className="text-left text-sm font-bold tabular-nums">{(d * count).toFixed(2)}</span>
                </div>
              );
            })}
            <div className="rounded-lg bg-primary/10 border border-primary/30 p-3 space-y-1.5 text-sm">
              <div className="flex justify-between font-bold">
                <span>إجمالي النقدية</span>
                <span className="text-primary text-base tabular-nums" data-testid="cash-counter-total">{total.toFixed(2)} EGP</span>
              </div>
              {invoiceTotal > 0 && (
                <>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>إجمالي الفاتورة</span>
                    <span className="tabular-nums">{invoiceTotal.toFixed(2)} EGP</span>
                  </div>
                  <div className={`flex justify-between text-xs font-bold ${diff < 0 ? "text-destructive" : "text-emerald-600"}`}>
                    <span>{diff < 0 ? "المتبقي على العميل" : "الباقي للعميل"}</span>
                    <span className="tabular-nums">{Math.abs(diff).toFixed(2)} EGP</span>
                  </div>
                </>
              )}
            </div>
            <Button type="button" variant="outline" size="sm" className="w-full gap-1.5" onClick={() => setCounts({})}>
              <RotateCcw className="h-3.5 w-3.5" />
              مسح العدّ
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
