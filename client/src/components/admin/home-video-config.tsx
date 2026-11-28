import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { queryClient } from "@/lib/queryClient";

const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024;

export default function AdminHomeVideoConfig() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const confirm = useConfirmDialog();
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { data: settings } = useQuery<Record<string, string>>({
    queryKey: ["/api/settings"],
  });
  const videoUrl = settings?.homePresentationVideoUrl || "";

  async function uploadVideo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const acceptedMimeTypes = ["video/mp4", "video/webm"];
    const acceptedExtension = /\.(mp4|webm)$/i.test(file.name);
    if (!acceptedMimeTypes.includes(file.type) || !acceptedExtension) {
      toast({
        title: "Format non accepté",
        description: "Choisissez un fichier vidéo MP4 ou WebM.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      toast({
        title: "Vidéo trop volumineuse",
        description: "La limite est de 100 Mo.",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/home-video", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || "Impossible d’enregistrer la vidéo.");
      }

      await queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Vidéo de présentation enregistrée" });
    } catch (error) {
      toast({
        title: "Échec de l’envoi",
        description: error instanceof Error ? error.message : "Réessayez plus tard.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  }

  async function deleteVideo() {
    if (!(await confirm({ message: "Supprimer la vidéo de présentation de la page d’accueil ?" }))) return;
    setDeleting(true);
    try {
      const response = await fetch("/api/admin/home-video", {
        method: "DELETE",
        credentials: "include",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.message || "Impossible de supprimer la vidéo.");
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Vidéo de présentation supprimée" });
    } catch (error) {
      toast({
        title: "Échec de la suppression",
        description: error instanceof Error ? error.message : "Réessayez plus tard.",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card className="border-2 border-primary/20">
      <CardContent className="space-y-4 p-4">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold">
            <Video className="h-4 w-4 text-primary" />
            Vidéo de présentation de la page d’accueil
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Téléversez une vidéo MP4 ou WebM de 100 Mo maximum. Elle sera lisible depuis la page d’accueil.
          </p>
        </div>

        {videoUrl ? (
          <video
            key={videoUrl}
            className="max-h-72 w-full rounded-xl border bg-black object-contain"
            controls
            playsInline
            preload="metadata"
          >
            <source
              src={videoUrl}
              type={videoUrl.toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4"}
            />
            Votre navigateur ne peut pas lire cette vidéo.
          </video>
        ) : (
          <div className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/20 p-5 text-center text-sm text-muted-foreground">
            <Video className="h-6 w-6" aria-hidden="true" />
            Aucune vidéo n’a été téléversée.
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".mp4,.webm,video/mp4,video/webm"
          className="hidden"
          onChange={uploadVideo}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || deleting}
            className="gap-2"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
            {uploading ? "Envoi en cours…" : videoUrl ? "Remplacer la vidéo" : "Choisir une vidéo"}
          </Button>
          {videoUrl && (
            <Button
              type="button"
              variant="destructive"
              onClick={() => void deleteVideo()}
              disabled={uploading || deleting}
              className="gap-2"
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Supprimer
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
