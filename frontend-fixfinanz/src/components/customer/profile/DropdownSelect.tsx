"use client";

import React, { useMemo } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type DropdownSelectOption<T extends string = string> = {
  value: T;
  label: string;
};

export default function DropdownSelect<T extends string = string>({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  disabled,
  className,
}: {
  value: T | "";
  onValueChange: (v: T) => void;
  options: Array<DropdownSelectOption<T>>;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const selectedLabel = useMemo(() => {
    const match = options.find((o) => o.value === value);
    return match?.label || "";
  }, [options, value]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn("w-full justify-between", className)}
        >
          <span className={cn("truncate", !selectedLabel && "text-muted-foreground")}>
            {selectedLabel || placeholder}
          </span>
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] max-h-72 overflow-y-auto">
        <DropdownMenuRadioGroup
          value={(value as string) || ""}
          onValueChange={(v) => onValueChange(v as T)}
        >
          {options.map((opt) => (
            <DropdownMenuRadioItem key={opt.value} value={opt.value}>
              <span className="flex flex-1 items-center justify-between gap-2">
                <span className="truncate">{opt.label}</span>
                {opt.value === value && <Check className="h-4 w-4" />}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
