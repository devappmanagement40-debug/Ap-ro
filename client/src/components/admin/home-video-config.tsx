import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Trash2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { errorMessageFromResponse, queryClient } from "@/lib/queryClient";
import { fetchApi, isTransportError } from "@/lib/api-network-error";

const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024;

export default function AdminHomeVideoConfig() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const confirm = useConfirmDialog();
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");
  const { data: settings, isLoading, isError, refetch, isFetching } = useQuery<Record<string, string>>({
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
    setNotice("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetchApi("/api/admin/home-video", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error(errorMessageFromResponse(
          await response.text(), response.headers.get("content-type") || "", response.status,
        ));
      }

      await queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Vidéo de présentation enregistrée" });
    } catch (error) {
      if (isTransportError(error)) {
        setNotice("La connexion a été interrompue après l’envoi. Vérifiez la vidéo affichée avant de renvoyer le fichier : le serveur peut l’avoir enregistré.");
        await refetch();
      }
      toast({
        title: isTransportError(error) ? "Envoi non confirmé" : "Échec de l’envoi",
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
    setNotice("");
    try {
      const response = await fetchApi("/api/admin/home-video", {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error(errorMessageFromResponse(
          await response.text(), response.headers.get("content-type") || "", response.status,
        ));
      }
      await queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Vidéo de présentation supprimée" });
    } catch (error) {
      if (isTransportError(error)) {
        setNotice("La connexion a été interrompue. Vérifiez la vidéo affichée avant de réessayer la suppression.");
        await refetch();
      }
      toast({
        title: isTransportError(error) ? "Suppression non confirmée" : "Échec de la suppression",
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

        {(notice || isError) && (
          <div role="alert" className="space-y-2 rounded-md border p-3 text-sm">
            <p>{notice || "Impossible de charger la vidéo actuelle. Vérifiez la connexion avant de la remplacer."}</p>
            <Button type="button" variant="outline" disabled={isFetching || uploading || deleting}
              onClick={() => void refetch()}>
              {isFetching ? "Vérification…" : "Vérifier la vidéo actuelle"}
            </Button>
          </div>
        )}
        {isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">Chargement de la vidéo…</p>
        ) : videoUrl ? (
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
        ) : !isError ? (
          <div className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/20 p-5 text-center text-sm text-muted-foreground">
            <Video className="h-6 w-6" aria-hidden="true" />
            Aucune vidéo n’a été téléversée.
          </div>
        ) : null}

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
            disabled={uploading || deleting || isLoading || isError}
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
