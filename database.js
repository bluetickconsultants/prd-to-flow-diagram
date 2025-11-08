// Database module for SQLite operations
class Database {
    constructor() {
        this.db = null;
        this.initPromise = null;
    }

    async init() {
        if (this.initPromise) {
            return this.initPromise;
        }

        this.initPromise = (async () => {
            try {
                const SQL = await initSqlJs({
                    locateFile: file => `https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/${file}`
                });
                
                // Try to load existing database from localStorage
                const savedDb = localStorage.getItem('docToChartsDb');
                if (savedDb) {
                    const uint8Array = new Uint8Array(JSON.parse(savedDb));
                    this.db = new SQL.Database(uint8Array);
                } else {
                    this.db = new SQL.Database();
                }

                // Create sessions table if it doesn't exist
                this.createTable();
                
                // Auto-save to localStorage periodically
                this.autoSave();
                
                return this.db;
            } catch (error) {
                console.error('Database initialization error:', error);
                throw error;
            }
        })();

        return this.initPromise;
    }

    createTable() {
        const createTableSQL = `
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                file_name TEXT NOT NULL,
                file_type TEXT NOT NULL,
                file_size INTEGER NOT NULL,
                upload_date TEXT NOT NULL,
                prompt TEXT NOT NULL,
                mermaid_diagram TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        `;
        this.db.run(createTableSQL);
    }

    saveSession(sessionData) {
        const { id, file_name, file_type, file_size, upload_date, prompt, mermaid_diagram, created_at } = sessionData;
        
        const insertSQL = `
            INSERT OR REPLACE INTO sessions 
            (id, file_name, file_type, file_size, upload_date, prompt, mermaid_diagram, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;
        
        this.db.run(insertSQL, [
            id,
            file_name,
            file_type,
            file_size,
            upload_date,
            prompt,
            mermaid_diagram,
            created_at
        ]);

        this.saveToLocalStorage();
    }

    getAllSessions() {
        const result = this.db.exec('SELECT * FROM sessions ORDER BY created_at DESC');
        if (result.length === 0) {
            return [];
        }

        const columns = result[0].columns;
        const values = result[0].values;
        const sessions = [];

        for (let i = 0; i < values.length; i++) {
            const session = {};
            columns.forEach((col, index) => {
                session[col] = values[i][index];
            });
            sessions.push(session);
        }

        return sessions;
    }

    getSessionById(id) {
        const stmt = this.db.prepare('SELECT * FROM sessions WHERE id = ?');
        stmt.bind([id]);
        
        const result = [];
        while (stmt.step()) {
            const row = stmt.getAsObject();
            result.push(row);
        }
        stmt.free();
        
        if (result.length === 0) {
            return null;
        }

        return result[0];
    }

    deleteSession(id) {
        this.db.run('DELETE FROM sessions WHERE id = ?', [id]);
        this.saveToLocalStorage();
    }

    saveToLocalStorage() {
        try {
            const data = this.db.export();
            const buffer = Array.from(data);
            localStorage.setItem('docToChartsDb', JSON.stringify(buffer));
        } catch (error) {
            console.error('Error saving to localStorage:', error);
        }
    }

    autoSave() {
        // Auto-save every 30 seconds
        setInterval(() => {
            this.saveToLocalStorage();
        }, 30000);
    }
}

// Export singleton instance
const db = new Database();

