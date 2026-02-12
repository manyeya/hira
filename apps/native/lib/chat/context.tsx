import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { NatsClient } from '../nats/client';
import {
    getConversations,
    getOrCreateDirectConversation,
    getConversationParticipants,
    resetUnreadCount,
} from '../db/conversations';
import {
    getMessages,
    saveMessage,
    updateMessageStatus,
    markConversationAsRead,
} from '../db/messages';
import {
    getPendingOutbound,
    addToOutboundQueue,
    removeFromOutboundQueue,
    incrementRetryCount,
} from '../db/outbound-queue';
import { getDatabase } from '../db/client';
import type { ConversationRow, MessageRow, ConversationParticipantRow, MessageStatusType } from '../db/schema';
import type {
    ChatMessage,
    AckMessage,
    TypingMessage,
    MediaType,
    ChatMessagePayload,
    AckPayload,
    TypingPayload,
    NatsMessage,
} from '@ hira/nats-shared';

// Local message type for UI
export type LocalMessageStatus = MessageStatusType;

export interface Message {
    id: string;
    conversationId: string;
    senderId: string;
    content: string;
    type: 'text' | 'image' | 'video' | 'audio' | 'document';
    status: LocalMessageStatus;
    createdAt: number;
    mediaUrl?: string;
    mediaLocalPath?: string;
}

export interface Conversation {
    id: string;
    type: 'direct' | 'group';
    name?: string;
    lastMessageAt?: number;
    unreadCount: number;
    participants: ConversationParticipant[];
}

export interface ConversationParticipant {
    userId: string;
    userName: string;
    userPhone: string;
}

export interface TypingUser {
    userId: string;
    conversationId: string;
    isTyping: boolean;
}

interface ChatContextValue {
    // State
    conversations: Conversation[];
    activeConversation: Conversation | null;
    messages: Message[];
    isConnected: boolean;
    isInitialized: boolean;
    typingUsers: Map<string, TypingUser>;

