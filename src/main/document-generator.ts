import fs from 'fs';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import PDFDocument from 'pdfkit';

export type DocFormat = 'txt' | 'docx' | 'pdf';

export async function generateDocument(
  content: string,
  format: DocFormat,
  filePath: string
): Promise<void> {
  switch (format) {
    case 'docx':
      return generateDocx(content, filePath);
    case 'pdf':
      return generatePdf(content, filePath);
    case 'txt':
    default:
      fs.writeFileSync(filePath, content, 'utf-8');
  }
}

async function generateDocx(content: string, filePath: string): Promise<void> {
  const lines = content.split('\n');
  const children: Paragraph[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  for (const line of lines) {
    // Code block handling
    if (line.trim().startsWith('```')) {
      if (inCodeBlock && codeLines.length > 0) {
        children.push(
          new Paragraph({
            children: codeLines.map(l => new TextRun({ text: l + '\n', font: 'Consolas', size: 18 })),
            spacing: { after: 120, before: 60 },
            shading: { fill: 'F3F4F6' },
          })
        );
        codeLines = [];
      }
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    // Headings
    if (line.startsWith('# ')) {
      children.push(new Paragraph({ text: line.slice(2), heading: HeadingLevel.HEADING_1, spacing: { after: 200, before: 240 } }));
    } else if (line.startsWith('## ')) {
      children.push(new Paragraph({ text: line.slice(3), heading: HeadingLevel.HEADING_2, spacing: { after: 160, before: 200 } }));
    } else if (line.startsWith('### ')) {
      children.push(new Paragraph({ text: line.slice(4), heading: HeadingLevel.HEADING_3, spacing: { after: 120, before: 160 } }));
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: '  •  ' + line.slice(2), size: 22 })],
          spacing: { after: 60 },
        })
      );
    } else {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line || ' ', size: 22 })],
          spacing: { after: 80 },
        })
      );
    }
  }

  // Handle unclosed code block
  if (inCodeBlock && codeLines.length > 0) {
    children.push(
      new Paragraph({
        children: codeLines.map(l => new TextRun({ text: l + '\n', font: 'Consolas', size: 18 })),
        spacing: { after: 120 },
      })
    );
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: 'Microsoft YaHei', size: 22 },
        },
      },
    },
    sections: [{ children }],
  });

  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(filePath, buffer);
}

function generatePdf(content: string, filePath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Try system fonts — prefer TTF over TTC (pdfkit may not support TTC)
    const fontPaths = [
      'C:/Windows/Fonts/arialuni.ttf',   // Arial Unicode MS (TTF, full CJK)
      'C:/Windows/Fonts/msyh.ttf',       // Microsoft YaHei TTF variant
      '/System/Library/Fonts/PingFang.ttc',
      '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc',
      '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    ];
    let fontLoaded = false;
    for (const fp of fontPaths) {
      if (fs.existsSync(fp)) {
        try {
          doc.font(fp);
          fontLoaded = true;
          break;
        } catch {}
      }
    }

    doc.fontSize(11);
    const lines = content.split('\n');
    for (const line of lines) {
      const text = line || ' ';
      const h = doc.heightOfString(text, { width: doc.page.width - 100 });
      if (doc.y + h > doc.page.height - 50) {
        doc.addPage();
      }
      doc.text(text, { lineBreak: true });
    }

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}
