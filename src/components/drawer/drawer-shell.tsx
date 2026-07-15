"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Slide-over drawer shell (mobile: bottom sheet feel; desktop: right panel).
export function DrawerShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        aria-label="Close"
        className="absolute inset-0 bg-foreground/30"
        onClick={onClose}
      />
      <div className="relative flex h-full w-full max-w-md flex-col bg-background shadow-xl animate-in slide-in-from-right duration-200">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="font-bold">{title}</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}
