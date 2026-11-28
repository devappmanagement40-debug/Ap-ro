import "./_group.css";
import { LanguagePickerSheetPreview } from "./_shared/LanguagePickerSheetPreview";
import { AuthPreviewFrame, PreviewI18nProvider } from "./_shared/PreviewSupport";

export function Refined() {
  return (
    <PreviewI18nProvider>
      <AuthPreviewFrame>
        <LanguagePickerSheetPreview />
      </AuthPreviewFrame>
    </PreviewI18nProvider>
  );
}
