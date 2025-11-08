// Main application logic
class App {
    constructor() {
        this.currentFile = null;
        this.currentSessionId = null;
        this.defaultPrompt = "Convert this document into a flowchart diagram showing the system architecture, data flow, and key components. Preserve the hierarchical structure and relationships described in the document.";
        
        this.init();
    }

    async init() {
        // Initialize database
        await db.init();

        // Set up event listeners (don't block on flowchart.js - it's only needed for rendering)
        this.setupEventListeners();
        
        // Load session history
        this.loadSessions();
        
        // Set default prompt text
        document.getElementById('defaultPromptText').textContent = this.defaultPrompt;
        
        // Check if flowchart.js is loaded (non-blocking warning)
        if (typeof flowchart === 'undefined') {
            console.warn('flowchart.js is not loaded. Diagram rendering may fail. Please check the CDN link.');
        }
    }

    setupEventListeners() {
        // File upload
        const fileInput = document.getElementById('fileInput');
        const fileUploadArea = document.getElementById('fileUploadArea');
        const removeFileBtn = document.getElementById('removeFile');

        fileUploadArea.addEventListener('click', () => {
            if (!document.getElementById('fileInfo').style.display || 
                document.getElementById('fileInfo').style.display === 'none') {
                fileInput.click();
            }
        });

        fileInput.addEventListener('change', (e) => {
            this.handleFileSelect(e.target.files[0]);
        });

        // Drag and drop
        fileUploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            fileUploadArea.classList.add('dragover');
        });

        fileUploadArea.addEventListener('dragleave', () => {
            fileUploadArea.classList.remove('dragover');
        });

        fileUploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            fileUploadArea.classList.remove('dragover');
            const file = e.dataTransfer.files[0];
            if (file) {
                this.handleFileSelect(file);
            }
        });

        removeFileBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.removeFile();
        });

        // Prompt handling
        const useDefaultPrompt = document.getElementById('useDefaultPrompt');
        const customPrompt = document.getElementById('customPrompt');
        const showDefaultBtn = document.getElementById('showDefaultBtn');

        useDefaultPrompt.addEventListener('change', (e) => {
            if (e.target.checked) {
                customPrompt.value = this.defaultPrompt;
                customPrompt.disabled = true;
            } else {
                customPrompt.disabled = false;
            }
        });

        showDefaultBtn.addEventListener('click', () => {
            const display = document.getElementById('defaultPromptDisplay');
            display.style.display = display.style.display === 'none' ? 'block' : 'none';
        });

        // Process button
        document.getElementById('processBtn').addEventListener('click', () => {
            this.processDocument();
        });

        // Download button
        document.getElementById('downloadBtn').addEventListener('click', () => {
            this.downloadDiagram();
        });

        // Refresh sessions
        document.getElementById('refreshSessionsBtn').addEventListener('click', () => {
            this.loadSessions();
        });
    }

    handleFileSelect(file) {
        if (!file) return;

        const validTypes = ['application/pdf', 'application/msword', 
                           'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
        const validExtensions = ['.pdf', '.doc', '.docx'];
        const fileExtension = '.' + file.name.split('.').pop().toLowerCase();

        if (!validTypes.includes(file.type) && !validExtensions.includes(fileExtension)) {
            alert('Please upload a PDF or DOC/DOCX file.');
            return;
        }

        this.currentFile = file;
        
        // Update UI
        document.getElementById('fileName').textContent = file.name;
        document.getElementById('fileInfo').style.display = 'flex';
        document.querySelector('.upload-placeholder').style.display = 'none';
        document.getElementById('processBtn').disabled = false;
    }

    removeFile() {
        this.currentFile = null;
        document.getElementById('fileInput').value = '';
        document.getElementById('fileInfo').style.display = 'none';
        document.querySelector('.upload-placeholder').style.display = 'block';
        document.getElementById('processBtn').disabled = true;
        document.getElementById('diagramSection').style.display = 'none';
    }

    async processDocument() {
        if (!this.currentFile) {
            alert('Please select a file first.');
            return;
        }

        const prompt = document.getElementById('customPrompt').value.trim();
        if (!prompt) {
            alert('Please enter a prompt or use the default prompt.');
            return;
        }

        // Show loading state
        document.getElementById('loading').style.display = 'flex';
        document.getElementById('processBtn').disabled = true;
        document.getElementById('diagramSection').style.display = 'none';

        try {
            // Extract text from file
            const extractionResult = await fileProcessor.processFile(this.currentFile);
            const documentText = extractionResult.text;

            // Call API
            const flowchartDiagram = await apiClient.generateDiagram(prompt, documentText);

            // Display diagram
            await this.displayDiagram(flowchartDiagram);

            // Save session
            await this.saveSession(prompt, flowchartDiagram);

            // Reload sessions
            this.loadSessions();

        } catch (error) {
            alert('Error processing document: ' + error.message);
            console.error('Processing error:', error);
        } finally {
            document.getElementById('loading').style.display = 'none';
            document.getElementById('processBtn').disabled = false;
        }
    }

    async displayDiagram(flowchartCode) {
        const container = document.getElementById('diagramContainer');
        const diagramSection = document.getElementById('diagramSection');
        
        // Show the diagram section first to ensure proper layout
        diagramSection.style.display = 'block';
        
        // Force a reflow to ensure the container has dimensions
        container.offsetHeight;
        
        // Wait a bit for layout to settle
        await new Promise(resolve => setTimeout(resolve, 50));
        
        container.innerHTML = '';

        // Ensure flowchart code is a string and clean
        if (typeof flowchartCode !== 'string') {
            flowchartCode = String(flowchartCode);
        }

        // Final cleanup - remove any remaining escaped characters
        flowchartCode = flowchartCode.replace(/\\n/g, '\n').replace(/\\t/g, '\t').trim();

        console.log('Displaying flowchart diagram (first 200 chars):', flowchartCode.substring(0, 200));

        // Create a unique ID for this diagram
        const diagramId = 'flowchart-diagram-' + Date.now();
        const diagramElement = document.createElement('div');
        diagramElement.id = diagramId;
        diagramElement.className = 'flowchart-container';
        container.appendChild(diagramElement);

        // Wait for next frame to ensure DOM is ready and container has dimensions
        await new Promise(resolve => requestAnimationFrame(resolve));
        
        // Force another reflow after appending
        diagramElement.offsetHeight;

        // Render with flowchart.js
        try {
            // Check if flowchart is available
            if (typeof flowchart === 'undefined') {
                throw new Error('Flowchart.js library is not loaded');
            }

            // Parse the flowchart code
            const chart = flowchart.parse(flowchartCode);
            
            // Draw the flowchart - drawSVG creates SVG inside the element
            chart.drawSVG(diagramElement, {
                'x': 0,
                'y': 0,
                'line-width': 2,
                'line-length': 50,
                'text-margin': 10,
                'font-size': 14,
                'font-color': 'black',
                'line-color': 'black',
                'element-color': 'black',
                'fill': 'white',
                'yes-text': 'yes',
                'no-text': 'no',
                'arrow-end': 'block',
                'scale': 1,
                'flowstate': {}
            });
            
            // Force another reflow after rendering
            diagramElement.offsetHeight;
            
            this.currentFlowchartCode = flowchartCode;
            this.currentFlowchartChart = chart;
            this.currentFlowchartElement = diagramElement;
        } catch (error) {
            console.error('Flowchart rendering error:', error);
            console.error('Flowchart code that failed:', flowchartCode);
            container.innerHTML = `
                <div class="error-message">
                    <p>Error rendering diagram:</p>
                    <pre>${error.message}</pre>
                    <p>Flowchart code:</p>
                    <pre>${this.escapeHtml(flowchartCode)}</pre>
                </div>
            `;
            document.getElementById('diagramSection').style.display = 'block';
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    async saveSession(prompt, flowchartDiagram) {
        const sessionId = this.generateUniqueId();
        const now = new Date().toISOString();

        const sessionData = {
            id: sessionId,
            file_name: this.currentFile.name,
            file_type: this.currentFile.type || this.getFileExtension(this.currentFile.name),
            file_size: this.currentFile.size,
            upload_date: now,
            prompt: prompt,
            mermaid_diagram: flowchartDiagram, // Keep field name for database compatibility
            created_at: now
        };

        db.saveSession(sessionData);
        this.currentSessionId = sessionId;
    }

    generateUniqueId() {
        return 'session-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    }

    getFileExtension(fileName) {
        return fileName.split('.').pop().toLowerCase();
    }

    loadSessions() {
        const sessions = db.getAllSessions();
        const sessionsList = document.getElementById('sessionsList');

        if (sessions.length === 0) {
            sessionsList.innerHTML = '<p class="empty-state">No sessions yet. Upload a document to create your first session.</p>';
            return;
        }

        sessionsList.innerHTML = sessions.map(session => {
            const date = new Date(session.created_at);
            return `
                <div class="session-item">
                    <div class="session-header">
                        <h3>${session.file_name}</h3>
                        <span class="session-date">${date.toLocaleString()}</span>
                    </div>
                    <div class="session-details">
                        <p><strong>Type:</strong> ${session.file_type}</p>
                        <p><strong>Size:</strong> ${this.formatFileSize(session.file_size)}</p>
                        <p><strong>Prompt:</strong> ${session.prompt.substring(0, 100)}${session.prompt.length > 100 ? '...' : ''}</p>
                    </div>
                    <div class="session-actions">
                        <button class="view-session-btn" data-session-id="${session.id}">View Diagram</button>
                        <button class="delete-session-btn" data-session-id="${session.id}">Delete</button>
                    </div>
                </div>
            `;
        }).join('');

        // Add event listeners to session buttons
        sessionsList.querySelectorAll('.view-session-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const sessionId = e.target.dataset.sessionId;
                this.loadSession(sessionId);
            });
        });

        sessionsList.querySelectorAll('.delete-session-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const sessionId = e.target.dataset.sessionId;
                if (confirm('Are you sure you want to delete this session?')) {
                    db.deleteSession(sessionId);
                    this.loadSessions();
                }
            });
        });
    }

    loadSession(sessionId) {
        const session = db.getSessionById(sessionId);
        if (!session) {
            alert('Session not found.');
            return;
        }

        // Display the diagram
        this.displayDiagram(session.mermaid_diagram);
        
        // Scroll to diagram
        document.getElementById('diagramSection').scrollIntoView({ behavior: 'smooth' });
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }

    async downloadDiagram() {
        if (!this.currentFlowchartElement) {
            alert('No diagram to download.');
            return;
        }

        try {
            // Find the SVG element inside the flowchart container
            const svgElement = this.currentFlowchartElement.querySelector('svg');
            if (!svgElement) {
                alert('Diagram not rendered yet.');
                return;
            }

            // Clone the SVG
            const svgClone = svgElement.cloneNode(true);
            
            // Get SVG as string
            const svgData = new XMLSerializer().serializeToString(svgClone);
            
            // Create canvas to convert SVG to PNG
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();
            
            const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);

            img.onload = () => {
                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);
                
                canvas.toBlob((blob) => {
                    const downloadUrl = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = downloadUrl;
                    a.download = `flowchart-${Date.now()}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(downloadUrl);
                });
                
                URL.revokeObjectURL(url);
            };

            img.src = url;
        } catch (error) {
            console.error('Download error:', error);
            alert('Error downloading diagram: ' + error.message);
        }
    }
}

// Initialize app when DOM is ready and flowchart.js is loaded
function initializeApp() {
    // Wait for flowchart.js to be available
    if (typeof flowchart === 'undefined') {
        console.warn('Waiting for flowchart.js to load...');
        setTimeout(initializeApp, 100);
        return;
    }
    
    window.app = new App();
}

// Try to initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    // DOM is already ready
    initializeApp();
}

