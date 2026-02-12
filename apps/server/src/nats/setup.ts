import { connect, type NatsConnection } from '@nats-io/transport-node';
import { jetstream, jetstreamManager, type JetStreamClient, type JetStreamManager } from '@nats-io/jetstream';
import { NATS_STREAMS, NATS_SUBJECT_PATTERNS } from '@ hira/nats-shared';

export interface NatsServerOptions {
    url: string;
    token?: string;
}

let nc: NatsConnection | null = null;
let js: JetStreamClient | null = null;
let jsm: JetStreamManager | null = null;

/**
 * Connect to NATS server and set up JetStream
 */
export async function setupNATS(options: NatsServerOptions): Promise<NatsConnection> {
    if (nc) {
        console.log('NATS already connected');
        return nc;
    }

    console.log(`Connecting to NATS at ${options.url}...`);

    // Connect to NATS
    nc = await connect({
        servers: options.url,
        token: options.token,
        reconnect: true,
        maxReconnectAttempts: -1, // Unlimited reconnects
        reconnectTimeWait: 2000,
    });

    console.log('NATS connected successfully');

    // Initialize JetStream
    js = jetstream(nc);
    jsm = await jetstreamManager(nc);

    // Set up streams
    await setupStreams(jsm);

    return nc;
}

/**
 * Set up JetStream streams for the chat application
 */
async function setupStreams(jsm: JetStreamManager): Promise<void> {
    console.log('Setting up JetStream streams...');

    // User inbox stream - for direct messages
    try {
        await jsm.streams.info(NATS_STREAMS.USER_INBOX);
        console.log(`Stream ${NATS_STREAMS.USER_INBOX} already exists`);
    } catch {
        await jsm.streams.add({
            name: NATS_STREAMS.USER_INBOX,
            subjects: [NATS_SUBJECT_PATTERNS.USER_INBOX],
            retention: 'interest', // Delete when all consumers have acknowledged
            max_age: 30 * 24 * 60 * 60 * 1000 * 1000 * 1000, // 30 days in nanoseconds
            max_msgs_per_subject: 1000,
            storage: 'file',
        });
        console.log(`Created stream ${NATS_STREAMS.USER_INBOX}`);
    }

    // Group inbox stream - for group messages
    try {
        await jsm.streams.info(NATS_STREAMS.GROUP_INBOX);
        console.log(`Stream ${NATS_STREAMS.GROUP_INBOX} already exists`);
    } catch {
        await jsm.streams.add({
            name: NATS_STREAMS.GROUP_INBOX,
            subjects: [NATS_SUBJECT_PATTERNS.GROUP_INBOX],
            retention: 'interest',
            max_age: 30 * 24 * 60 * 60 * 1000 * 1000 * 1000, // 30 days
            max_msgs_per_subject: 5000,
            storage: 'file',
        });
        console.log(`Created stream ${NATS_STREAMS.GROUP_INBOX}`);
    }

    // Presence stream - for online/offline status
    try {
        await jsm.streams.info(NATS_STREAMS.PRESENCE);
        console.log(`Stream ${NATS_STREAMS.PRESENCE} already exists`);
    } catch {
        await jsm.streams.add({
            name: NATS_STREAMS.PRESENCE,
            subjects: [NATS_SUBJECT_PATTERNS.PRESENCE],
            retention: 'limits',
            max_age: 24 * 60 * 60 * 1000 * 1000 * 1000, // 24 hours
            max_msgs_per_subject: 1, // Only keep latest presence
            storage: 'memory', // In-memory for speed
        });
        console.log(`Created stream ${NATS_STREAMS.PRESENCE}`);
    }

    console.log('JetStream streams setup complete');
}

/**
 * Get the NATS connection
 */
export function getNatsConnection(): NatsConnection {
    if (!nc) {
        throw new Error('NATS not connected. Call setupNATS() first.');
    }
    return nc;
}

/**
 * Get the JetStream client
 */
export function getJetStream(): JetStreamClient {
    if (!js) {
        throw new Error('JetStream not initialized. Call setupNATS() first.');
    }
    return js;
}

/**
 * Get the JetStream manager
 */
export function getJetStreamManager(): JetStreamManager {
    if (!jsm) {
        throw new Error('JetStream manager not initialized. Call setupNATS() first.');
    }
    return jsm;
}

/**
 * Disconnect from NATS
 */
export async function disconnectNATS(): Promise<void> {
    if (nc) {
        await nc.close();
        nc = null;
        js = null;
        jsm = null;
        console.log('NATS disconnected');
    }
}

/**
 * Check if NATS is connected
 */
export function isNatsConnected(): boolean {
    return nc !== null;
}
