import { z } from 'zod';

/**
 * Message status enum
 */
export const MessageStatusSchema = z.enum([
    'sending',   // Message is being sent
    'sent',      // Message sent to server
    'delivered', // Message delivered to recipient's device
    'read',      // Message read by recipient
    'failed',    // Failed to send
]);
export type MessageStatus = z.infer<typeof MessageStatusSchema>;

/**
 * Media type enum
 */
export const MediaTypeSchema = z.enum([
    'image',
    'video',
    'audio',
    'document',
]);
export type MediaType = z.infer<typeof MediaTypeSchema>;

/**
 * Conversation type enum
 */
export const ConversationTypeSchema = z.enum([
    'direct',
    'group',
]);
export type ConversationType = z.infer<typeof ConversationTypeSchema>;

/**
 * Base message envelope schema - all messages are wrapped in this
 */
export const MessageEnvelopeSchema = z.object({
    id: z.string().uuid(),           // Unique message ID
    conversationId: z.string(),       // Conversation/group ID
    senderId: z.string(),             // Sender's user ID
    timestamp: z.number(),            // Unix timestamp in milliseconds
    type: z.enum(['message', 'ack', 'key_exchange', 'presence']),
    payload: z.unknown(),             // Type-specific payload
});
export type MessageEnvelope = z.infer<typeof MessageEnvelopeSchema>;

/**
 * Chat message payload
 */
export const ChatMessagePayloadSchema = z.object({
    contentEncrypted: z.string(),     // Base64 encoded encrypted content
    mediaUrl: z.string().optional(),  // URL to encrypted media file
    mediaType: MediaTypeSchema.optional(),
    mediaSize: z.number().optional(),
    replyTo: z.string().optional(),   // Message ID being replied to
});
export type ChatMessagePayload = z.infer<typeof ChatMessagePayloadSchema>;

/**
 * Acknowledgment payload
 */
export const AckPayloadSchema = z.object({
    messageId: z.string(),
    status: MessageStatusSchema,
    timestamp: z.number(),
});
export type AckPayload = z.infer<typeof AckPayloadSchema>;

/**
 * Presence payload
 */
export const PresencePayloadSchema = z.object({
    userId: z.string(),
    status: z.enum(['online', 'offline', 'away']),
    lastSeen: z.number().optional(),
});
export type PresencePayload = z.infer<typeof PresencePayloadSchema>;

/**
 * Key exchange payload
 */
export const KeyExchangePayloadSchema = z.object({
    identityKey: z.string(),          // Base64 encoded
    signedPreKey: z.string(),         // Base64 encoded
    signedPreKeySignature: z.string(), // Base64 encoded
    oneTimePreKeyId: z.number().optional(),
    oneTimePreKey: z.string().optional(), // Base64 encoded
});
export type KeyExchangePayload = z.infer<typeof KeyExchangePayloadSchema>;

/**
 * Typing indicator payload
 */
export const TypingPayloadSchema = z.object({
    conversationId: z.string(),
    userId: z.string(),
    isTyping: z.boolean(),
});
export type TypingPayload = z.infer<typeof TypingPayloadSchema>;

/**
 * Full typing indicator message
 */
export const TypingMessageSchema = z.object({
    id: z.string().uuid(),
    conversationId: z.string(),
    senderId: z.string(),
    timestamp: z.number(),
    type: z.literal('typing'),
    payload: TypingPayloadSchema,
});
export type TypingMessage = z.infer<typeof TypingMessageSchema>;

/**
 * Full message types with payloads
 */
export const ChatMessageSchema = MessageEnvelopeSchema.extend({
    type: z.literal('message'),
    payload: ChatMessagePayloadSchema,
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const AckMessageSchema = MessageEnvelopeSchema.extend({
    type: z.literal('ack'),
    payload: AckPayloadSchema,
});
export type AckMessage = z.infer<typeof AckMessageSchema>;

export const PresenceMessageSchema = MessageEnvelopeSchema.extend({
    type: z.literal('presence'),
    payload: PresencePayloadSchema,
});
export type PresenceMessage = z.infer<typeof PresenceMessageSchema>;

export const KeyExchangeMessageSchema = MessageEnvelopeSchema.extend({
    type: z.literal('key_exchange'),
    payload: KeyExchangePayloadSchema,
});
export type KeyExchangeMessage = z.infer<typeof KeyExchangeMessageSchema>;

/**
 * Union type for all message types
 */
export const NatsMessageSchema = z.discriminatedUnion('type', [
    ChatMessageSchema,
    AckMessageSchema,
    PresenceMessageSchema,
    KeyExchangeMessageSchema,
    TypingMessageSchema,
]);
export type NatsMessage = z.infer<typeof NatsMessageSchema>;

/**
 * Helper to parse and validate a NATS message
 */
export function parseNatsMessage(data: Uint8Array | string): NatsMessage {
    const str = typeof data === 'string' ? data : new TextDecoder().decode(data);
    const json = JSON.parse(str);
    return NatsMessageSchema.parse(json);
}

/**
 * Helper to serialize a NATS message
 */
export function serializeNatsMessage(message: NatsMessage): Uint8Array {
    return new TextEncoder().encode(JSON.stringify(message));
}
