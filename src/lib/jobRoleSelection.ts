import { supabase } from "@/integrations/supabase/client";
import { JOB_ROLE_PRESETS } from "./userAccess";

export interface JobRoleOption {
  id: string;
  name: string;
  default_permissions: string[];
}

export function selectionPermissions(value: string, roles: JobRoleOption[]): string[] {
  const preset = JOB_ROLE_PRESETS.find((r) => value === `preset:${r.name}`);
  return preset ? [...preset.permissions] : [...(roles.find((r) => r.id === value)?.default_permissions ?? [])];
}

// Materialize templates/custom names only when the administrator saves a user.
export async function resolveJobRoleSelection(value: string, companyId: string | undefined, permissions: string[]) {
  if (!value) return null;
  if (!value.startsWith("preset:") && !value.startsWith("custom:")) return value;
  if (!companyId) throw new Error("يجب تحديد الشركة");
  const name = value.slice(value.indexOf(":") + 1).trim();
  if (!name) throw new Error("اسم الدور مطلوب");
  const { data: existing, error: readError } = await supabase.from("job_roles")
    .select("id").eq("company_id", companyId).eq("name", name).eq("active", true).limit(1);
  if (readError) throw readError;
  if (existing?.[0]) return existing[0].id;
  const { data, error } = await supabase.from("job_roles")
    .insert({ company_id: companyId, name, default_permissions: permissions })
    .select("id").single();
  if (error) throw error;
  return data.id;
}