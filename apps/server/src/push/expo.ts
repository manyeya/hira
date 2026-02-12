import { Expo, type ExpoPushMessage, type ExpoPushTicket } from 'expo-server-sdk';

const expo = new Expo();

/**
 * Send a push notification to a single device
 */
export async function sendPushNotification(
    pushToken: string,
    message: {
        title: string;
        body: string;
        data?: Record<string, unknown>;
    }
): Promise<ExpoPushTicket[]> {
    if (!Expo.isExpoPushToken(pushToken)) {
        console.error(`Invalid Expo push token: ${pushToken}`);
        throw new Error('Invalid Expo push token');
    }

    const pushMessage: ExpoPushMessage = {
        to: pushToken,
        sound: 'default',
        title: message.title,
        body: message.body,
        data: message.data,
        priority: 'high',
    };

    try {
        const tickets = await expo.sendPushNotificationsAsync([pushMessage]);
        return tickets;
    } catch (error) {
        console.error('Failed to send push notification:', error);
        throw error;
    }
}

/**
 * Send push notifications to multiple devices
 */
export async function sendBatchNotifications(
    messages: Array<{
        token: string;
        title: string;
        body: string;
        data?: Record<string, unknown>;
    }>
): Promise<ExpoPushTicket[]> {
    // Filter out invalid tokens
    const validMessages = messages.filter((m) => Expo.isExpoPushToken(m.token));

    if (validMessages.length === 0) {
        console.warn('No valid push tokens provided');
        return [];
    }

    // Chunk messages (Expo has a limit of 100 per request)
    const chunks = expo.chunkPushNotifications(
        validMessages.map((m) => ({
            to: m.token,
            sound: 'default',
            title: m.title,
            body: m.body,
            data: m.data,
            priority: 'high',
        }))
    );

    const tickets: ExpoPushTicket[] = [];

    for (const chunk of chunks) {
        try {
            const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
            tickets.push(...ticketChunk);
        } catch (error) {
            console.error('Failed to send notification chunk:', error);
        }
    }

    return tickets;
}

/**
 * Check receipt for push notification delivery
 */
export async function checkPushReceipts(
    ticketIds: string[]
): Promise<Map<string, { status: 'ok' | 'error'; message?: string }>> {
    const receiptIdChunks = expo.chunkPushNotificationReceiptIds(ticketIds);
    const results = new Map<string, { status: 'ok' | 'error'; message?: string }>();

    for (const chunk of receiptIdChunks) {
        try {
            const receipts = await expo.getPushNotificationReceiptsAsync(chunk);

            for (const receiptId in receipts) {
                const receipt = receipts[receiptId];
                if (!receipt) continue;

                if (receipt.status === 'ok') {
                    results.set(receiptId, { status: 'ok' });
                } else {
                    results.set(receiptId, {
                        status: 'error',
                        message: 'message' in receipt ? receipt.message : 'Unknown error',
                    });
                }
            }
        } catch (error) {
            console.error('Error checking receipts:', error);
        }
    }

    return results;
}

/**
 * Notification types for the chat app
 */
export const NotificationTypes = {
    NEW_MESSAGE: 'new_message',
    GROUP_MESSAGE: 'group_message',
    MISSED_CALL: 'missed_call',
    MESSAGE_DELIVERED: 'message_delivered',
} as const;

/**
 * Create a new message notification payload
 */
export function createMessageNotification(
    senderName: string,
    messagePreview: string,
    conversationId: string,
    senderId: string
): {
    title: string;
    body: string;
    data: Record<string, unknown>;
} {
    return {
        title: senderName,
        body: messagePreview,
        data: {
            type: NotificationTypes.NEW_MESSAGE,
            conversationId,
            senderId,
        },
    };
}

/**
 * Create a group message notification payload
 */
export function createGroupMessageNotification(
    groupName: string,
    senderName: string,
    messagePreview: string,
    conversationId: string,
    senderId: string
): {
    title: string;
    body: string;
    data: Record<string, unknown>;
} {
    return {
        title: `${groupName}`,
        body: `${senderName}: ${messagePreview}`,
        data: {
            type: NotificationTypes.GROUP_MESSAGE,
            conversationId,
            senderId,
        },
    };
}
