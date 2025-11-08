// API client module for external API communication
class ApiClient {
    constructor() {
        // Use local proxy server to avoid CORS issues
        this.apiUrl = 'http://localhost:3000/api/generate-diagram';
    }

    async generateDiagram(prompt, document) {
        console.log('Generating diagram with prompt:', prompt);
        console.log('Document:', document);
        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    prompt: prompt,
                    document: document
                })
            });

            if (!response.ok) {
                throw new Error(`API request failed: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            
            // Handle different response formats
            // The API might return the flowchart diagram in different fields
            let flowchartDiagram = null;
            
            if (data.flowchart) {
                flowchartDiagram = data.flowchart;
            } else if (data.diagram) {
                flowchartDiagram = data.diagram;
            } else if (data.mermaid) {
                flowchartDiagram = data.mermaid; // Support legacy mermaid field name
            } else if (data.response) {
                flowchartDiagram = data.response;
            } else if (typeof data === 'string') {
                flowchartDiagram = data;
            } else {
                // Try to find flowchart code in the response
                const responseText = JSON.stringify(data);
                const flowchartMatch = responseText.match(/```flowchart\n([\s\S]*?)```/);
                if (flowchartMatch) {
                    flowchartDiagram = flowchartMatch[1];
                } else {
                    flowchartDiagram = responseText;
                }
            }

            if (!flowchartDiagram) {
                throw new Error('No flowchart diagram found in API response');
            }

            // Clean and parse the flowchart diagram
            flowchartDiagram = this.parseFlowchartDiagram(flowchartDiagram);

            return flowchartDiagram;
        } catch (error) {
            console.error('API call error:', error);
            throw new Error('Failed to generate diagram: ' + error.message);
        }
    }

    parseFlowchartDiagram(diagram) {
        if (!diagram || typeof diagram !== 'string') {
            return diagram;
        }

        // If the diagram is a JSON string (double-encoded), parse it first
        let parsed = diagram;
        try {
            // Check if it's a JSON string that needs parsing
            if (diagram.startsWith('"') && diagram.endsWith('"')) {
                parsed = JSON.parse(diagram);
            }
        } catch (e) {
            // Not a JSON string, use as is
            parsed = diagram;
        }

        // Convert escaped newlines (\n) to actual newlines
        parsed = parsed.replace(/\\n/g, '\n');
        
        // Convert escaped tabs (\t) to actual tabs
        parsed = parsed.replace(/\\t/g, '\t');
        
        // Remove any trailing/leading whitespace but preserve structure
        parsed = parsed.trim();
        
        // Remove markdown code block markers if present
        parsed = parsed.replace(/^```mermaid\s*/i, '');
        parsed = parsed.replace(/^```\s*/g, '');
        parsed = parsed.replace(/\s*```$/g, '');

        console.log('Parsed mermaid diagram:', parsed);
        return parsed;
    }
}

// Export singleton instance
const apiClient = new ApiClient();