    // Actions
    initialize: (userId: string, token: string) => Promise<void>;
    disconnect: () => Promise<void>;
    loadConversations: () => Promise<void>;
    loadMessages: (conversationId: string) => Promise<void>;
    setActiveConversation: (conversation: Conversation | null) => void;
    sendMessage: (recipientId: string, content: string, type?: Message['type']) => Promise<Message>;
    sendMediaMessage: (recipientId: string, mediaInfo: {
        localPath: string;
        type: 'image' | 'video' | 'audio' | 'document';
        fileName?: string;
        fileSize?: number;
        duration?: number;
    }) => Promise<Message>;
    markAsRead: (messageIds: string[]) => Promise<void>;
    startTyping: (conversationId: string) => void;
    stopTyping: (conversationId: string) => void;
    createNewConversation: (recipientId: string, recipientName: string, recipientPhone: string) => Promise<Conversation>;
    processOfflineQueue: () => Promise<void>;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: React.ReactNode }) {
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [isConnected, setIsConnected] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);
    const [typingUsers, setTypingUsers] = useState<Map<string, TypingUser>>(new Map());

    const natsClientRef = useRef<NatsClient | null>(null);
    const userIdRef = useRef<string | null>(null);
    const typingTimeoutsRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

    // Initialize NATS connection and load data
    const initialize = useCallback(async (userId: string, token: string) => {
        try {
            userIdRef.current = userId;

            // Initialize database
            const db = getDatabase();
            if (!db) {
                throw new Error('Database not initialized');
            }

            // Create NATS client
            natsClientRef.current = new NatsClient();

            // Connect to NATS
            await natsClientRef.current.connect(userId, {
                servers: [process.env.EXPO_PUBLIC_NATS_URL || 'wss://localhost:9222'],
                token,
            });

            // Set up connection handlers
            natsClientRef.current.onConnectionChange((connected) => {
                setIsConnected(connected);
                if (connected) {
                    processOfflineQueue();
                }
            });

            // Subscribe to inbox for incoming messages
            await natsClientRef.current.subscribeToInbox();

            // Set up message handler
            natsClientRef.current.onMessage(async (data: NatsMessage) => {
                await handleIncomingMessage(data);
            });

            setIsConnected(true);

            // Load conversations
            await loadConversations();

            // Process any pending offline messages
            await processOfflineQueue();

            setIsInitialized(true);
        } catch (error) {
            console.error('Failed to initialize chat:', error);
            throw error;
        }
    }, []);

    // Disconnect from NATS
    const disconnect = useCallback(async () => {
        if (natsClientRef.current) {
            await natsClientRef.current.disconnect();
            natsClientRef.current = null;
        }
        setIsConnected(false);
        setIsInitialized(false);
        userIdRef.current = null;
    }, []);

    // Load all conversations
    const loadConversations = useCallback(async () => {
        try {
            const rows = await getConversations();

            const convos: Conversation[] = await Promise.all(
                rows.map(async (row: ConversationRow) => {
                    const participants = await getConversationParticipants(row.id);
                    return {
                        id: row.id,
                        type: row.type,
                        name: row.name || undefined,
                        lastMessageAt: row.last_message_at || undefined,
                        unreadCount: row.unread_count,
                        participants: participants.map((p: ConversationParticipantRow) => ({
                            userId: p.user_id,
                            userName: p.user_name,
                            userPhone: p.user_phone,
                        })),
                    };
                })
            );

            setConversations(convos);
        } catch (error) {
            console.error('Failed to load conversations:', error);
        }
    }, []);

    // Load messages for a conversation
    const loadMessages = useCallback(async (conversationId: string) => {
        try {
            const rows = await getMessages(conversationId);
            const msgs: Message[] = rows.map((row: MessageRow) => ({
                id: row.id,
                conversationId: row.conversation_id,
                senderId: row.sender_id,
                content: row.content_encrypted || '',
                type: row.media_type || 'text',
                status: row.status,
                createdAt: row.created_at,
                mediaUrl: row.media_url || undefined,
                mediaLocalPath: row.media_local_path || undefined,
            }));
            setMessages(msgs);
        } catch (error) {
            console.error('Failed to load messages:', error);
        }
    }, []);

    // Send a text message
    const sendMessage = useCallback(async (
        recipientId: string,
        content: string,
        type: Message['type'] = 'text'
    ): Promise<Message> => {
        const userId = userIdRef.current;
        if (!userId) {
            throw new Error('User not initialized');
        }

        // Find or create conversation
        let conversation = conversations.find((c) =>
            c.type === 'direct' && c.participants.some((p) => p.userId === recipientId)
        );

        if (!conversation) {
            conversation = await createNewConversation(recipientId, recipientId, '');
        }

        const now = Date.now();

        // Create message object
        const message: Message = {
            id: crypto.randomUUID(),
            conversationId: conversation.id,
            senderId: userId,
            content,
            type,
            status: 'sending',
            createdAt: now,
        };

        // Save to local database
        await saveMessage({
            conversation_id: message.conversationId,
            sender_id: message.senderId,
            content_encrypted: content, // TODO: Encrypt in Phase 3
            media_url: null,
            media_type: type !== 'text' ? (type as MediaType) : null,
            media_local_path: null,
            status: 'sending',
            delivered_at: null,
            read_at: null,
        });

        // Update UI
        setMessages((prev) => [...prev, message]);

        // Try to send via NATS
        if (isConnected && natsClientRef.current) {
            try {
                // Create NATS message format
                const chatMessage: ChatMessage = {
                    id: message.id,
                    conversationId: conversation.id,
                    senderId: userId,
                    timestamp: now,
                    type: 'message',
                    payload: {
                        contentEncrypted: content, // TODO: Encrypt in Phase 3
                        mediaType: type !== 'text' ? (type as MediaType) : undefined,
                    },
                };

                await natsClientRef.current.sendMessage(recipientId, chatMessage);

                await updateMessageStatus(message.id, 'sent');
                setMessages((prev) =>
                    prev.map((m) => (m.id === message.id ? { ...m, status: 'sent' } : m))
                );
            } catch (error) {
                console.error('Failed to send message:', error);
                await updateMessageStatus(message.id, 'failed');
                setMessages((prev) =>
                    prev.map((m) => (m.id === message.id ? { ...m, status: 'failed' } : m))
                );

                // Add to offline queue
                const queueData = JSON.stringify({
                    recipientId,
                    content,
                    type,
                    conversationId: conversation.id,
                });
                await addToOutboundQueue(recipientId, conversation.id, queueData);
            }
        } else {
            // Add to offline queue
            const queueData = JSON.stringify({
                recipientId,
                content,
                type,
                conversationId: conversation.id,
            });
            await addToOutboundQueue(recipientId, conversation.id, queueData);
        }

        return message;
    }, [conversations, isConnected]);

    // Send a media message
    const sendMediaMessage = useCallback(async (
        recipientId: string,
        mediaInfo: {
            localPath: string;
            type: 'image' | 'video' | 'audio' | 'document';
            fileName?: string;
            fileSize?: number;
            duration?: number;
        }
    ): Promise<Message> => {
        const userId = userIdRef.current;
        if (!userId) {
            throw new Error('User not initialized');
        }

        // Find or create conversation
        let conversation = conversations.find((c) =>
            c.type === 'direct' && c.participants.some((p) => p.userId === recipientId)
        );

        if (!conversation) {
            conversation = await createNewConversation(recipientId, recipientId, '');
        }

        const now = Date.now();

        // Create message object
        const message: Message = {
            id: crypto.randomUUID(),
            conversationId: conversation.id,
            senderId: userId,
            content: mediaInfo.fileName || 'Media',
            type: mediaInfo.type,
            status: 'sending',
            createdAt: now,
            mediaLocalPath: mediaInfo.localPath,
        };

        // Save to local database
        await saveMessage({
            conversation_id: message.conversationId,
            sender_id: message.senderId,
            content_encrypted: message.content,
            media_url: null,
            media_type: mediaInfo.type,
            media_local_path: mediaInfo.localPath,
            status: 'sending',
            delivered_at: null,
            read_at: null,
        });

        // Update UI
        setMessages((prev) => [...prev, message]);

        // TODO: Upload media to storage and get URL
        // For now, just queue it
        const queueData = JSON.stringify({
            recipientId,
            content: message.content,
            type: message.type,
            conversationId: conversation.id,
            localPath: mediaInfo.localPath,
        });
        await addToOutboundQueue(recipientId, conversation.id, queueData);

        return message;
    }, [conversations]);

    // Handle incoming message
    const handleIncomingMessage = useCallback(async (msg: NatsMessage) => {
        try {
            // Check if it's an ack message
            if (msg.type === 'ack') {
                await handleAckMessage(msg);
                return;
            }

            // Check if it's a typing indicator
            if (msg.type === 'typing') {
                handleTypingIndicator(msg);
                return;
            }

            const chatMsg = msg as ChatMessage;
            const payload = chatMsg.payload as ChatMessagePayload;

            // Find conversation
            const conversation = conversations.find((c) => c.id === chatMsg.conversationId);

            // Save message to local DB
            const messageRow = await saveMessage({
                conversation_id: chatMsg.conversationId,
                sender_id: chatMsg.senderId,
                content_encrypted: payload.contentEncrypted, // TODO: Decrypt in Phase 3
                media_url: payload.mediaUrl || null,
                media_type: payload.mediaType || null,
                media_local_path: null,
                status: 'delivered',
                delivered_at: Date.now(),
                read_at: null,
            });

            // Update UI if this is the active conversation
            if (activeConversation?.id === chatMsg.conversationId) {
                const newMessage: Message = {
                    id: messageRow,
                    conversationId: chatMsg.conversationId,
                    senderId: chatMsg.senderId,
                    content: payload.contentEncrypted,
                    type: payload.mediaType || 'text',
                    status: 'delivered',
                    createdAt: chatMsg.timestamp,
                };
                setMessages((prev) => [...prev, newMessage]);

                // Mark as read immediately if conversation is active
                if (userIdRef.current) {
                    await markConversationAsRead(chatMsg.conversationId, userIdRef.current);
                }

                // Send read receipt
                if (natsClientRef.current && isConnected && userIdRef.current) {
                    const ackMsg: AckMessage = {
                        id: crypto.randomUUID(),
                        conversationId: chatMsg.conversationId,
                        senderId: userIdRef.current,
                        timestamp: Date.now(),
                        type: 'ack',
                        payload: {
                            messageId: chatMsg.id,
                            status: 'read',
                            timestamp: Date.now(),
                        },
                    };
                    await natsClientRef.current.sendAck(chatMsg.senderId, ackMsg);
                }
            }

            // Reload conversations to update last message
            await loadConversations();
        } catch (error) {
            console.error('Failed to handle incoming message:', error);
        }
    }, [conversations, activeConversation, isConnected, loadConversations]);

    // Handle ack message
    const handleAckMessage = useCallback(async (ack: AckMessage) => {
        try {
            const payload = ack.payload as AckPayload;
            await updateMessageStatus(payload.messageId, payload.status, payload.timestamp);
            setMessages((prev) =>
                prev.map((m) => (m.id === payload.messageId ? { ...m, status: payload.status } : m))
            );
        } catch (error) {
            console.error('Failed to handle ack:', error);
        }
    }, []);

    // Handle typing indicator
    const handleTypingIndicator = useCallback((msg: NatsMessage) => {
        const typing = msg as TypingMessage;
        const payload = typing.payload as TypingPayload;
        const key = `${payload.userId}-${payload.conversationId}`;

        setTypingUsers((prev) => {
            const next = new Map(prev);
            next.set(key, {
                userId: payload.userId,
                conversationId: payload.conversationId,
                isTyping: payload.isTyping,
            });
            return next;
        });

        // Clear typing after 3 seconds
        const existingTimeout = typingTimeoutsRef.current.get(key);
        if (existingTimeout) {
            clearTimeout(existingTimeout);
        }

        const timeout = setTimeout(() => {
            setTypingUsers((prev) => {
                const next = new Map(prev);
                next.delete(key);
                return next;
            });
            typingTimeoutsRef.current.delete(key);
        }, 3000);

        typingTimeoutsRef.current.set(key, timeout);
    }, []);

    // Mark messages as read
    const markAsRead = useCallback(async (messageIds: string[]) => {
        try {
            // Send read receipts
            if (natsClientRef.current && isConnected && activeConversation && userIdRef.current) {
                const ackMsg: AckMessage = {
                    id: crypto.randomUUID(),
                    conversationId: activeConversation.id,
                    senderId: userIdRef.current,
                    timestamp: Date.now(),
                    type: 'ack',
                    payload: {
                        messageId: messageIds[messageIds.length - 1], // Send ack for last message
                        status: 'read',
                        timestamp: Date.now(),
                    },
                };

                // Find recipient
                const recipient = activeConversation.participants.find((p) => p.userId !== userIdRef.current);
                if (recipient) {
                    await natsClientRef.current.sendAck(recipient.userId, ackMsg);
                }
            }
        } catch (error) {
            console.error('Failed to mark as read:', error);
        }
    }, [isConnected, activeConversation]);

    // Start typing indicator
    const startTyping = useCallback((conversationId: string) => {
        if (natsClientRef.current && isConnected && activeConversation && userIdRef.current) {
            const recipient = activeConversation.participants.find((p) => p.userId !== userIdRef.current);
            if (recipient) {
                const typingMsg: TypingMessage = {
                    id: crypto.randomUUID(),
                    conversationId,
                    senderId: userIdRef.current,
                    timestamp: Date.now(),
                    type: 'typing',
                    payload: {
                        conversationId,
                        userId: userIdRef.current,
                        isTyping: true,
                    },
                };
                natsClientRef.current.sendTyping(recipient.userId, typingMsg).catch(console.error);
            }
        }
    }, [isConnected, activeConversation]);

    // Stop typing indicator
    const stopTyping = useCallback((conversationId: string) => {
        if (natsClientRef.current && isConnected && activeConversation && userIdRef.current) {
            const recipient = activeConversation.participants.find((p) => p.userId !== userIdRef.current);
            if (recipient) {
                const typingMsg: TypingMessage = {
                    id: crypto.randomUUID(),
                    conversationId,
                    senderId: userIdRef.current,
                    timestamp: Date.now(),
                    type: 'typing',
                    payload: {
                        conversationId,
                        userId: userIdRef.current,
                        isTyping: false,
                    },
                };
                natsClientRef.current.sendTyping(recipient.userId, typingMsg).catch(console.error);
            }
        }
    }, [isConnected, activeConversation]);

    // Create new conversation
    const createNewConversation = useCallback(async (
        recipientId: string,
        recipientName: string,
        recipientPhone: string
    ): Promise<Conversation> => {
        const userId = userIdRef.current;
        if (!userId) {
            throw new Error('User not initialized');
        }

        const conversationId = await getOrCreateDirectConversation(
            userId,
            recipientId,
            recipientName,
            recipientPhone
        );

        const participants = await getConversationParticipants(conversationId);

        const conversation: Conversation = {
            id: conversationId,
            type: 'direct',
            unreadCount: 0,
            participants: participants.map((p: ConversationParticipantRow) => ({
                userId: p.user_id,
                userName: p.user_name,
                userPhone: p.user_phone,
            })),
        };

        setConversations((prev) => {
            if (prev.some((c) => c.id === conversationId)) {
                return prev;
            }
            return [...prev, conversation];
        });

        return conversation;
    }, []);

    // Process offline queue
    const processOfflineQueue = useCallback(async () => {
        if (!natsClientRef.current || !isConnected || !userIdRef.current) {
            return;
        }

        try {
            const pending = await getPendingOutbound();

            for (const item of pending) {
                try {
                    await incrementRetryCount(item.id);

                    const data = JSON.parse(item.data);

                    const chatMessage: ChatMessage = {
                        id: crypto.randomUUID(),
                        conversationId: item.conversation_id,
                        senderId: userIdRef.current,
                        timestamp: Date.now(),
                        type: 'message',
                        payload: {
                            contentEncrypted: data.content,
                            mediaType: data.type !== 'text' ? data.type : undefined,
                        },
                    };

                    await natsClientRef.current.sendMessage(item.recipient_id, chatMessage);
                    await removeFromOutboundQueue(item.id);
                } catch (error) {
                    console.error('Failed to send queued message:', error);
                    if (item.retry_count >= 4) { // Already incremented to 5
                        await removeFromOutboundQueue(item.id);
                    }
                }
            }
        } catch (error) {
            console.error('Failed to process offline queue:', error);
        }
    }, [isConnected]);

    // Load messages when active conversation changes
    useEffect(() => {
        if (activeConversation && userIdRef.current) {
            loadMessages(activeConversation.id);
            markConversationAsRead(activeConversation.id, userIdRef.current);
            resetUnreadCount(activeConversation.id);
        } else {
            setMessages([]);
        }
    }, [activeConversation, loadMessages]);

    const value: ChatContextValue = {
        conversations,
        activeConversation,
        messages,
        isConnected,
        isInitialized,
        typingUsers,
        initialize,
        disconnect,
        loadConversations,
        loadMessages,
        setActiveConversation,
        sendMessage,
        sendMediaMessage,
        markAsRead,
        startTyping,
        stopTyping,
        createNewConversation,
        processOfflineQueue,
    };

    return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
    const context = useContext(ChatContext);
    if (!context) {
        throw new Error('useChat must be used within a ChatProvider');
    }
    return context;
}
