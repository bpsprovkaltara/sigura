"use client";

import type {
  BaseInputTemplateProps,
  FieldTemplateProps,
  ObjectFieldTemplateProps,
} from "@rjsf/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const BaseInputTemplate = ({
  id,
  value,
  required,
  disabled,
  readonly,
  placeholder,
  type,
  onChange,
  onBlur,
  rawErrors,
}: BaseInputTemplateProps) => (
  <Input
    id={id}
    type={type === "number" || type === "integer" ? "number" : (type as string) || "text"}
    value={value ?? ""}
    required={required}
    disabled={disabled || readonly}
    placeholder={placeholder}
    aria-invalid={!!rawErrors?.length}
    onChange={(e) => {
      const raw = e.target.value;
      if (raw === "") return onChange(undefined);
      onChange(type === "number" || type === "integer" ? Number(raw) : raw);
    }}
    onBlur={(e) => onBlur?.(id, e.target.value)}
  />
);

export const FieldTemplate = ({
  id,
  classNames,
  label,
  required,
  description,
  errors,
  children,
  hidden,
}: FieldTemplateProps) => {
  if (hidden) return <div className="hidden">{children}</div>;
  return (
    <div className={cn(classNames, "space-y-1.5")}>
      {label && id !== "root" && (
        <Label htmlFor={id}>
          {label}
          {required && <span className="text-destructive"> *</span>}
        </Label>
      )}
      {description}
      {children}
      {errors}
    </div>
  );
};

export const ObjectFieldTemplate = ({ properties }: ObjectFieldTemplateProps) => (
  <div className="space-y-5">
    {properties.map((prop) => (
      <div key={prop.name}>{prop.content}</div>
    ))}
  </div>
);
