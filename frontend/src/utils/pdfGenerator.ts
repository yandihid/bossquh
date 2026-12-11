import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import toast from 'react-hot-toast';

function waitForAnimationFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    let remaining = count;
    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) {
        resolve();
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  });
}

export async function buildQuotationPDF(elementId: string): Promise<jsPDF> {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('Gagal menemukan elemen quotation untuk diexport.');
  }

  const scaleWrapper = element.parentElement?.parentElement;
  const originalScaleFactor = scaleWrapper?.style.getPropertyValue('--scale-factor') || '';

  try {
    // Render layout at native unscaled 794px A4 width before capturing
    if (scaleWrapper) {
      scaleWrapper.style.setProperty('--scale-factor', '1');
    }

    await document.fonts.ready;
    await waitForAnimationFrames(2);

    const pageElements = Array.from(element.querySelectorAll<HTMLElement>('[class*="a4Page"]'));
    const targets = pageElements.length > 0 ? pageElements : [element];

    const pdf = new jsPDF('p', 'pt', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      const targetHeight = Math.max(1123, target.scrollHeight);

      const canvas = await html2canvas(target, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: 794,
        windowHeight: targetHeight,
        onclone: (clonedDoc) => {
          const clonedTargets = Array.from(clonedDoc.querySelectorAll<HTMLElement>('[class*="a4Page"]'));
          const clonedElement =
            pageElements.length > 0
              ? clonedTargets[i]
              : clonedDoc.getElementById(elementId);

          if (clonedElement) {
            clonedElement.style.transform = 'none';
            clonedElement.style.width = '794px';
            clonedElement.style.minHeight = '1123px';
            clonedElement.style.height = target.scrollHeight <= 1123 ? '1123px' : 'auto';
            clonedElement.style.margin = '0';
            clonedElement.style.boxShadow = 'none';
            clonedElement.style.borderRadius = '0';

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

      const imgData = canvas.toDataURL('image/png');

      if (i > 0) {
        pdf.addPage();
      }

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

      pdf.addImage(imgData, 'PNG', xOffset, yOffset, drawWidth, drawHeight, undefined, 'FAST');
    }

    return pdf;
  } finally {
    if (scaleWrapper) {
      if (originalScaleFactor) {
        scaleWrapper.style.setProperty('--scale-factor', originalScaleFactor);
      } else {
        scaleWrapper.style.removeProperty('--scale-factor');
      }
    }
  }
}

export async function downloadQuotationPDF(elementId: string, filename: string) {
  const element = document.getElementById(elementId);
  if (!element) {
    toast.error('Gagal menemukan elemen quotation untuk diexport.');
    return;
  }

  const toastId = toast.loading('Sedang menyiapkan file PDF...');

  try {
    const pdf = await buildQuotationPDF(elementId);
    pdf.save(filename);
    toast.success('File PDF berhasil diunduh!', { id: toastId });
  } catch (error) {
    console.error('[downloadQuotationPDF] Error:', error);
    toast.error('Gagal membuat file PDF. Silakan coba lagi.', { id: toastId });
  }
}
