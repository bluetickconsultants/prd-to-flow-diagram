# Document to Mermaid Diagram Application

A vanilla JavaScript web application that converts PRD (Product Requirements Document) or design documents into Mermaid diagrams using an external API.

## Features

- 📄 Upload PDF or DOC/DOCX files
- ✏️ Custom prompt input with default prompt option
- 🔄 External API integration for diagram generation
- 📊 Interactive Mermaid diagram display
- 💾 SQLite database for session storage (client-side)
- 📥 Download diagrams as PNG images
- 📚 Session history management

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start the application:
   - **Option 1**: Run both proxy server and frontend together:
     ```bash
     npm run dev:full
     ```
   - **Option 2**: Run separately (in two terminals):
     ```bash
     # Terminal 1: Start proxy server
     npm run server
     
     # Terminal 2: Start frontend server
     npm start
     ```

3. Open your browser and navigate to:
```
http://localhost:8080
```

**Note**: The proxy server runs on port 3000 and handles API requests to avoid CORS issues.

## Usage

1. **Upload Document**: Click the upload area or drag and drop a PDF or DOC/DOCX file
2. **Configure Prompt**: 
   - Check "Use Default Prompt" to use the predefined prompt
   - Or enter your custom prompt in the textarea
   - Click "Show Default Prompt" to view the default prompt
3. **Process**: Click "Process Document" to extract text and call the API
4. **View Diagram**: The generated Mermaid diagram will be displayed
5. **Download**: Click "Download as Image" to save the diagram as PNG
6. **Session History**: View and manage all your previous sessions

## Technology Stack

- **Frontend**: Vanilla HTML/CSS/JavaScript
- **Backend**: Express.js proxy server (handles CORS)
- **Database**: SQL.js (client-side SQLite)
- **File Processing**: 
  - pdf.js for PDF text extraction
  - mammoth.js for DOC/DOCX text extraction
- **Diagram Rendering**: mermaid.js
- **API**: External POST endpoint at `https://btc123.app.n8n.cloud/webhook-test/document-to-diagram` (accessed via proxy)

## API Integration

The application sends POST requests to the external API with the following structure:

```json
{
  "prompt": "user prompt text",
  "document": "extracted document text"
}
```

The API should return a response containing Mermaid diagram code.

## Database Schema

Sessions are stored in SQLite with the following structure:

- `id` (TEXT PRIMARY KEY) - Unique session identifier
- `file_name` (TEXT) - Original file name
- `file_type` (TEXT) - File type (PDF, DOC, DOCX)
- `file_size` (INTEGER) - File size in bytes
- `upload_date` (TEXT) - Upload timestamp
- `prompt` (TEXT) - User prompt used
- `mermaid_diagram` (TEXT) - Generated Mermaid code
- `created_at` (TEXT) - Session creation timestamp

## Browser Compatibility

- Modern browsers with ES6+ support
- LocalStorage support required for database persistence
- File API support for file uploads

## Notes

- The database is stored in browser localStorage
- File processing happens client-side
- API requests are proxied through the Express server to avoid CORS issues
- Large files may take time to process
- Make sure both the proxy server (port 3000) and frontend server (port 8080) are running

