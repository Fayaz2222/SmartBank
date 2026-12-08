import { useEffect } from "react";

const SITE = "SmartBank";

// Sets the document title and meta description for the current view.
export function useDocumentMeta(title, description) {
  useEffect(() => {
    if (title === null) return; // another component owns the title
    document.title = title ? `${title} | ${SITE}` : `${SITE} - Secure Digital Banking`;
    if (description) {
      const tag = document.querySelector('meta[name="description"]');
      if (tag) tag.setAttribute("content", description);
    }
  }, [title, description]);
}
