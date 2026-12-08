"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  createGalleryImage,
  deleteGalleryImage,
  updateGalleryCaption,
  updateGalleryOrder,
} from "@/app/admin/actions";
import { SortableList } from "@/components/admin/sortable-list";
import { DeleteButton } from "@/components/admin/delete-button";
import { createClient } from "@/lib/supabase/client";
import { SHRINKABLE_TYPES } from "@/lib/shrink-image";
import { uploadShrunkImage } from "@/lib/upload-image";
import { toast } from "sonner";
import { Upload, X } from "lucide-react";
import Image from "next/image";

interface GalleryImage {
  id: number;
  url: string;
  alt: string | null;
  sort_order: number;
}

interface GalleryManagerProps {
  images: GalleryImage[];
}

export function GalleryManager({ images }: GalleryManagerProps) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const [manualAlt, setManualAlt] = useState("");
  // Captions as typed, and as last saved, so leaving a box that didn't change
  // saves nothing.
  const [captions, setCaptions] = useState(() => new Map(images.map((i) => [i.id, i.alt ?? ""])));
  const savedCaptions = useRef(new Map(images.map((i) => [i.id, i.alt ?? ""])));
  // New photos go after the last one, even when the order has gaps.
  const nextSortOrder = images.reduce((max, i) => Math.max(max, i.sort_order), -1) + 1;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setUploading(true);
    const supabase = createClient();

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const { publicUrl } = await uploadShrunkImage(supabase, file, "gallery");

        await createGalleryImage({
          url: publicUrl,
          alt: file.name.replace(/\.[^.]+$/, ""),
          sort_order: nextSortOrder + i,
        });
      }

      toast.success(`${files.length} image(s) uploaded`);
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleAddUrl = async () => {
    if (!manualUrl) return;
    try {
      await createGalleryImage({
        url: manualUrl,
        alt: manualAlt || null,
        sort_order: nextSortOrder,
      });
      toast.success("Image added");
      setManualUrl("");
      setManualAlt("");
      setShowUrlInput(false);
      router.refresh();
    } catch {
      toast.error("Failed to add image");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteGalleryImage(id);
      toast.success("Image removed");
      router.refresh();
    } catch {
      toast.error("Failed to delete image");
    }
  };

  const saveCaption = async (id: number) => {
    const original = images.find((i) => i.id === id)?.alt ?? "";
    const caption = (captions.get(id) ?? original).trim();
    if (caption === (savedCaptions.current.get(id) ?? original)) return;
    try {
      await updateGalleryCaption(id, caption);
      savedCaptions.current.set(id, caption);
      toast.success("Caption saved");
    } catch {
      toast.error("Couldn't save the caption. Try again.");
    }
  };

  const handleReorder = async (items: { id: number; sort_order: number }[]) => {
    try {
      await updateGalleryOrder(items);
      router.refresh();
    } catch (err) {
      toast.error("Couldn't save the new order. Try again.");
      throw err;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
          <Upload className="h-4 w-4" />
          {uploading ? "Uploading..." : "Upload Images"}
          <input
            type="file"
            accept={SHRINKABLE_TYPES.join(",")}
            multiple
            onChange={handleUpload}
            className="hidden"
            disabled={uploading}
          />
        </label>
        <Button
          variant="outline"
          onClick={() => setShowUrlInput(!showUrlInput)}
        >
          Add by URL
        </Button>
      </div>

      {showUrlInput && (
        <Card>
          <CardContent className="flex items-end gap-3 pt-6">
            <div className="flex-1 space-y-2">
              <Input
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="Image URL"
              />
            </div>
            <div className="flex-1 space-y-2">
              <Input
                value={manualAlt}
                onChange={(e) => setManualAlt(e.target.value)}
                placeholder="Alt text (optional)"
              />
            </div>
            <Button onClick={handleAddUrl}>Add</Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowUrlInput(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        These photos show on the public Behind the Jars page, in this order. Drag the handle to
        move a photo. Captions save when you click out of the box.
      </p>

      {images.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-border p-12 text-center">
          <p className="text-muted-foreground">
            No gallery images yet. Upload some above.
          </p>
        </div>
      ) : (
        <SortableList
          // Start the list fresh when photos are added or removed.
          key={images.map((i) => i.id).join(",")}
          items={images}
          onReorder={handleReorder}
          renderItem={(image) => {
            const position = images.findIndex((i) => i.id === image.id) + 1;
            return (
              <div className="flex items-center gap-3 py-2 pr-2">
                <Image
                  src={image.url}
                  alt=""
                  width={96}
                  height={96}
                  className="h-24 w-24 shrink-0 rounded-md border border-border object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <Label htmlFor={`gallery-caption-${image.id}`}>Caption for photo {position}</Label>
                  <Input
                    id={`gallery-caption-${image.id}`}
                    value={captions.get(image.id) ?? image.alt ?? ""}
                    maxLength={200}
                    placeholder="Say what's in the photo"
                    onChange={(e) =>
                      setCaptions((prev) => new Map(prev).set(image.id, e.target.value))
                    }
                    onBlur={() => saveCaption(image.id)}
                  />
                </div>
                <DeleteButton itemName={`photo ${position}`} onDelete={() => handleDelete(image.id)} />
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
