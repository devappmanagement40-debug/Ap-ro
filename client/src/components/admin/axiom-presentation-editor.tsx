import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ImageUploader from "@/components/admin/image-uploader";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  AXIOM_PRESENTATION_LANGUAGES,
  DEFAULT_AXIOM_PRESENTATION_CONTENT,
  parseAxiomPresentationContent,
  type AxiomPresentationAccent,
  type AxiomPresentationBlock,
  type AxiomPresentationContent,
  type AxiomPresentationLanguage,
} from "@shared/axiom-presentation-content";

const LANGUAGE_LABELS: Record<AxiomPresentationLanguage, string> = {
  fr: "Français",
  en: "English",
  ar: "العربية",
  zh: "中文",
};

const BLOCK_LABELS: Record<AxiomPresentationBlock["type"], string> = {
  lead: "Texte mis en avant",
  paragraph: "Paragraphe",
  heading: "Titre de section",
  benefit: "Avantage",
  image: "Image",
  divider: "Séparateur",
};

const ACCENT_LABELS: Record<AxiomPresentationAccent, string> = {
  cyan: "Cyan",
  lime: "Vert Axiom",
  blue: "Bleu",
};

function newBlock(type: AxiomPresentationBlock["type"], language: AxiomPresentationLanguage): AxiomPresentationBlock {
  const id = `block-${language}-${crypto.randomUUID()}`;
  switch (type) {
    case "lead":
    case "paragraph":
      return { id, type, text: "" };
    case "heading":
      return { id, type, title: "", accent: "cyan" };
    case "benefit":
      return { id, type, title: "", text: "", accent: "cyan" };
    case "image":
      return { id, type, url: "", caption: "" };
    case "divider":
      return { id, type };
  }
}

