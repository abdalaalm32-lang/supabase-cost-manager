import { computeItemDiscount, computeInvoiceTotals, readDiscountKind, DISCOUNT_KIND_LABELS } from './purchaseDiscounts';
import { getPurchasePaymentSummary, getSupplierDue } from './purchasePaymentStatus';
import { summarizeWarehouseStocktake } from './warehouseStocktakeReport';
import { FOODEXA_LIGHT_HORIZONTAL_LOGO } from './brand';
export const escapePrint = (value: unknown) => String(value ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] ?? c));
const money = (value: unknown) => Number(value ?? 0).toFixed(2);
export function printDocument(title: string, metadata: [string, unknown][], columns: string[], rows: unknown[][], summary: [string, unknown][]) {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>${escapePrint(title)}</title><style>
  @font-face{font-family:Cairo;src:url('${window.location.origin}/fonts/Cairo-Regular.ttf')}body{font-family:Cairo,sans-serif;font-size:11px;direction:rtl}h1{text-align:center;font-size:20px}header{text-align:center;border-bottom:2px solid;padding:8px}header img{width:150px;height:60px;object-fit:contain}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{border:1px solid;padding:5px;text-align:center;overflow-wrap:anywhere}thead{display:table-header-group}tr{break-inside:avoid}.meta,.summary{display:grid;grid-template-columns:1fr 1fr;gap:8px}.summary{border-top:1px solid;padding-top:10px}footer{text-align:center;margin-top:20px}@media print{@page{size:A4 landscape;margin:10mm}}</style></head><body><header><img src="${window.location.origin}${FOODEXA_LIGHT_HORIZONTAL_LOGO}" alt="FOODEXA"><h1>${escapePrint(title)}</h1><p>تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')}</p></header><div class="meta">${metadata.map(([k,v])=>`<div><strong>${escapePrint(k)}:</strong> ${escapePrint(v)}</div>`).join('')}</div><table><thead><tr>${columns.map(c=>`<th>${escapePrint(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${escapePrint(v)}</td>`).join('')}</tr>`).join('')}</tbody></table><div class="summary">${summary.map(([k,v])=>`<div><strong>${escapePrint(k)}:</strong> ${escapePrint(v)}</div>`).join('')}</div><footer>Powered by Mohamed Abdel Aal</footer><script>(async()=>{await document.fonts.ready;await Promise.all(Array.from(document.images).map(i=>i.complete?Promise.resolve():new Promise(r=>{i.onload=r;i.onerror=r})));window.onafterprint=()=>window.close();window.print()})()</script></body></html>`;
}
export function openPrintDocument(html: string, popup?: Window | null) {
  const target = popup ?? window.open('', '_blank');
  if (!target) throw new Error('يرجى السماح بفتح نافذة الطباعة');
  target.document.write(html); target.document.close();
}
export function purchasePrintDocument(order: any, items: any[], location: string, company: string, linkedPaid: number) {
  const discounts = items.map(i=>computeItemDiscount({gross:Number(i.total ?? Number(i.quantity)*Number(i.unit_cost)),kind:readDiscountKind(i.discount_type),value:Number(i.discount_value ?? 0)}));
  const totals = computeInvoiceTotals(discounts,readDiscountKind(order.invoice_discount_type),Number(order.invoice_discount_value ?? 0));
  const payment = getPurchasePaymentSummary(order,linkedPaid);
  return printDocument(`فاتورة شراء ${order.invoice_number ?? ''}`, [['الشركة',company],['الموقع',location],['التاريخ',order.date],['المورد',order.supplier_name],['المنشئ',order.creator_name],['الحالة',order.status],['نوع الدفع',payment.label],['تاريخ الاستحقاق',order.due_date],['ملاحظات',order.notes ?? '—']],
    ['م','الكود','اسم الصنف','الوحدة','الكمية','سعر الوحدة قبل الخصم','الإجمالي قبل الخصم','نوع الخصم','قيمة الخصم المدخلة','خصم الصنف','الصافي بعد خصم الصنف','الصافي بعد كل الخصومات'],
    items.map((i,index)=>[index+1,i.stock_items?.code ?? '—',i.name,i.unit,Number(i.quantity).toFixed(3),money(Number(i.quantity)>0?discounts[index].gross/Number(i.quantity):i.unit_cost),money(discounts[index].gross),DISCOUNT_KIND_LABELS[readDiscountKind(i.discount_type)],i.discount_value ?? 0,money(discounts[index].discount),money(discounts[index].net),money(Number(i.quantity)*Number(i.unit_cost))]),
    [['إجمالي الأصناف قبل الخصم',money(totals.grossTotal)],['خصومات الأصناف',money(totals.itemsDiscountTotal)],['نوع خصم الفاتورة',DISCOUNT_KIND_LABELS[readDiscountKind(order.invoice_discount_type)]],['قيمة خصم الفاتورة المدخلة',order.invoice_discount_value ?? 0],['خصم الفاتورة',money(totals.invoiceDiscount)],['إجمالي الخصومات',money(totals.totalDiscount)],['صافي الفاتورة',money(order.total_amount)],['المدفوع',money(payment.paid)],['المتبقي',money(payment.remaining)],...(order.payment_type === 'آجل' ? [['إجمالي المستحق للمورد',money(getSupplierDue(order,linkedPaid))] as [string,unknown]] : [])]);
}
export interface ManualStocktakePrint { sales: { name: string; qty: number }[]; rows: Record<string, { opening: number; incoming: number; consumption: number }> }
export function stocktakePrintDocument(record: any, items: any[], location: string, company: string, department: string, currentValuation?: number, manual?: ManualStocktakePrint) {
  const summary = summarizeWarehouseStocktake(items);
  const value = items.reduce((sum,i)=>sum+Number(i.counted_qty)*Number(i.avg_cost),0);
  const diffQty = (i: any) => (Math.round((Number(i.counted_qty)-Number(i.book_qty))*1000)/1000).toFixed(3);
  const diffValue = (i: any) => money((Number(i.counted_qty)-Number(i.book_qty))*Number(i.avg_cost));
  const metadata: [string, unknown][] = [['الشركة',company],['الموقع',location],['القسم',department],['التاريخ',record.date],['نوع الجرد',record.type],['الحالة',record.status],['المنشئ',record.creator_name],['ملاحظات',record.notes ?? '—']];
  const totals: [string, unknown][] = [['عدد الأصناف',items.length],['إجمالي قيمة الجرد',money(value)],['أصناف بها عجز',summary.shortageCount],['أصناف بها زيادة',summary.surplusCount],['إجمالي قيمة العجز',money(summary.shortageValue)],['إجمالي قيمة الزيادة',money(summary.surplusValue)],['صافي الفرق المالي',money(summary.netValue)],...(currentValuation === undefined ? [] : [['تقييم الكميات بمتوسط تكلفة الموقع الحالي (للمقارنة فقط)',money(currentValuation)] as [string,unknown]])];
  if (manual) {
    const sales = manual.sales.length ? manual.sales.map(s=>`${s.name} × ${s.qty}`).join(' ، ') : 'لا توجد مبيعات مدخلة';
    return printDocument(`محضر جرد ${record.record_number ?? ''}`, [...metadata,['طريقة التقفيل','يدوي'],['المبيعات المدخلة يدويًا',sales]],
      ['م','الكود','اسم الصنف','الوحدة','جرد أول المدة','الوارد','الاستهلاك الفعلي','الرصيد الدفتري','الجرد الفعلي','الفارق','تكلفة الفارق','متوسط التكلفة','القيمة'],
      items.map((i,index)=>{ const row = manual.rows[i.id] ?? { opening: 0, incoming: 0, consumption: 0 }; return [index+1,i.stock_items?.code,i.stock_items?.name,i.stock_items?.stock_unit,row.opening.toFixed(3),row.incoming.toFixed(3),row.consumption.toFixed(3),Number(i.book_qty).toFixed(3),Number(i.counted_qty).toFixed(3),diffQty(i),diffValue(i),Number(i.avg_cost).toFixed(3),money(Number(i.counted_qty)*Number(i.avg_cost))]; }),
      totals);
  }
  return printDocument(`محضر جرد ${record.record_number ?? ''}`, metadata,
    ['م','الكود','اسم الصنف','الوحدة','الرصيد الدفتري','الرصيد الفعلي','متوسط التكلفة المسجل','القيمة','الفارق','قيمة الفارق'],
    items.map((i,index)=>[index+1,i.stock_items?.code,i.stock_items?.name,i.stock_items?.stock_unit,Number(i.book_qty).toFixed(3),Number(i.counted_qty).toFixed(3),Number(i.avg_cost).toFixed(3),money(Number(i.counted_qty)*Number(i.avg_cost)),diffQty(i),diffValue(i)]),
    totals);
}
