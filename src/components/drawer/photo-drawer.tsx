"use client";

import { useRef, useState } from "react";
import { Camera, ImageUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DrawerShell } from "@/components/drawer/drawer-shell";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 4.5 * 1024 * 1024; // stay under serverless body limits

export function PhotoDrawer({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (imageBase64: string, mediaType: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [payload, setPayload] = useState<{
    data: string;
    mediaType: string;
  } | null>(null);

  function handleFile(file: File | undefined) {
    setError("");
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      setError("Use a JPEG, PNG or WebP photo.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("That photo is too large. Try a smaller one (under ~4 MB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      setPreview(result);
      setPayload({ data: base64, mediaType: file.type });
    };
    reader.readAsDataURL(file);
  }

  return (
    <DrawerShell title="Photograph your recipe" onClose={onClose}>
      <p className="mb-4 text-sm text-muted-foreground">
        A handwritten card or a cookbook page both work. I&apos;ll read it back
        to you before I touch anything.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(",")}
        capture="environment"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {preview ? (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Recipe photo preview"
            className="max-h-72 w-full rounded-lg border object-contain"
          />
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => inputRef.current?.click()}
            >
              <Camera className="h-4 w-4" /> Retake
            </Button>
            <Button
              className="flex-1"
              onClick={() => payload && onSubmit(payload.data, payload.mediaType)}
            >
              Read this recipe
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-input text-muted-foreground hover:border-primary hover:text-primary"
        >
          <ImageUp className="h-8 w-8" />
          <span className="text-sm font-medium">Take or choose a photo</span>
        </button>
      )}

      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
    </DrawerShell>
  );
}
