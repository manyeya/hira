import { v4 as uuidv4 } from 'uuid';
import { executeQuery, executeStatement, transaction } from './client';
import type { ConversationRow, ConversationParticipantRow, ConversationTypeValue } from './schema';

/**
 * Create a new conversation
 */
export async function createConversation(
    type: ConversationTypeValue,
    name?: string,
    participants?: Array<{ userId: string; userName: string; userPhone: string }>
): Promise<string> {
    const id = uuidv4();
    const now = Date.now();

    await transaction(async (db) => {
        // Create conversation
        await db.execute(
            `INSERT INTO conversations (id, type, name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
            [id, type, name || null, now, now]
        );

        // Add participants if provided
        if (participants) {
            for (const participant of participants) {
                await db.execute(
                    `INSERT INTO conversation_participants 
           (conversation_id, user_id, user_name, user_phone, joined_at)
           VALUES (?, ?, ?, ?, ?)`,
                    [id, participant.userId, participant.userName, participant.userPhone, now]
                );
            }
        }
    });

    return id;
}

/**
 * Get a conversation by ID
 */
export async function getConversation(id: string): Promise<ConversationRow | null> {
    const results = await executeQuery<ConversationRow>(
        'SELECT * FROM conversations WHERE id = ?',
        [id]
    );
    return results[0] || null;
}

/**
 * Get all conversations ordered by last message
 */
export async function getConversations(limit = 50): Promise<ConversationRow[]> {
    return executeQuery<ConversationRow>(
        `SELECT * FROM conversations 
     ORDER BY last_message_at DESC NULLS LAST, created_at DESC 
     LIMIT ?`,
        [limit]
    );
}

/**
 * Get or create a direct conversation between two users
 */
export async function getOrCreateDirectConversation(
    currentUserId: string,
    otherUserId: string,
    otherUserName: string,
    otherUserPhone: string
): Promise<string> {
    // Try to find existing conversation
    const existing = await executeQuery<ConversationRow>(
        `SELECT c.* FROM conversations c
     JOIN conversation_participants cp1 ON c.id = cp1.conversation_id
     JOIN conversation_participants cp2 ON c.id = cp2.conversation_id
     WHERE c.type = 'direct'
     AND cp1.user_id = ?
     AND cp2.user_id = ?`,
        [currentUserId, otherUserId]
    );

    if (existing.length > 0) {
        return existing[0].id;
    }

    // Create new conversation
    return createConversation('direct', undefined, [
        { userId: currentUserId, userName: 'You', userPhone: '' },
        { userId: otherUserId, userName: otherUserName, userPhone: otherUserPhone },
    ]);
}

/**
 * Get participants for a conversation
 */
export async function getConversationParticipants(
    conversationId: string
): Promise<ConversationParticipantRow[]> {
    return executeQuery<ConversationParticipantRow>(
        'SELECT * FROM conversation_participants WHERE conversation_id = ?',
        [conversationId]
    );
}

/**
 * Add participant to a group conversation
 */
export async function addParticipant(
    conversationId: string,
    userId: string,
    userName: string,
    userPhone: string
): Promise<void> {
    await executeStatement(
        `INSERT OR IGNORE INTO conversation_participants 
     (conversation_id, user_id, user_name, user_phone, joined_at)
     VALUES (?, ?, ?, ?, ?)`,
        [conversationId, userId, userName, userPhone, Date.now()]
    );
}

/**
 * Remove participant from a group conversation
 */
export async function removeParticipant(
    conversationId: string,
    userId: string
): Promise<void> {
    await executeStatement(
        'DELETE FROM conversation_participants WHERE conversation_id = ? AND user_id = ?',
        [conversationId, userId]
    );
}

/**
 * Update conversation name (for groups)
 */
export async function updateConversationName(
    conversationId: string,
    name: string
): Promise<void> {
    await executeStatement(
        'UPDATE conversations SET name = ?, updated_at = ? WHERE id = ?',
        [name, Date.now(), conversationId]
    );
}

/**
 * Delete a conversation and all its messages
 */
export async function deleteConversation(conversationId: string): Promise<void> {
    await executeStatement('DELETE FROM conversations WHERE id = ?', [conversationId]);
}

/**
 * Increment unread count
 */
export async function incrementUnreadCount(conversationId: string): Promise<void> {
    await executeStatement(
        'UPDATE conversations SET unread_count = unread_count + 1 WHERE id = ?',
        [conversationId]
    );
}

/**
 * Reset unread count
 */
export async function resetUnreadCount(conversationId: string): Promise<void> {
    await executeStatement(
        'UPDATE conversations SET unread_count = 0 WHERE id = ?',
        [conversationId]
    );
}

/**
 * Get total unread count across all conversations
 */
export async function getTotalUnreadCount(): Promise<number> {
    const results = await executeQuery<{ total: number }>(
        'SELECT SUM(unread_count) as total FROM conversations'
    );
    return results[0]?.total || 0;
}
