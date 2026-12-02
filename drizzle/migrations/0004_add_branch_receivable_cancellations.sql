CREATE TABLE public.branch_receivable_cancellations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
 transfer_id uuid NOT NULL UNIQUE REFERENCES public.transfers(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK (length(trim(reason)) > 0),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.branch_receivable_cancellations TO authenticated;
GRANT ALL ON public.branch_receivable_cancellations TO service_role;
ALTER TABLE public.branch_receivable_cancellations ENABLE ROW LEVEL SECURITY;
CREATE INDEX branch_receivable_cancellations_company_idx ON public.branch_receivable_cancellations(company_id);
CREATE POLICY "Company read receivable cancellations" ON public.branch_receivable_cancellations FOR SELECT TO authenticated USING (company_id = public.get_user_company_id());
CREATE POLICY "Company cancel supply receivable" ON public.branch_receivable_cancellations FOR INSERT TO authenticated WITH CHECK (company_id = public.get_user_company_id() AND created_by = auth.uid() AND EXISTS (SELECT 1 FROM public.transfers t JOIN public.warehouses w ON w.id=t.source_id AND w.company_id=t.company_id JOIN public.branches b ON b.id=t.destination_id AND b.company_id=t.company_id WHERE t.id=transfer_id AND t.company_id=branch_receivable_cancellations.company_id AND t.status='مكتمل'));
CREATE POLICY "Company restore receivable" ON public.branch_receivable_cancellations FOR DELETE TO authenticated USING (company_id = public.get_user_company_id());