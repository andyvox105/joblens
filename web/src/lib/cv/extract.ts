import mammoth from "mammoth";

// pdfjs-dist (used internally by pdf-parse) reaches for DOMMatrix during text-position
// transforms. It normally gets this from @napi-rs/canvas, but that native binary doesn't
// load in Vercel's serverless runtime, so pdfjs crashes with "DOMMatrix is not defined".
// A pure-JS polyfill avoids depending on the native canvas module entirely.
async function ensureDOMMatrixPolyfill() {
  if (typeof globalThis.DOMMatrix === "undefined") {
    const DOMMatrixPolyfill = (await import("dommatrix")).default;
    globalThis.DOMMatrix = DOMMatrixPolyfill;
  }
}

export async function extractText(
  buffer: Buffer,
  filename: string
): Promise<string> {
  const ext = filename.toLowerCase().split(".").pop();

  if (ext === "pdf") {
    await ensureDOMMatrixPolyfill();
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }

  if (ext === "docx" || ext === "doc") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  if (ext === "txt" || ext === "md") {
    return buffer.toString("utf-8");
  }

  throw new Error(`Unsupported file type: .${ext} (use PDF, DOCX, or TXT)`);
}
