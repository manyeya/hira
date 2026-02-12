import { v4 as uuidv4 } from 'uuid';
import type { Scalar } from '@op-engineering/op-sqlite';
import { executeQuery, executeStatement, transaction } from './client';
import type { MessageRow, MessageStatusType } from './schema';

/**
 * Save a new message to the database
 */
export async function saveMessage(message: Omit<MessageRow, 'id' | 'created_at'>): Promise<string> {
    const id = uuidv4();
    const createdAt = Date.now();

    await executeStatement(
        `INSERT INTO messages 
     (id, conversation_id, sender_id, content_encrypted, media_url, media_type, media_local_path, status, created_at, delivered_at, read_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            message.conversation_id,
            message.sender_id,
            message.content_encrypted,
            message.media_url,
            message.media_type,
            message.media_local_path,
            message.status,
            createdAt,
            message.delivered_at,
            message.read_at,
        ] as Scalar[]
    );

    // Update conversation's last message
    await updateConversationLastMessage(message.conversation_id, id, createdAt);

    return id;
}

/**
 * Get messages for a conversation with pagination
 */
export async function getMessages(
    conversationId: string,
    limit = 50,
    beforeTimestamp?: number
): Promise<MessageRow[]> {
    let sql = `SELECT * FROM messages WHERE conversation_id = ?`;
    const params: Scalar[] = [conversationId];

    if (beforeTimestamp) {
        sql += ` AND created_at < ?`;
        params.push(beforeTimestamp);
    }

    sql += ` ORDER BY created_at DESC LIMIT ?`;
    params.push(limit);

    return executeQuery<MessageRow>(sql, params);
}

/**
 * Get a single message by ID
 */
export async function getMessage(id: string): Promise<MessageRow | null> {
    const results = await executeQuery<MessageRow>(
        'SELECT * FROM messages WHERE id = ?',
        [id]
    );
    return results[0] || null;
}

/**
 * Update message status
 */
export async function updateMessageStatus(
    id: string,
    status: MessageStatusType,
    timestamp?: number
): Promise<void> {
    const updates: string[] = ['status = ?'];
    const params: Scalar[] = [status];

    if (status === 'delivered' && timestamp) {
        updates.push('delivered_at = ?');
        params.push(timestamp);
    }

    if (status === 'read' && timestamp) {
        updates.push('read_at = ?');
        params.push(timestamp);
    }

    params.push(id);

    await executeStatement(
        `UPDATE messages SET ${updates.join(', ')} WHERE id = ?`,
        params
    );
}

/**
 * Delete a message
 */
export async function deleteMessage(id: string): Promise<void> {
    await executeStatement('DELETE FROM messages WHERE id = ?', [id]);
}

/**
 * Get pending messages (for sync)
 */
export async function getPendingMessages(): Promise<MessageRow[]> {
    return executeQuery<MessageRow>(
        "SELECT * FROM messages WHERE status = 'sending' ORDER BY created_at ASC"
    );
}

/**
 * Get failed messages
 */
export async function getFailedMessages(): Promise<MessageRow[]> {
    return executeQuery<MessageRow>(
        "SELECT * FROM messages WHERE status = 'failed' ORDER BY created_at ASC"
    );
}

/**
 * Update conversation's last message info
 */
async function updateConversationLastMessage(
    conversationId: string,
    messageId: string,
    timestamp: number
): Promise<void> {
    await executeStatement(
        `UPDATE conversations 
     SET last_message_id = ?, last_message_at = ?, updated_at = ?
     WHERE id = ?`,
        [messageId, timestamp, timestamp, conversationId]
    );
}

/**
 * Get messages count for a conversation
 */
export async function getMessageCount(conversationId: string): Promise<number> {
    const results = await executeQuery<{ count: number }>(
        'SELECT COUNT(*) as count FROM messages WHERE conversation_id = ?',
        [conversationId]
    );
    return results[0]?.count || 0;
}

/**
 * Search messages by content (decrypted search would need different approach)
 */
export async function searchMessages(
    conversationId: string,
    _query: string,
    limit = 20
): Promise<MessageRow[]> {
    // Note: For encrypted content, you'd need to decrypt and search in memory
    // or use a separate search index with encrypted search tokens
    return executeQuery<MessageRow>(
        `SELECT * FROM messages 
     WHERE conversation_id = ?
     ORDER BY created_at DESC 
     LIMIT ?`,
        [conversationId, limit]
    );
}

/**
 * Mark all messages in a conversation as read
 */
export async function markConversationAsRead(
    conversationId: string,
    userId: string
): Promise<void> {
    await transaction(async (db) => {
        // Mark messages as read
        await db.execute(
            `UPDATE messages 
       SET status = 'read', read_at = ?
       WHERE conversation_id = ? AND sender_id != ? AND status != 'read'`,
            [Date.now(), conversationId, userId]
        );

        // Reset unread count
        await db.execute(
            'UPDATE conversations SET unread_count = 0 WHERE id = ?',
            [conversationId]
        );
    });
}
