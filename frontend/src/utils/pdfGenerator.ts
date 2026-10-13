import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import toast from 'react-hot-toast';

export async function downloadQuotationPDF(elementId: string, filename: string) {
  const element = document.getElementById(elementId);
  if (!element) {
    toast.error('Gagal menemukan elemen quotation untuk diexport.');
    return;
  }

  const toastId = toast.loading('Sedang menyiapkan file PDF...');

  // Find the scale wrapper container (parent of parent)
  const scaleWrapper = element.parentElement?.parentElement;
  const originalScaleFactor = scaleWrapper?.style.getPropertyValue('--scale-factor') || '';

  try {
    // Temporarily force scale-factor to 1 to render layout at native dimensions (unscaled)
    if (scaleWrapper) {
      scaleWrapper.style.setProperty('--scale-factor', '1');
    }

    // Wait for document fonts to be fully loaded before capturing
    await document.fonts.ready;

    // Find all page elements inside the container.
    // If the quotation is multi-page, it will contain elements with a class matching 'a4Page'.
    // If it is single-page, pageElements will be empty, and we will capture the main element.
    const pageElements = Array.from(element.querySelectorAll('[class*="a4Page"]'));
    const targets = pageElements.length > 0 ? (pageElements as HTMLElement[]) : [element];

    const pdf = new jsPDF('p', 'pt', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];

      const canvas = await html2canvas(target, {
        scale: 2, // High resolution (300 DPI equivalent)
        useCORS: true, // Crucial for loading Firebase Storage image URLs without CORS taint
        allowTaint: false,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: 794, // Lock viewport width to A4 width to prevent media query mismatch
        windowHeight: 1123,
        onclone: (clonedDoc) => {
          // Copy Google Fonts <link> and local <style> tags to the cloned document's head
          // to ensure the font is correctly loaded and rendered inside the iframe container.
          const styleAndLinkTags = document.head.querySelectorAll('link, style');
          styleAndLinkTags.forEach((tag) => {
            clonedDoc.head.appendChild(tag.cloneNode(true));
          });

          // Find the cloned equivalent of our target element
          const clonedTargets = Array.from(clonedDoc.querySelectorAll('[class*="a4Page"]'));
          const clonedElement = pageElements.length > 0
            ? (clonedTargets[i] as HTMLElement)
            : (clonedDoc.getElementById(elementId) as HTMLElement);

          if (clonedElement) {
            clonedElement.style.transform = 'none';
            clonedElement.style.width = '794px';
            clonedElement.style.minHeight = '1123px';
            clonedElement.style.height = 'auto';
            clonedElement.style.margin = '0';

            let parent = clonedElement.parentElement;
            while (parent && parent !== clonedDoc.body) {
              if (parent instanceof HTMLElement) {
                parent.style.transform = 'none';
                parent.style.width = 'auto';
                parent.style.height = 'auto';
                parent.style.minHeight = '0';
                parent.style.maxHeight = 'none';
                parent.style.overflow = 'visible';
                parent.style.position = 'static';
              }
              parent = parent.parentElement;
            }
          }
        },
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);

      if (i > 0) {
        pdf.addPage();
      }

      if (pageElements.length > 0) {
        // Multi-page setup: each target is pre-formatted as exactly A4 size
        pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);
      } else {
        // Single-page setup: keep original aspect ratio contain scaling
        const canvasRatio = canvas.width / canvas.height;
        const pdfRatio = pdfWidth / pdfHeight;
        let drawWidth = pdfWidth;
        let drawHeight = pdfHeight;
        let xOffset = 0;
        let yOffset = 0;

        if (canvasRatio > pdfRatio) {
          drawWidth = pdfWidth;
          drawHeight = pdfWidth / canvasRatio;
          yOffset = (pdfHeight - drawHeight) / 2;
        } else {
          drawHeight = pdfHeight;
          drawWidth = pdfHeight * canvasRatio;
          xOffset = (pdfWidth - drawWidth) / 2;
        }

        pdf.addImage(imgData, 'JPEG', xOffset, yOffset, drawWidth, drawHeight);
      }
    }

    // Restore original scale factor immediately after capturing
    if (scaleWrapper) {
      if (originalScaleFactor) {
        scaleWrapper.style.setProperty('--scale-factor', originalScaleFactor);
      } else {
        scaleWrapper.style.removeProperty('--scale-factor');
      }
    }

    pdf.save(filename);
    toast.success('File PDF berhasil diunduh!', { id: toastId });
  } catch (error) {
    console.error('[downloadQuotationPDF] Error:', error);
    // Ensure restore happens even if generation fails
    if (scaleWrapper) {
      if (originalScaleFactor) {
        scaleWrapper.style.setProperty('--scale-factor', originalScaleFactor);
      } else {
        scaleWrapper.style.removeProperty('--scale-factor');
      }
    }
    toast.error('Gagal membuat file PDF. Silakan coba lagi.', { id: toastId });
  }
}