export default function AxiomPresentationEditor() {
  const { toast } = useToast();
  const [language, setLanguage] = useState<AxiomPresentationLanguage>("fr");
  const [content, setContent] = useState<AxiomPresentationContent>(DEFAULT_AXIOM_PRESENTATION_CONTENT);

  const { data: savedContent, isLoading } = useQuery<AxiomPresentationContent>({
    queryKey: ["/api/axiom-presentation"],
  });

  useEffect(() => {
    if (savedContent) setContent(parseAxiomPresentationContent(savedContent));
  }, [savedContent]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/axiom-presentation", { content });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Impossible d’enregistrer la présentation.");
      }
      return parseAxiomPresentationContent(await response.json());
    },
    onSuccess: (saved) => {
      setContent(saved);
      queryClient.setQueryData(["/api/axiom-presentation"], saved);
      queryClient.invalidateQueries({ queryKey: ["/api/axiom-presentation"] });
      toast({ title: "Présentation de l’entreprise enregistrée" });
    },
    onError: (error: Error) => {
      toast({ title: "Erreur", description: error.message, variant: "destructive" });
    },
  });

  const current = content[language] ?? DEFAULT_AXIOM_PRESENTATION_CONTENT[language];
  const imageCount = current.blocks.filter((block) => block.type === "image").length;

  function updateCurrent(patch: Partial<typeof current>) {
    setContent((previous) => ({
      ...previous,
      [language]: { ...previous[language], ...patch },
    }));
  }

  function updateBlock(index: number, patch: Record<string, unknown>) {
    updateCurrent({
      blocks: current.blocks.map((block, blockIndex) =>
        blockIndex === index ? ({ ...block, ...patch } as AxiomPresentationBlock) : block,
      ),
    });
  }

  function moveBlock(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= current.blocks.length) return;
    const blocks = [...current.blocks];
    [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
    updateCurrent({ blocks });
  }

  function addBlock(type: AxiomPresentationBlock["type"]) {
    if (current.blocks.length >= 80) {
      toast({ title: "Limite atteinte", description: "Une présentation peut contenir au maximum 80 blocs." });
      return;
    }
    if (type === "image" && imageCount >= 20) {
      toast({ title: "Limite atteinte", description: "La galerie peut contenir au maximum 20 images." });
      return;
    }
    updateCurrent({ blocks: [...current.blocks, newBlock(type, language)] });
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex min-h-36 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin" aria-label="Chargement de la présentation" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <FileText className="h-5 w-5 text-primary" />
          Profil de l’entreprise
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Modifiez les textes, ajoutez des sections et téléversez les photos qui apparaîtront sur la page publique.
          Publiez uniquement des informations et des photos validées pour Axiom Group.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Langue de la présentation">
          {AXIOM_PRESENTATION_LANGUAGES.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={language === item ? "default" : "outline"}
              role="tab"
              aria-selected={language === item}
              onClick={() => setLanguage(item)}
            >
              {LANGUAGE_LABELS[item]}
            </Button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="axiom-presentation-page-title">Titre de la page</Label>
          <Input
            id="axiom-presentation-page-title"
            maxLength={120}
            value={current.pageTitle}
            onChange={(event) => updateCurrent({ pageTitle: event.target.value })}
          />
        </div>

        <div className="space-y-3">
          {current.blocks.map((block, index) => (
            <Card key={block.id} className="border-dashed">
              <CardContent className="space-y-4 p-4">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {index + 1}. {BLOCK_LABELS[block.type]}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Monter le bloc"
                    disabled={index === 0}
                    onClick={() => moveBlock(index, -1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Descendre le bloc"
                    disabled={index === current.blocks.length - 1}
                    onClick={() => moveBlock(index, 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    aria-label="Supprimer le bloc"
                    onClick={() => updateCurrent({ blocks: current.blocks.filter((_, i) => i !== index) })}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                {(block.type === "lead" || block.type === "paragraph" || block.type === "benefit") && (
                  <div className="space-y-1.5">
                    <Label htmlFor={`${block.id}-text`}>{block.type === "lead" ? "Texte mis en avant" : "Texte"}</Label>
                    <Textarea
                      id={`${block.id}-text`}
                      rows={4}
                      maxLength={6000}
                      value={block.text}
                      onChange={(event) => updateBlock(index, { text: event.target.value })}
                    />
                  </div>
                )}

                {(block.type === "heading" || block.type === "benefit") && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${block.id}-title`}>{block.type === "benefit" ? "Titre de l’avantage" : "Titre de section"}</Label>
                      <Input
                        id={`${block.id}-title`}
                        maxLength={180}
                        value={block.title}
                        onChange={(event) => updateBlock(index, { title: event.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${block.id}-accent`}>Couleur Axiom</Label>
                      <select
                        id={`${block.id}-accent`}
                        value={block.accent}
                        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        onChange={(event) => updateBlock(index, { accent: event.target.value as AxiomPresentationAccent })}
                      >
                        {(Object.entries(ACCENT_LABELS) as [AxiomPresentationAccent, string][]).map(([accent, label]) => (
                          <option key={accent} value={accent}>{label}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {block.type === "image" && (
                  <div className="space-y-3">
                    <ImageUploader
                      value={block.url}
                      onChange={(url) => updateBlock(index, { url })}
                      label="Photo de la présentation"
                      maxSizeMb={10}
                      previewHeight={180}
                      removeLabel="Supprimer cette photo de la présentation"
                    />
                    <div className="space-y-1.5">
                      <Label htmlFor={`${block.id}-caption`}>Légende ou texte alternatif</Label>
                      <Input
                        id={`${block.id}-caption`}
                        maxLength={300}
                        value={block.caption}
                        onChange={(event) => updateBlock(index, { caption: event.target.value })}
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(["lead", "paragraph", "heading", "benefit", "image", "divider"] as const).map((type) => (
            <Button
              key={type}
              type="button"
              variant="outline"
              className="justify-start"
              disabled={current.blocks.length >= 80 || (type === "image" && imageCount >= 20)}
              onClick={() => addBlock(type)}
            >
              {type === "image" ? <ImagePlus className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
              {BLOCK_LABELS[type]}
            </Button>
          ))}
        </div>

        <p className="text-xs text-muted-foreground">
          {current.blocks.length} blocs · {imageCount}/20 images · textes disponibles en 4 langues
        </p>

        <Button
          type="button"
          className="w-full"
          disabled={saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
        >
          {saveMutation.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Enregistrer le profil de l’entreprise
        </Button>
      </CardContent>
    </Card>
  );
}
