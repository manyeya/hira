import { wsconnect, type NatsConnection, type Msg, type Subscription } from '@nats-io/nats-core';
import { jetstream, type JetStreamClient } from '@nats-io/jetstream';
import { NATS_SUBJECTS, type ChatMessage, type NatsMessage, serializeNatsMessage, parseNatsMessage } from '@ hira/nats-shared';

export interface NatsClientOptions {
    servers: string[];
    token?: string;
    reconnect?: boolean;
    maxReconnectAttempts?: number;
    reconnectTimeWait?: number;
}

export type MessageHandler = (message: NatsMessage) => void;
export type ConnectionHandler = (connected: boolean) => void;

/**
 * NATS client for React Native using WebSocket
 */
export class NatsClient {
    private nc: NatsConnection | null = null;
    private js: JetStreamClient | null = null;
    private userId: string | null = null;
    private subscriptions: Map<string, Subscription> = new Map();
    private messageHandlers: Set<MessageHandler> = new Set();
    private connectionHandlers: Set<ConnectionHandler> = new Set();
    private isConnecting = false;

    /**
     * Connect to NATS server
     */
    async connect(userId: string, options: NatsClientOptions): Promise<NatsConnection> {
        if (this.nc) {
            console.log('NATS already connected');
            return this.nc;
        }

        if (this.isConnecting) {
            throw new Error('Connection already in progress');
        }

        this.isConnecting = true;
        this.userId = userId;

        try {
            // Use wsconnect for WebSocket connection (works in React Native)
            this.nc = await wsconnect({
                servers: options.servers,
                token: options.token,
                reconnect: options.reconnect ?? true,
                maxReconnectAttempts: options.maxReconnectAttempts ?? -1, // -1 for unlimited
                reconnectTimeWait: options.reconnectTimeWait ?? 2000,
            });

            // Initialize JetStream client
            this.js = jetstream(this.nc);

            console.log('NATS connected successfully');
            this.notifyConnectionHandlers(true);

            return this.nc;
        } finally {
            this.isConnecting = false;
        }
    }

    /**
     * Subscribe to user's inbox for incoming messages
     */
    async subscribeToInbox(): Promise<Subscription> {
        if (!this.nc || !this.userId) {
            throw new Error('Not connected to NATS');
        }

        const subject = NATS_SUBJECTS.userInbox(this.userId);

        // Check if already subscribed
        if (this.subscriptions.has(subject)) {
            return this.subscriptions.get(subject)!;
        }

        const sub = this.nc.subscribe(subject);
        this.subscriptions.set(subject, sub);

        // Process incoming messages
        (async () => {
            try {
                for await (const msg of sub) {
                    await this.handleIncomingMessage(msg);
                }
            } catch (error) {
                console.error('Error in message subscription:', error);
            }
        })();

        console.log(`Subscribed to inbox: ${subject}`);
        return sub;
    }

    /**
     * Send a message to another user
     */
    async sendMessage(recipientId: string, message: ChatMessage): Promise<void> {
        if (!this.nc) {
            throw new Error('Not connected to NATS');
        }

        const subject = NATS_SUBJECTS.userInbox(recipientId);
        const data = serializeNatsMessage(message);

        this.nc.publish(subject, data);
        console.log(`Message sent to ${recipientId}`);
    }

    /**
     * Send a message with acknowledgment (request-reply pattern)
     */
    async sendMessageWithAck(
        recipientId: string,
        message: ChatMessage,
        timeout = 5000
    ): Promise<void> {
        if (!this.nc) {
            throw new Error('Not connected to NATS');
        }

        const subject = NATS_SUBJECTS.userInbox(recipientId);
        const data = serializeNatsMessage(message);

        try {
            const response = await this.nc.request(subject, data, { timeout });
            console.log(`Message acknowledged by ${recipientId}:`, response.string());
        } catch (error) {
            console.error('Message acknowledgment failed:', error);
            throw error;
        }
    }

    /**
     * Send presence status
     */
    async sendPresence(status: 'online' | 'offline' | 'away'): Promise<void> {
        if (!this.nc || !this.userId) {
            throw new Error('Not connected to NATS');
        }

        const subject = NATS_SUBJECTS.presence(this.userId);
        const message: NatsMessage = {
            id: crypto.randomUUID(),
            conversationId: '',
            senderId: this.userId,
            timestamp: Date.now(),
            type: 'presence',
            payload: {
                userId: this.userId,
                status,
                lastSeen: Date.now(),
            },
        };

        this.nc.publish(subject, serializeNatsMessage(message));
    }

