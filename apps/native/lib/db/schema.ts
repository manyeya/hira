/**
 * SQLite schema constants and types for the Hira chat application
 * This file defines the structure of the local database on mobile devices
 */

/**
 * Message status enum
 */
export const MessageStatus = {
    SENDING: 'sending',
    SENT: 'sent',
    DELIVERED: 'delivered',
    READ: 'read',
    FAILED: 'failed',
} as const;

export type MessageStatusType = typeof MessageStatus[keyof typeof MessageStatus];

/**
 * Conversation type enum
 */
export const ConversationType = {
    DIRECT: 'direct',
    GROUP: 'group',
} as const;

export type ConversationTypeValue = typeof ConversationType[keyof typeof ConversationType];

/**
 * Media type enum
 */
export const MediaType = {
    IMAGE: 'image',
    VIDEO: 'video',
    AUDIO: 'audio',
    DOCUMENT: 'document',
} as const;

export type MediaTypeValue = typeof MediaType[keyof typeof MediaType];

/**
 * Download status for media
 */
export const DownloadStatus = {
    PENDING: 0,
    DOWNLOADING: 1,
    COMPLETED: 2,
    FAILED: 3,
} as const;

export type DownloadStatusType = typeof DownloadStatus[keyof typeof DownloadStatus];

/**
 * Key type for encryption keys
 */
export const KeyType = {
    IDENTITY: 'identity',
    SIGNED_PREKEY: 'signed_prekey',
    ONE_TIME_PREKEY: 'one_time_prekey',
    SESSION: 'session',
} as const;

export type KeyTypeValue = typeof KeyType[keyof typeof KeyType];

/**
 * SQLite table interfaces - these match the database schema
 */
export interface ConversationRow {
    id: string;
    type: ConversationTypeValue;
    name: string | null;
    last_message_id: string | null;
    last_message_at: number | null; // Unix timestamp
    unread_count: number;
    created_at: number; // Unix timestamp
    updated_at: number; // Unix timestamp
}

export interface MessageRow {
    id: string;
    conversation_id: string;
    sender_id: string;
    content_encrypted: string | null; // Base64 encoded
    media_url: string | null;
    media_type: MediaTypeValue | null;
    media_local_path: string | null;
    status: MessageStatusType;
    created_at: number; // Unix timestamp
    delivered_at: number | null; // Unix timestamp
    read_at: number | null; // Unix timestamp
}

export interface ConversationParticipantRow {
    conversation_id: string;
    user_id: string;
    user_name: string;
    user_phone: string;
    joined_at: number; // Unix timestamp
}

export interface KeyRow {
    id: string;
    user_id: string;
    key_type: KeyTypeValue;
    public_key: string; // Base64 encoded
    private_key_encrypted: string | null; // Base64 encoded, encrypted with device key
    created_at: number; // Unix timestamp
}

export interface OutboundQueueRow {
    id: string;
    recipient_id: string;
    conversation_id: string;
    data: string; // JSON encoded message envelope
    created_at: number; // Unix timestamp
    retry_count: number;
}

export interface MediaRow {
    id: string;
    message_id: string;
    local_path: string | null;
    remote_url: string | null;
    mime_type: string | null;
    size: number | null;
    download_status: DownloadStatusType;
}

export interface ContactRow {
    id: string;
    phone: string;
    name: string;
    image: string | null;
    public_key: string | null;
    last_synced: number | null; // Unix timestamp
}
