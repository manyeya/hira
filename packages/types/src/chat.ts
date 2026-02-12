import { z } from 'zod';

/**
 * User types - shared between server and client
 */
export const UserSchema = z.object({
    id: z.string(),
    phone: z.string(),
    name: z.string(),
    image: z.string().nullable(),
    publicKey: z.string().nullable(), // For E2E encryption
    createdAt: z.coerce.date(),
    lastSeen: z.coerce.date().nullable(),
});
export type User = z.infer<typeof UserSchema>;

/**
 * Device types for push notifications
 */
export const DeviceSchema = z.object({
    id: z.string(),
    userId: z.string(),
    pushToken: z.string(),
    platform: z.enum(['ios', 'android', 'web']),
    active: z.boolean(),
    createdAt: z.coerce.date(),
    lastActiveAt: z.coerce.date().nullable(),
});
export type Device = z.infer<typeof DeviceSchema>;

/**
 * Conversation types
 */
export const ConversationSchema = z.object({
    id: z.string(),
    type: z.enum(['direct', 'group']),
    name: z.string().nullable(), // null for direct, name for group
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
});
export type Conversation = z.infer<typeof ConversationSchema>;

/**
 * Conversation participant
 */
export const ConversationParticipantSchema = z.object({
    conversationId: z.string(),
    userId: z.string(),
    userName: z.string(),
    userPhone: z.string(),
    joinedAt: z.coerce.date(),
});
export type ConversationParticipant = z.infer<typeof ConversationParticipantSchema>;

/**
 * Message types for local storage
 */
export const MessageSchema = z.object({
    id: z.string(),
    conversationId: z.string(),
    senderId: z.string(),
    contentEncrypted: z.string().nullable(), // Base64 encoded
    mediaUrl: z.string().nullable(),
    mediaType: z.enum(['image', 'video', 'audio', 'document']).nullable(),
    mediaLocalPath: z.string().nullable(),
    status: z.enum(['sending', 'sent', 'delivered', 'read', 'failed']),
    createdAt: z.coerce.date(),
    deliveredAt: z.coerce.date().nullable(),
    readAt: z.coerce.date().nullable(),
});
export type Message = z.infer<typeof MessageSchema>;

/**
 * Pre-key bundle for E2E encryption
 */
export const PreKeyBundleSchema = z.object({
    userId: z.string(),
    identityKey: z.string(), // Base64 encoded
    signedPreKey: z.string(), // Base64 encoded
    signedPreKeySignature: z.string(), // Base64 encoded
    oneTimePreKeys: z.array(z.object({
        id: z.number(),
        key: z.string(), // Base64 encoded
    })),
});
export type PreKeyBundle = z.infer<typeof PreKeyBundleSchema>;