    /**
     * Send an acknowledgment message
     */
    async sendAck(recipientId: string, ackMessage: NatsMessage): Promise<void> {
        if (!this.nc) {
            throw new Error('Not connected to NATS');
        }

        const subject = NATS_SUBJECTS.userInbox(recipientId);
        this.nc.publish(subject, serializeNatsMessage(ackMessage));
        console.log(`Ack sent to ${recipientId}`);
    }

    /**
     * Send a typing indicator
     */
    async sendTyping(recipientId: string, typingMessage: NatsMessage): Promise<void> {
        if (!this.nc) {
            throw new Error('Not connected to NATS');
        }

        const subject = NATS_SUBJECTS.userInbox(recipientId);
        this.nc.publish(subject, serializeNatsMessage(typingMessage));
    }

    /**
     * Subscribe to typing indicators from a specific user
     */
    async subscribeToTyping(): Promise<Subscription> {
        if (!this.nc || !this.userId) {
            throw new Error('Not connected to NATS');
        }

        const subject = `user.${this.userId}.typing`;

        if (this.subscriptions.has(subject)) {
            return this.subscriptions.get(subject)!;
        }

        const sub = this.nc.subscribe(subject);
        this.subscriptions.set(subject, sub);

        (async () => {
            try {
                for await (const msg of sub) {
                    await this.handleIncomingMessage(msg);
                }
            } catch (error) {
                console.error('Error in typing subscription:', error);
            }
        })();

        console.log(`Subscribed to typing indicators`);
        return sub;
    }

    /**
     * Subscribe to a group chat
     */
    async subscribeToGroup(groupId: string): Promise<Subscription> {
        if (!this.nc) {
            throw new Error('Not connected to NATS');
        }

        const subject = NATS_SUBJECTS.groupInbox(groupId);

        if (this.subscriptions.has(subject)) {
            return this.subscriptions.get(subject)!;
        }

        const sub = this.nc.subscribe(subject);
        this.subscriptions.set(subject, sub);

        (async () => {
            try {
                for await (const msg of sub) {
                    await this.handleIncomingMessage(msg);
                }
            } catch (error) {
                console.error('Error in group subscription:', error);
            }
        })();

        console.log(`Subscribed to group: ${groupId}`);
        return sub;
    }

    /**
     * Unsubscribe from a subject
     */
    async unsubscribe(subject: string): Promise<void> {
        const sub = this.subscriptions.get(subject);
        if (sub) {
            await sub.drain();
            this.subscriptions.delete(subject);
            console.log(`Unsubscribed from: ${subject}`);
        }
    }

    /**
     * Add a message handler
     */
    onMessage(handler: MessageHandler): () => void {
        this.messageHandlers.add(handler);
        return () => this.messageHandlers.delete(handler);
    }

    /**
     * Add a connection status handler
     */
    onConnectionChange(handler: ConnectionHandler): () => void {
        this.connectionHandlers.add(handler);
        return () => this.connectionHandlers.delete(handler);
    }

    /**
     * Check if connected
     */
    isConnected(): boolean {
        return this.nc !== null;
    }

    /**
     * Get the underlying NATS connection
     */
    getConnection(): NatsConnection | null {
        return this.nc;
    }

    /**
     * Get the JetStream client
     */
    getJetStream(): JetStreamClient | null {
        return this.js;
    }

    /**
     * Disconnect from NATS
     */
    async disconnect(): Promise<void> {
        // Unsubscribe from all subjects
        for (const [subject, sub] of this.subscriptions) {
            try {
                await sub.drain();
            } catch (error) {
                console.error(`Error draining subscription ${subject}:`, error);
            }
        }
        this.subscriptions.clear();

        // Close connection
        if (this.nc) {
            await this.nc.close();
            this.nc = null;
            this.js = null;
            this.userId = null;
            console.log('NATS disconnected');
        }

        this.notifyConnectionHandlers(false);
    }

    /**
     * Handle incoming message
     */
    private async handleIncomingMessage(msg: Msg): Promise<void> {
        try {
            const message = parseNatsMessage(msg.data);

            // Notify all handlers
            for (const handler of this.messageHandlers) {
                try {
                    await handler(message);
                } catch (error) {
                    console.error('Error in message handler:', error);
                }
            }

            // Acknowledge the message
            msg.respond(new TextEncoder().encode('ack'));
        } catch (error) {
            console.error('Error parsing incoming message:', error);
        }
    }

    /**
     * Notify connection handlers
     */
    private notifyConnectionHandlers(connected: boolean): void {
        for (const handler of this.connectionHandlers) {
            try {
                handler(connected);
            } catch (error) {
                console.error('Error in connection handler:', error);
            }
        }
    }
}

// Singleton instance
export const natsClient = new NatsClient();
