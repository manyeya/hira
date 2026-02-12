import { open, type DB, type Scalar } from '@op-engineering/op-sqlite';

let db: DB | null = null;

/**
 * Initialize the SQLite database
 * This should be called once when the app starts
 */
export async function initDatabase(): Promise<DB> {
    if (db) {
        return db;
    }

    // Open the database
    db = open({ name: 'hira_chat.db' });

    // Run migrations
    await runMigrations(db);

    console.log('Database initialized successfully');
    return db;
}

/**
 * Run database migrations
 */
async function runMigrations(database: DB): Promise<void> {
    // Create migrations tracking table
    await database.execute(`
        CREATE TABLE IF NOT EXISTS _migrations (
            id INTEGER PRIMARY KEY,
            applied_at INTEGER NOT NULL
        )
    `);

    // Get applied migrations
    const result = await database.execute('SELECT id FROM _migrations ORDER BY id');
    const applied = new Set(result.rows?.map((r: Record<string, Scalar>) => r.id as number) ?? []);

    // Apply migration 0 if not applied
    if (!applied.has(0)) {
        console.log('Applying migration 0...');
        await database.execute(`
            -- Conversations table
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                type TEXT NOT NULL DEFAULT 'direct',
                name TEXT,
                last_message_id TEXT,
                last_message_at INTEGER,
                unread_count INTEGER DEFAULT 0,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            );

            -- Messages table
            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                conversation_id TEXT NOT NULL,
                sender_id TEXT NOT NULL,
                content_encrypted TEXT,
                media_url TEXT,
                media_type TEXT,
                media_local_path TEXT,
                status TEXT DEFAULT 'sending',
                created_at INTEGER NOT NULL,
                delivered_at INTEGER,
                read_at INTEGER,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            );

            -- Index for faster message queries
            CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
            CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);
            CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);

            -- Conversation participants table
            CREATE TABLE IF NOT EXISTS conversation_participants (
                conversation_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                user_name TEXT,
                user_phone TEXT,
                joined_at INTEGER NOT NULL,
                PRIMARY KEY (conversation_id, user_id),
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            );

            -- Index for finding conversations by user
            CREATE INDEX IF NOT EXISTS idx_participants_user ON conversation_participants(user_id);

            -- Keys table for E2E encryption
            CREATE TABLE IF NOT EXISTS keys (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                key_type TEXT NOT NULL,
                public_key TEXT NOT NULL,
                private_key_encrypted TEXT,
                created_at INTEGER NOT NULL
            );

            -- Index for key lookups
            CREATE INDEX IF NOT EXISTS idx_keys_user ON keys(user_id);
            CREATE INDEX IF NOT EXISTS idx_keys_type ON keys(key_type);

            -- Outbound message queue
            CREATE TABLE IF NOT EXISTS outbound_queue (
                id TEXT PRIMARY KEY,
                recipient_id TEXT NOT NULL,
                conversation_id TEXT NOT NULL,
                data TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                retry_count INTEGER DEFAULT 0
            );

            -- Index for pending messages
            CREATE INDEX IF NOT EXISTS idx_outbound_recipient ON outbound_queue(recipient_id);
            CREATE INDEX IF NOT EXISTS idx_outbound_created ON outbound_queue(created_at);

            -- Media table
            CREATE TABLE IF NOT EXISTS media (
                id TEXT PRIMARY KEY,
                message_id TEXT NOT NULL,
                local_path TEXT,
                remote_url TEXT,
                mime_type TEXT,
                size INTEGER,
                download_status INTEGER DEFAULT 0,
                FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
            );

            -- Index for media lookups
            CREATE INDEX IF NOT EXISTS idx_media_message ON media(message_id);

            -- Contacts table (cached from server)
            CREATE TABLE IF NOT EXISTS contacts (
                id TEXT PRIMARY KEY,
                phone TEXT UNIQUE NOT NULL,
                name TEXT,
                image TEXT,
                public_key TEXT,
                last_synced INTEGER
            );

            -- Index for contact lookups
            CREATE INDEX IF NOT EXISTS idx_contacts_phone ON contacts(phone);
        `);
        await database.execute('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)', [0, Date.now()]);
        console.log('Migration 0 applied successfully');
    }
}

/**
 * Get the database instance
 * Throws if database hasn't been initialized
 */
export function getDatabase(): DB {
    if (!db) {
        throw new Error('Database not initialized. Call initDatabase() first.');
    }
    return db;
}

/**
 * Close the database connection
 * Should be called when the app is shutting down
 */
export function closeDatabase(): void {
    if (db) {
        db.close();
        db = null;
        console.log('Database closed');
    }
}

/**
 * Execute a SQL query and return the results
 */
export async function executeQuery<T = unknown>(
    sql: string,
    params: Scalar[] = []
): Promise<T[]> {
    const database = getDatabase();
    const result = await database.execute(sql, params);
    return (result.rows ?? []) as T[];
}

/**
 * Execute a SQL statement (INSERT, UPDATE, DELETE)
 * Returns the number of affected rows
 */
export async function executeStatement(
    sql: string,
    params: Scalar[] = []
): Promise<{ rowsAffected: number; insertId?: number }> {
    const database = getDatabase();
    const result = await database.execute(sql, params);
    return {
        rowsAffected: result.rowsAffected ?? 0,
        insertId: result.insertId,
    };
}

/**
 * Execute multiple SQL statements in a transaction
 */
export async function transaction<T>(
    callback: (db: DB) => Promise<T>
): Promise<T> {
    const database = getDatabase();

    await database.execute('BEGIN TRANSACTION');

    try {
        const result = await callback(database);
        await database.execute('COMMIT');
        return result;
    } catch (error) {
        await database.execute('ROLLBACK');
        throw error;
    }
}
