import assert from "node:assert/strict";
import test from "node:test";
import {
  axiomPresentationContentSchema,
  DEFAULT_AXIOM_PRESENTATION_CONTENT,
  parseAxiomPresentationContent,
} from "./axiom-presentation-content";

test("accepts the existing localized Axiom presentation defaults", () => {
  assert.equal(axiomPresentationContentSchema.safeParse(DEFAULT_AXIOM_PRESENTATION_CONTENT).success, true);
});

test("accepts a locally uploaded image and rejects external image URLs", () => {
  const content = structuredClone(DEFAULT_AXIOM_PRESENTATION_CONTENT);
  content.fr.blocks.push({
    id: "factory-photo",
    type: "image",
    url: `/uploads/image-${"a".repeat(40)}.webp`,
    caption: "Photo de présentation",
  });
  assert.equal(axiomPresentationContentSchema.safeParse(content).success, true);

  content.fr.blocks[3] = {
    id: "factory-photo",
    type: "image",
    url: "https://example.com/photo.jpg",
    caption: "Photo externe",
  };
  assert.equal(axiomPresentationContentSchema.safeParse(content).success, false);
});

test("rejects duplicate block identifiers and more than twenty gallery images", () => {
  const duplicate = structuredClone(DEFAULT_AXIOM_PRESENTATION_CONTENT);
  duplicate.fr.blocks.push({ ...duplicate.fr.blocks[0] });
  assert.equal(axiomPresentationContentSchema.safeParse(duplicate).success, false);

  const tooManyImages = structuredClone(DEFAULT_AXIOM_PRESENTATION_CONTENT);
  for (let index = 0; index < 21; index += 1) {
    tooManyImages.fr.blocks.push({
      id: `image-${index}`,
      type: "image",
      url: `/uploads/image-${String(index).padStart(40, "0")}.jpg`,
      caption: "",
    });
  }
  assert.equal(axiomPresentationContentSchema.safeParse(tooManyImages).success, false);
});

test("falls back to default copy if saved JSON is invalid", () => {
  const parsed = parseAxiomPresentationContent("{not valid json");
  assert.deepEqual(parsed, DEFAULT_AXIOM_PRESENTATION_CONTENT);
});
