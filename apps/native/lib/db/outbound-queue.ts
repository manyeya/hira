import { v4 as uuidv4 } from 'uuid';
import { executeQuery, executeStatement } from './client';
import type { OutboundQueueRow } from './schema';

/**
 * Add a message to the outbound queue
 */
export async function addToOutboundQueue(
    recipientId: string,
    conversationId: string,
    data: string
): Promise<string> {
    const id = uuidv4();
    const createdAt = Date.now();

    await executeStatement(
        `INSERT INTO outbound_queue (id, recipient_id, conversation_id, data, created_at, retry_count)
     VALUES (?, ?, ?, ?, ?, 0)`,
        [id, recipientId, conversationId, data, createdAt]
    );

    return id;
}

/**
 * Get all pending messages from the outbound queue
 */
export async function getPendingOutbound(): Promise<OutboundQueueRow[]> {
    return executeQuery<OutboundQueueRow>(
        `SELECT * FROM outbound_queue 
     WHERE retry_count < 5 
     ORDER BY created_at ASC`
    );
}

/**
 * Remove a message from the outbound queue after successful delivery
 */
export async function removeFromOutboundQueue(id: string): Promise<void> {
    await executeStatement('DELETE FROM outbound_queue WHERE id = ?', [id]);
}

/**
 * Increment retry count for a message
 */
export async function incrementRetryCount(id: string): Promise<void> {
    await executeStatement(
        'UPDATE outbound_queue SET retry_count = retry_count + 1 WHERE id = ?',
        [id]
    );
}

/**
 * Get failed messages (exceeded retry limit)
 */
export async function getFailedOutbound(): Promise<OutboundQueueRow[]> {
    return executeQuery<OutboundQueueRow>(
        `SELECT * FROM outbound_queue 
     WHERE retry_count >= 5 
     ORDER BY created_at ASC`
    );
}

/**
 * Clear all messages from the outbound queue
 */
export async function clearOutboundQueue(): Promise<void> {
    await executeStatement('DELETE FROM outbound_queue');
}

/**
 * Get outbound queue count
 */
export async function getOutboundQueueCount(): Promise<number> {
    const results = await executeQuery<{ count: number }>(
        'SELECT COUNT(*) as count FROM outbound_queue'
    );
    return results[0]?.count || 0;
}
