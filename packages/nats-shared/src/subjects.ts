/**
 * NATS subject names for the Hira chat application
 * 
 * Subject naming convention:
 * - user.{userId}.inbox - Personal inbox for direct messages
 * - group.{groupId}.inbox - Group chat inbox
 * - user.{userId}.ack - Delivery/read receipts
 * - user.{userId}.presence - Online/offline status
 * - user.{userId}.keys - Key exchange
 */
export const NATS_SUBJECTS = {
    // User inbox - for direct messages
    userInbox: (userId: string) => `user.${userId}.inbox`,

    // Group inbox - for group messages  
    groupInbox: (groupId: string) => `group.${groupId}.inbox`,

    // Acknowledgments - for delivery and read receipts
    messageAck: (userId: string) => `user.${userId}.ack`,

    // Presence - online/offline status
    presence: (userId: string) => `user.${userId}.presence`,

    // Key exchange - for E2E encryption key bundles
    keyExchange: (userId: string) => `user.${userId}.keys`,

    // Typing indicator
    typing: (conversationId: string) => `conversation.${conversationId}.typing`,
} as const;

/**
 * Stream names for JetStream
 */
export const NATS_STREAMS = {
    USER_INBOX: 'USER_INBOX',
    GROUP_INBOX: 'GROUP_INBOX',
    PRESENCE: 'PRESENCE',
} as const;

/**
 * Subject patterns for stream configuration
 */
export const NATS_SUBJECT_PATTERNS = {
    USER_INBOX: 'user.*.inbox',
    GROUP_INBOX: 'group.*.inbox',
    PRESENCE: 'user.*.presence',
} as const;
