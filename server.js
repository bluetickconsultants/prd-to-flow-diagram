// Express proxy server to handle CORS
const express = require('express');
const cors = require('cors');

const app = express();
const PORT = 3000;
const API_URL = 'https://btc123.app.n8n.cloud/webhook-test/document-to-diagram';

// Enable CORS for all routes with explicit configuration
app.use(cors({
    origin: ['http://localhost:8080', 'http://127.0.0.1:8080'],
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Handle preflight requests
app.options('*', cors());

app.use(express.json({ limit: '50mb' })); // Increase limit for large documents

// Request logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
    next();
});

// Use built-in fetch (Node 18+) or node-fetch
let fetch;
try {
    // Try to use built-in fetch (Node 18+)
    if (globalThis.fetch) {
        fetch = globalThis.fetch;
    } else {
        // Fallback to node-fetch
        fetch = require('node-fetch');
    }
} catch (e) {
    // If node-fetch is not available, use built-in fetch
    fetch = globalThis.fetch;
}

// Proxy endpoint
app.post('/api/generate-diagram', async (req, res) => {
    try {
        const { prompt, document } = req.body;

        if (!prompt || !document) {
            return res.status(400).json({ 
                error: 'Missing required parameters: prompt and document' 
            });
        }

        console.log('Proxying request to API:', API_URL);
        console.log('Request body size:', JSON.stringify({ prompt, document }).length, 'bytes');
        
        const requestBody = JSON.stringify({
            prompt: prompt,
            document: document
        });

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            body: requestBody
        });

        console.log('API Response status:', response.status, response.statusText);
        console.log('API Response headers:', Object.fromEntries(response.headers.entries()));

        // Get response text first to see what we're getting
        const responseText = await response.text();
        console.log('API Response body (first 500 chars):', responseText.substring(0, 500));

        if (!response.ok) {
            // Try to parse error response
            let errorData;
            try {
                errorData = JSON.parse(responseText);
            } catch (e) {
                errorData = { message: responseText };
            }
            
            console.error('API Error Response:', errorData);
            return res.status(response.status).json({ 
                error: `API request failed: ${response.status} ${response.statusText}`,
                details: errorData
            });
        }

        // Try to parse JSON response
        let data;
        try {
            data = JSON.parse(responseText);
            
            // If the response is a string containing mermaid code, ensure it's properly formatted
            // Check if the entire response is just a string (common for webhook responses)
            if (typeof data === 'string') {
                // It might be a JSON-encoded string, try parsing again
                try {
                    const doubleParsed = JSON.parse(data);
                    data = doubleParsed;
                } catch (e2) {
                    // It's just a plain string, use it as is
                    // This handles cases where API returns: "flowchart TD\n..."
                    data = { mermaid: data };
                }
            }
        } catch (e) {
            // If not JSON, return as text wrapped in an object
            data = { mermaid: responseText };
        }
        
        // Forward the response to the client
        res.json(data);
    } catch (error) {
        console.error('Proxy error:', error);
        console.error('Error stack:', error.stack);
        res.status(500).json({ 
            error: 'Failed to generate diagram: ' + error.message,
            details: error.stack
        });
    }
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Test endpoint to verify proxy server is accessible
app.get('/api/test', (req, res) => {
    res.json({ 
        message: 'Proxy server is running',
        timestamp: new Date().toISOString(),
        apiUrl: API_URL
    });
});

// Test endpoint to verify API connectivity
app.get('/api/test-connection', async (req, res) => {
    try {
        console.log('Testing connection to:', API_URL);
        const response = await fetch(API_URL, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
            }
        });
        
        res.json({
            status: response.status,
            statusText: response.statusText,
            headers: Object.fromEntries(response.headers.entries()),
            message: response.ok ? 'API endpoint is reachable' : 'API endpoint returned an error'
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to connect to API',
            message: error.message
        });
    }
});

app.listen(PORT, () => {
    console.log(`Proxy server running on http://localhost:${PORT}`);
    console.log(`API endpoint: http://localhost:${PORT}/api/generate-diagram`);
});

