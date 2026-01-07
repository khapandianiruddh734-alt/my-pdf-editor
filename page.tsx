"use client";
import React, { useState, useRef } from 'react';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { Upload, Download, Type, FileText, Eraser, Save, Plus, Trash2 } from 'lucide-react';

interface TextLayer {
  id: number;
  text: string;
  x: number;
  y: number;
  width: number;
}

export default function FreshPdfEditor() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [textLayers, setTextLayers] = useState<TextLayer[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type === "application/pdf") {
      setPdfFile(file);
      setPdfUrl(URL.createObjectURL(file));
      setTextLayers([]); 
    } else {
      alert("Please upload a valid PDF file.");
    }
  };

  const addTextItem = () => {
    const newItem: TextLayer = {
      id: Date.now(),
      text: "New Text",
      x: 150,
      y: 150,
      width: 150
    };
    setTextLayers([...textLayers, newItem]);
  };

  const updateText = (id: number, newText: string) => {
    setTextLayers(textLayers.map(l => l.id === id ? { ...l, text: newText } : l));
  };

  const removeText = (id: number) => {
    setTextLayers(textLayers.filter(l => l.id !== id));
  };

  const downloadEditedPdf = async () => {
    if (!pdfFile) return;
    setIsProcessing(true);

    try {
      const existingPdfBytes = await pdfFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(existingPdfBytes);
      const pages = pdfDoc.getPages();
      const firstPage = pages[0];
      const { width, height } = firstPage.getSize();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

      for (const layer of textLayers) {
        // 1. Map Browser coordinates to PDF coordinates
        // Browser is 600px wide, PDF is 'width' pts wide
        const pdfX = (layer.x / 600) * width;
        const pdfY = height - ((layer.y / 800) * height);

        // 2. WHITEOUT: Draw a white box to hide what's underneath
        firstPage.drawRectangle({
          x: pdfX,
          y: pdfY - 5,
          width: (layer.width / 600) * width,
          height: 20,
          color: rgb(1, 1, 1),
        });

        // 3. TEXT: Draw the new text on top
        firstPage.drawText(layer.text, {
          x: pdfX,
          y: pdfY,
          size: 14,
          font: font,
          color: rgb(0, 0, 0),
        });
      }

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `edited_${pdfFile.name}`;
      link.click();
    } catch (error) {
      console.error("PDF Processing Error:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7f8] text-slate-900 font-sans">
      {/* Header Bar */}
      <nav className="bg-white border-b border-gray-200 px-8 py-4 flex justify-between items-center sticky top-0 z-50 shadow-sm">
        <div className="flex items-center gap-2 text-red-600">
          <FileText size={28} strokeWidth={2.5} />
          <span className="font-extrabold text-2xl tracking-tight text-slate-800">PDF<span className="text-red-600">Forge</span></span>
        </div>

        <div className="flex gap-3">
          <button 
            onClick={addTextItem}
            disabled={!pdfFile}
            className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-lg font-medium transition disabled:opacity-50"
          >
            <Plus size={18} /> Add Text / Whiteout
          </button>
          <button 
            onClick={downloadEditedPdf}
            disabled={!pdfFile || isProcessing}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg font-bold shadow-lg shadow-red-200 transition disabled:opacity-50"
          >
            {isProcessing ? "Processing..." : <><Save size={18} /> Export PDF</>}
          </button>
        </div>
      </nav>

      <main className="p-10 flex flex-col items-center">
        {!pdfFile ? (
          <div className="w-full max-w-2xl text-center mt-20">
            <div className="bg-white p-12 rounded-3xl border-2 border-dashed border-gray-300 hover:border-red-400 transition-all cursor-pointer group">
              <input type="file" className="hidden" id="pdf-upload" accept=".pdf" onChange={handleFileUpload} />
              <label htmlFor="pdf-upload" className="cursor-pointer">
                <Upload className="w-16 h-16 mx-auto mb-4 text-gray-300 group-hover:text-red-500 transition-colors" />
                <h2 className="text-2xl font-bold mb-2">Drop your PDF here</h2>
                <p className="text-gray-500">or click to browse your files</p>
              </label>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6">
            <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2 rounded-md text-sm">
              💡 <strong>Tip:</strong> Position the text boxes over the names you want to change.
            </div>
            
            <div 
              ref={containerRef}
              className="relative bg-white shadow-2xl rounded-sm border border-gray-300 overflow-hidden"
              style={{ width: '600px', height: '800px' }}
            >
              {/* PDF Preview Layer */}
              <iframe src={`${pdfUrl}#toolbar=0&navpanes=0`} className="absolute inset-0 w-full h-full pointer-events-none" />

              {/* Editing Layer */}
              {textLayers.map((layer) => (
                <div
                  key={layer.id}
                  style={{ left: layer.x, top: layer.y }}
                  className="absolute z-30 group flex flex-col gap-1"
                >
                  <div className="flex items-center bg-white border border-red-500 shadow-md rounded overflow-hidden">
                    <input
                      type="text"
                      value={layer.text}
                      onChange={(e) => updateText(layer.id, e.target.value)}
                      className="px-2 py-1 text-sm text-black outline-none min-w-[100px]"
                      autoFocus
                    />
                    <button 
                      onClick={() => removeText(layer.id)}
                      className="bg-red-500 text-white p-1 hover:bg-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  {/* Draggable Handle (Visual Only) */}
                  <div className="w-full h-1 bg-red-400 cursor-move opacity-0 group-hover:opacity-100" />
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
