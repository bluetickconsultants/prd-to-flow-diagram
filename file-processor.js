// File processing module for PDF and DOC extraction
class FileProcessor {
    constructor() {
        // Set up PDF.js worker
        if (typeof pdfjsLib !== 'undefined') {
            pdfjsLib.GlobalWorkerOptions.workerSrc = 
                'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
        }
    }

    async processFile(file) {
        const fileType = this.getFileType(file.name);
        
        if (fileType === 'pdf') {
            return await this.extractFromPDF(file);
        } else if (fileType === 'doc' || fileType === 'docx') {
            return await this.extractFromDOC(file);
        } else {
            throw new Error('Unsupported file type. Please upload PDF or DOC/DOCX files.');
        }
    }

    getFileType(fileName) {
        const extension = fileName.split('.').pop().toLowerCase();
        if (extension === 'pdf') return 'pdf';
        if (extension === 'doc' || extension === 'docx') return extension;
        return null;
    }

    async extractFromPDF(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            
            let fullText = '';
            const numPages = pdf.numPages;

            for (let pageNum = 1; pageNum <= numPages; pageNum++) {
                const page = await pdf.getPage(pageNum);
                const textContent = await page.getTextContent();
                
                // Preserve structure by maintaining line breaks and spacing
                let pageText = '';
                let lastY = null;
                
                textContent.items.forEach((item) => {
                    const y = item.transform[5];
                    
                    // Add line break if Y position changed significantly
                    if (lastY !== null && Math.abs(lastY - y) > 5) {
                        pageText += '\n';
                    }
                    
                    pageText += item.str + ' ';
                    lastY = y;
                });
                
                fullText += pageText + '\n\n';
            }

            return {
                text: fullText.trim(),
                metadata: {
                    pages: numPages,
                    type: 'pdf'
                }
            };
        } catch (error) {
            console.error('PDF extraction error:', error);
            throw new Error('Failed to extract text from PDF: ' + error.message);
        }
    }

    async extractFromDOC(file) {
        try {
            const arrayBuffer = await file.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            
            // mammoth returns text with structure preserved
            const text = result.value;
            
            return {
                text: text,
                metadata: {
                    type: file.name.endsWith('.docx') ? 'docx' : 'doc'
                }
            };
        } catch (error) {
            console.error('DOC extraction error:', error);
            throw new Error('Failed to extract text from DOC: ' + error.message);
        }
    }
}

// Export singleton instance
const fileProcessor = new FileProcessor();

