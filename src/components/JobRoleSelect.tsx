import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { JOB_ROLE_PRESETS } from "@/lib/userAccess";
import { selectionPermissions, type JobRoleOption } from "@/lib/jobRoleSelection";

export function JobRoleSelect({ value, roles = [], onChange }: {
  value: string;
  roles?: JobRoleOption[];
  onChange: (value: string, permissions: string[]) => void;
}) {
  const custom = value.startsWith("custom:");
  return <div className="space-y-2">
    <Select value={custom ? "custom" : value} onValueChange={(next) => {
      onChange(next === "custom" ? "custom:" : next, selectionPermissions(next, roles));
    }}>
      <SelectTrigger className="glass-input" aria-label="الدور الوظيفي"><SelectValue placeholder="اختر الدور الوظيفي" /></SelectTrigger>
      <SelectContent>
        {JOB_ROLE_PRESETS.map((preset) => {
          const existing = roles.find((role) => role.name.trim() === preset.name);
          return <SelectItem key={preset.name} value={existing?.id ?? `preset:${preset.name}`}>{preset.name}</SelectItem>;
        })}
        {roles.filter((role) => !JOB_ROLE_PRESETS.some((preset) => role.name.trim() === preset.name))
          .map((role) => <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>)}
        <SelectItem value="custom">دور مخصص</SelectItem>
      </SelectContent>
    </Select>
    {custom && <Input className="glass-input" aria-label="اسم الدور المخصص" placeholder="اسم الدور المخصص" value={value.slice(7)}
      onChange={(event) => onChange(`custom:${event.target.value}`, [])} />}
  </div>;
}