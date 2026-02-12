# Hira Chat - Implementation Plan

## Recommended Packages

### Mobile App (React Native/Expo)

| Package | Purpose | Notes |
|---------|---------|-------|
| `expo-sqlite` or `op-sqlite` | Local SQLite database | op-sqlite is faster, expo-sqlite is official |
| `@nats-io/nats-core` | NATS WebSocket client | Use `wsconnect()` for React Native |
| `@nats-io/jetstream` | JetStream client | Message persistence, depends on nats-core |
| `@signalapp/libsignal-client` | E2E encryption | Signal Protocol implementation |
| `expo-notifications` | Push notifications | Already integrated with Expo |
| `expo-image-picker` | Media selection | Images, videos |
| `expo-av` | Audio/video playback | Voice notes, video messages |
| `expo-file-system` | File management | Local media storage |
| `@react-native-async-storage/async-storage` | Simple key-value | Session, settings |
| `expo-secure-store` | Secure key storage | Private keys, tokens |
| `zustand` | State management | Lightweight, works well with React Query |

### Server (Hono/Bun)

| Package | Purpose | Notes |
|---------|---------|-------|
| `@nats-io/transport-node` | NATS Node.js client | Includes nats-core APIs |
| `@nats-io/jetstream` | JetStream support | Message persistence |
| `@nats-io/kv` | NATS KV store | Optional, for presence/cache |
| `@aws-sdk/client-s3` | S3-compatible storage | Cloudflare R2, AWS S3 |
| `twilio` | SMS verification | Phone number verification |
| `uuid` | ID generation | UUID v7 for time-sortable IDs |

---

## Detailed File Structure

```
hira/
├── apps/
│   ├── native/
│   │   ├── app/
│   │   │   ├── (drawer)/
│   │   │   │   ├── (tabs)/
│   │   │   │   │   ├── index.tsx          # Chat list
│   │   │   │   │   └── two.tsx            # Settings
│   │   │   ├── chat/
│   │   │   │   └── [id].tsx               # Chat screen
│   │   │   ├── new/
│   │   │   │   └── index.tsx              # New chat/contact
│   │   │   └── _layout.tsx
│   │   │
│   │   ├── components/
│   │   │   ├── chat/
│   │   │   │   ├── message-bubble.tsx
│   │   │   │   ├── message-input.tsx
│   │   │   │   ├── chat-header.tsx
│   │   │   │   └── media-picker.tsx
│   │   │   ├── conversation/
│   │   │   │   ├── conversation-list.tsx
│   │   │   │   └── conversation-item.tsx
│   │   │   └── ui/
│   │   │       ├── avatar.tsx
│   │   │       ├── badge.tsx
│   │   │       └── status-icon.tsx
│   │   │
│   │   ├── lib/
│   │   │   ├── db/
│   │   │   │   ├── schema.ts              # SQLite schema definitions
│   │   │   │   ├── client.ts              # Database connection
│   │   │   │   ├── migrations.ts          # Migration runner
│   │   │   │   ├── messages.ts            # Message CRUD
│   │   │   │   ├── conversations.ts       # Conversation CRUD
│   │   │   │   └── keys.ts                # Key storage
│   │   │   │
│   │   │   ├── nats/
│   │   │   │   ├── client.ts              # NATS connection
│   │   │   │   ├── publisher.ts           # Message publishing
│   │   │   │   ├── subscriber.ts          # Message subscription
│   │   │   │   └── subjects.ts            # Subject name helpers
│   │   │   │
│   │   │   ├── crypto/
│   │   │   │   ├── signal.ts              # Signal Protocol wrapper
│   │   │   │   ├── key-storage.ts         # Secure key storage
│   │   │   │   └── media-crypto.ts        # Media encryption
│   │   │   │
│   │   │   ├── sync/
│   │   │   │   ├── manager.ts             # Sync orchestrator
│   │   │   │   ├── outbound-queue.ts      # Pending messages
│   │   │   │   ├── inbound-processor.ts   # Incoming messages
│   │   │   │   └── network-monitor.ts     # Connection state
│   │   │   │
│   │   │   ├── push/
│   │   │   │   └── notifications.ts       # Push notification handler
│   │   │   │
│   │   │   └── media/
│   │   │       ├── upload.ts              # Media upload
│   │   │       ├── download.ts            # Media download
│   │   │       └── cache.ts               # Media cache management
│   │   │
│   │   ├── hooks/
│   │   │   ├── use-chat.ts
│   │   │   ├── use-conversations.ts
│   │   │   ├── use-messages.ts
│   │   │   ├── use-sync.ts
│   │   │   └── use-network.ts
│   │   │
│   │   └── stores/
│   │       ├── chat-store.ts              # Zustand store for chat
│   │       ├── user-store.ts              # Current user state
│   │       └── settings-store.ts          # App settings
│   │
│   └── server/
│       └── src/
│           ├── routes/
│           │   ├── auth.ts                # Auth endpoints
│           │   ├── users.ts               # User discovery
│           │   ├── media.ts               # Media upload/download
│           │   └── push.ts                # Push token registration
│           │
│           ├── nats/
│           │   ├── setup.ts               # JetStream setup
│           │   ├── handlers.ts            # Message handlers
│           │   └── presence.ts            # Presence tracking
│           │
│           ├── push/
│           │   └── expo.ts                # Expo push service
│           │
│           ├── media/
│           │   ├── storage.ts             # S3/R2 client
│           │   └── presign.ts             # Presigned URLs
│           │
│           └── sms/
│               └── twilio.ts              # SMS verification
│
├── packages/
│   ├── db/
│   │   └── src/
│   │       └── schema/
│   │           ├── auth.ts               # Existing - user, session
│   │           ├── device.ts             # NEW - device tokens
│   │           └── index.ts
│   │
│   ├── nats-shared/
│   │   ├── src/
│   │   │   ├── subjects.ts               # Subject name constants
│   │   │   ├── messages.ts               # Message type definitions
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   ├── crypto-shared/
│   │   ├── src/
│   │   │   ├── types.ts                  # Key types, etc.
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   └── types/
│       ├── src/
│       │   ├── chat.ts                   # Chat message types
│       │   ├── user.ts                   # User types
│       │   └── index.ts
│       └── package.json
```

---

## Implementation Steps - Phase 1: Foundation

### Step 1.1: Add Required Dependencies

```bash
# Mobile app dependencies
cd apps/native
bun add op-sqlite @nats-io/nats-core @nats-io/jetstream zustand
bun add @signalapp/libsignal-client
bun add expo-image-picker expo-av expo-file-system expo-notifications

# Server dependencies
cd apps/server
bun add @nats-io/transport-node @nats-io/jetstream @nats-io/kv
bun add @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
bun add twilio

# Shared packages
cd ../..
bun add -d uuid
```

### Step 1.2: Create SQLite Schema

Create `apps/native/lib/db/schema.ts`:

```typescript
// Message status enum
export const MessageStatus = {
  SENDING: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
  FAILED: 4,
} as const;

// Conversation type enum
export const ConversationType = {
  DIRECT: 'direct',
  GROUP: 'group',
} as const;

// Media type enum
export const MediaType = {
  IMAGE: 'image',
  VIDEO: 'video',
  AUDIO: 'audio',
  DOCUMENT: 'document',
} as const;
```

### Step 1.3: Create NATS Shared Package

Create `packages/nats-shared/src/subjects.ts`:

```typescript
export const NATS_SUBJECTS = {
  // User inbox - for direct messages
  userInbox: (userId: string) => `user.${userId}.inbox`,
  
  // Group inbox - for group messages
  groupInbox: (groupId: string) => `group.${groupId}.inbox`,
  
  // Acknowledgments
  messageAck: (userId: string) => `user.${userId}.ack`,
  
  // Presence
  presence: (userId: string) => `user.${userId}.presence`,
  
  // Key exchange
  keyExchange: (userId: string) => `user.${userId}.keys`,
} as const;
```

### Step 1.4: Setup NATS JetStream on Server

Create `apps/server/src/nats/setup.ts`:

```typescript
import { connect, NatsConnection } from '@nats-io/transport-node';
import { jetstream, jetstreamManager } from '@nats-io/jetstream';

export async function setupNATS(): Promise<NatsConnection> {
  const nc = await connect({
    servers: process.env.NATS_URL || 'nats://localhost:4222',
  });

  const jsm = await jetstreamManager(nc);

  // Create stream for user inboxes
  await jsm.streams.add({
    name: 'USER_INBOX',
    subjects: ['user.*.inbox'],
    retention: 'interest',
    max_age: 30 * 24 * 60 * 60 * 1000 * 1000 * 1000, // 30 days in nanoseconds
    max_msgs_per_subject: 1000,
  });

  // Create stream for group inboxes
  await jsm.streams.add({
    name: 'GROUP_INBOX',
    subjects: ['group.*.inbox'],
    retention: 'interest',
    max_age: 30 * 24 * 60 * 60 * 1000 * 1000 * 1000,
    max_msgs_per_subject: 5000,
  });

  return nc;
}
```

---

## Implementation Steps - Phase 2: Core Messaging

### Step 2.1: SQLite Database Client

Create `apps/native/lib/db/client.ts`:

```typescript
import { open } from 'op-sqlite';
import { runMigrations } from './migrations';

const db = open({ name: 'hira_chat.db' });

export async function initDatabase() {
  await runMigrations(db);
  return db;
}

export { db };
```

### Step 2.2: Message CRUD Operations

Create `apps/native/lib/db/messages.ts`:

```typescript
import { db } from './client';

export async function saveMessage(message: Message) {
  await db.executeSql(
    `INSERT OR REPLACE INTO messages 
     (id, conversation_id, sender_id, content_encrypted, media_url, media_type, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [message.id, message.conversationId, message.senderId, 
     message.contentEncrypted, message.mediaUrl, message.mediaType,
     message.status, message.createdAt.toISOString()]
  );
}

export async function getMessages(conversationId: string, limit = 50, offset = 0) {
  const result = await db.executeSql(
    `SELECT * FROM messages 
     WHERE conversation_id = ? 
     ORDER BY created_at DESC 
     LIMIT ? OFFSET ?`,
    [conversationId, limit, offset]
  );
  return result[0].rows;
}

export async function updateMessageStatus(id: string, status: number) {
  await db.executeSql(
    `UPDATE messages SET status = ? WHERE id = ?`,
    [status, id]
  );
}
```

### Step 2.3: NATS Client for Mobile

Create `apps/native/lib/nats/client.ts`:

```typescript
import { wsconnect, NatsConnection, Msg } from '@nats-io/nats-core';
import { jetstream, JetStreamClient } from '@nats-io/jetstream';
import { getToken } from '../auth-client';

export class NatsClient {
  private nc: NatsConnection | null = null;
  private js: JetStreamClient | null = null;
  private userId: string | null = null;

  async connect(userId: string) {
    this.userId = userId;
    const token = await getToken();
    
    // Use wsconnect for WebSocket connection (works in React Native)
    this.nc = await wsconnect({
      servers: [process.env.EXPO_PUBLIC_NATS_URL],
      authenticator: () => token,
    });

    // Initialize JetStream client
    this.js = jetstream(this.nc);

    return this.nc;
  }

  async subscribeToInbox(onMessage: (msg: Msg) => void) {
    if (!this.nc || !this.userId) throw new Error('Not connected');
    
    const sub = this.nc.subscribe(`user.${this.userId}.inbox`);
    
    (async () => {
      for await (const msg of sub) {
        onMessage(msg);
      }
    })();

    return sub;
  }

  async sendMessage(toUserId: string, data: Uint8Array) {
    if (!this.nc) throw new Error('Not connected');
    
    this.nc.publish(`user.${toUserId}.inbox`, data);
  }

  async disconnect() {
    await this.nc?.close();
    this.nc = null;
    this.js = null;
  }
}

export const natsClient = new NatsClient();
```

---

## Implementation Steps - Phase 3: E2E Encryption

### Step 3.1: Signal Protocol Wrapper

Create `apps/native/lib/crypto/signal.ts`:

```typescript
import * as Signal from '@signalapp/libsignal-client';
import * as SecureStore from 'expo-secure-store';

export class SignalProtocol {
  private identityKeyPair: Signal.PrivateKey | null = null;
  private registrationId: number | null = null;

  async initialize() {
    // Load or generate identity key
    const storedKey = await SecureStore.getItemAsync('identity_private_key');
    
    if (storedKey) {
      this.identityKeyPair = Signal.PrivateKey.deserialize(
        Buffer.from(storedKey, 'base64')
      );
    } else {
      this.identityKeyPair = Signal.PrivateKey.generate();
      await SecureStore.setItemAsync(
        'identity_private_key',
        Buffer.from(this.identityKeyPair.serialize()).toString('base64')
      );
    }

    // Load or generate registration ID
    const storedRegId = await SecureStore.getItemAsync('registration_id');
    this.registrationId = storedRegId 
      ? parseInt(storedRegId, 10)
      : Signal.KeyHelper.generateRegistrationId();

    return this;
  }

  getPublicKey(): Signal.PublicKey {
    if (!this.identityKeyPair) throw new Error('Not initialized');
    return this.identityKeyPair.getPublicKey();
  }

  async encryptMessage(recipientId: string, plaintext: string): Promise<Uint8Array> {
    // Get session for recipient
    // Use Double Ratchet to encrypt
    // Implementation depends on session management
  }

  async decryptMessage(senderId: string, ciphertext: Uint8Array): Promise<string> {
    // Get session for sender
    // Use Double Ratchet to decrypt
    // Implementation depends on session management
  }
}

export const signalProtocol = new SignalProtocol();
```

### Step 3.2: Key Storage

Create `apps/native/lib/crypto/key-storage.ts`:

```typescript
import * as SecureStore from 'expo-secure-store';
import { db } from '../db/client';

export async function storePreKeyBundle(
  userId: string,
  bundle: PreKeyBundle
) {
  // Store in SQLite for quick access
  await db.executeSql(
    `INSERT OR REPLACE INTO keys 
     (user_id, key_type, public_key, created_at)
     VALUES (?, ?, ?, ?)`,
    [userId, 'prekey', bundle.preKey, Date.now()]
  );
}

export async function getPrivateKey(keyId: string): Promise<string | null> {
  return SecureStore.getItemAsync(`private_key_${keyId}`);
}

export async function storePrivateKey(keyId: string, key: string) {
  await SecureStore.setItemAsync(`private_key_${keyId}`, key);
}
```

---

## Implementation Steps - Phase 4: Offline Sync

### Step 4.1: Sync Manager

Create `apps/native/lib/sync/manager.ts`:

```typescript
import { natsClient } from '../nats/client';
import { getPendingMessages, updateMessageStatus } from '../db/messages';
import { NetInfo } from 'react-native-netinfo';

export class SyncManager {
  private isOnline = false;
  private syncInProgress = false;

  async start() {
    // Monitor network state
    NetInfo.addEventListener(state => {
      this.handleNetworkChange(state.isConnected);
    });

    // Subscribe to inbox
    await natsClient.subscribeToInbox(this.handleIncomingMessage);
  }

  private async handleNetworkChange(connected: boolean) {
    if (connected && !this.isOnline) {
      this.isOnline = true;
      await this.syncPendingMessages();
    }
    this.isOnline = connected;
  }

  private async syncPendingMessages() {
    if (this.syncInProgress) return;
    this.syncInProgress = true;

    try {
      const pending = await getPendingMessages();
      
      for (const msg of pending) {
        try {
          await natsClient.sendMessage(msg.recipientId, msg.data);
          await updateMessageStatus(msg.id, MessageStatus.SENT);
        } catch (error) {
          console.error('Failed to send message:', msg.id, error);
        }
      }
    } finally {
      this.syncInProgress = false;
    }
  }

  private async handleIncomingMessage(msg: Nats.Msg) {
    // Decrypt message
    // Store in local database
    // Send acknowledgment
    // Update UI via Zustand store
  }
}

export const syncManager = new SyncManager();
```

### Step 4.2: Outbound Queue

Create `apps/native/lib/sync/outbound-queue.ts`:

```typescript
import { db } from '../db/client';

interface QueuedMessage {
  id: string;
  recipientId: string;
  data: Uint8Array;
  createdAt: Date;
  retryCount: number;
}

export async function addToOutboundQueue(message: QueuedMessage) {
  await db.executeSql(
    `INSERT INTO outbound_queue 
     (id, recipient_id, data, created_at, retry_count)
     VALUES (?, ?, ?, ?, ?)`,
    [message.id, message.recipientId, message.data, 
     message.createdAt.toISOString(), 0]
  );
}

export async function getPendingMessages(): Promise<QueuedMessage[]> {
  const result = await db.executeSql(
    `SELECT * FROM outbound_queue 
     WHERE retry_count < 5 
     ORDER BY created_at ASC`
  );
  return result[0].rows;
}

export async function removeFromQueue(id: string) {
  await db.executeSql(
    `DELETE FROM outbound_queue WHERE id = ?`,
    [id]
  );
}

export async function incrementRetryCount(id: string) {
  await db.executeSql(
    `UPDATE outbound_queue SET retry_count = retry_count + 1 WHERE id = ?`,
    [id]
  );
}
```

---

## Implementation Steps - Phase 5: Push Notifications

### Step 5.1: Push Token Registration

Create `apps/native/lib/push/notifications.ts`:

```typescript
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { trpc } from '@/utils/trpc';

export async function registerForPushNotifications(): Promise<string | null> {
  const { status } = await Notifications.requestPermissionsAsync();
  
  if (status !== 'granted') {
    return null;
  }

  const token = await Notifications.getExpoPushTokenAsync({
    projectId: Constants.expoConfig?.extra?.eas?.projectId,
  });

  // Register token with server
  await trpc.users.registerPushToken.mutate({
    token: token.data,
    platform: Platform.OS,
  });

  return token.data;
}

export function setupNotificationHandlers(
  onMessage: (message: any) => void
) {
  // Handle notification received while app is foregrounded
  Notifications.addNotificationReceivedListener(notification => {
    const data = notification.request.content.data;
    // Trigger sync for new messages
  });

  // Handle notification tapped
  Notifications.addNotificationResponseReceivedListener(response => {
    const data = response.notification.request.content.data;
    // Navigate to chat
    if (data.conversationId) {
      router.push(`/chat/${data.conversationId}`);
    }
  });
}
```

### Step 5.2: Server Push Handler

Create `apps/server/src/push/expo.ts`:

```typescript
import { Expo, ExpoPushMessage } from 'expo-server-sdk';

const expo = new Expo();

export async function sendPushNotification(
  pushToken: string,
  message: {
    title: string;
    body: string;
    data?: Record<string, any>;
  }
) {
  if (!Expo.isExpoPushToken(pushToken)) {
    console.error('Invalid Expo push token');
    return;
  }

  const pushMessage: ExpoPushMessage = {
    to: pushToken,
    sound: 'default',
    title: message.title,
    body: message.body,
    data: message.data,
  };

  try {
    const tickets = await expo.sendPushNotificationsAsync([pushMessage]);
    return tickets;
  } catch (error) {
    console.error('Failed to send push notification:', error);
    throw error;
  }
}

export async function sendBatchNotifications(
  messages: Array<{ token: string; title: string; body: string; data?: any }>
) {
  const chunks = expo.chunkPushNotifications(
    messages.map(m => ({
      to: m.token,
      sound: 'default',
      title: m.title,
      body: m.body,
      data: m.data,
    }))
  );

  const tickets = [];
  for (const chunk of chunks) {
    try {
      const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
      tickets.push(...ticketChunk);
    } catch (error) {
      console.error('Failed to send chunk:', error);
    }
  }

  return tickets;
}
```

---

## Database Migrations

### SQLite Migration File

Create `apps/native/lib/db/migrations.ts`:

```typescript
import { Database } from 'op-sqlite';

const MIGRATIONS = [
  // Migration 1: Initial schema
  `
  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL DEFAULT 'direct',
    name TEXT,
    last_message_id TEXT,
    last_message_at INTEGER,
    unread_count INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    content_encrypted BLOB,
    media_url TEXT,
    media_type TEXT,
    media_local_path TEXT,
    status INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    delivered_at INTEGER,
    read_at INTEGER,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id)
  );

  CREATE INDEX idx_messages_conversation ON messages(conversation_id);
  CREATE INDEX idx_messages_created ON messages(created_at);

  CREATE TABLE IF NOT EXISTS conversation_participants (
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    user_name TEXT,
    user_phone TEXT,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (conversation_id, user_id),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id)
  );

  CREATE TABLE IF NOT EXISTS keys (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    key_type TEXT NOT NULL,
    public_key BLOB NOT NULL,
    private_key_encrypted BLOB,
    created_at INTEGER NOT NULL
  );

  CREATE INDEX idx_keys_user ON keys(user_id);

  CREATE TABLE IF NOT EXISTS outbound_queue (
    id TEXT PRIMARY KEY,
    recipient_id TEXT NOT NULL,
    data BLOB NOT NULL,
    created_at INTEGER NOT NULL,
    retry_count INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS media (
    id TEXT PRIMARY KEY,
    message_id TEXT NOT NULL,
    local_path TEXT,
    remote_url TEXT,
    mime_type TEXT,
    size INTEGER,
    download_status INTEGER DEFAULT 0,
    FOREIGN KEY (message_id) REFERENCES messages(id)
  );
  `,
];

export async function runMigrations(db: Database) {
  // Create migrations tracking table
  await db.executeSql(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `);

  // Get applied migrations
  const result = await db.executeSql(
    'SELECT id FROM _migrations ORDER BY id'
  );
  const applied = new Set(result[0].rows.map((r: any) => r.id));

  // Apply pending migrations
  for (let i = 0; i < MIGRATIONS.length; i++) {
    if (!applied.has(i)) {
      await db.executeSql(MIGRATIONS[i]);
      await db.executeSql(
        'INSERT INTO _migrations (id, applied_at) VALUES (?, ?)',
        [i, Date.now()]
      );
    }
  }
}
```

---

## PostgreSQL Schema Updates

Add to `packages/db/src/schema/device.ts`:

```typescript
import { pgTable, text, timestamp, boolean, index } from 'drizzle-orm/pg-core';
import { user } from './auth';

export const device = pgTable(
  'device',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    pushToken: text('push_token').notNull(),
    platform: text('platform').notNull(), // 'ios' | 'android'
    deviceKey: text('device_key'), // Device-specific encryption key
    active: boolean('active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    lastActiveAt: timestamp('last_active_at'),
  },
  (table) => [index('device_userId_idx').on(table.userId)],
);

export const preKeyBundle = pgTable(
  'prekey_bundle',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    identityKey: text('identity_key').notNull(),
    signedPreKey: text('signed_prekey').notNull(),
    signedPreKeySignature: text('signed_prekey_signature').notNull(),
    oneTimePreKeys: text('one_time_prekeys'), // JSON array
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('prekey_userId_idx').on(table.userId)],
);
```

---

## Environment Variables

Add to `.env`:

```bash
# NATS Configuration
NATS_URL=nats://localhost:4222

# Media Storage (Cloudflare R2 or AWS S3)
S3_ENDPOINT=https://your-account.r2.cloudflarestorage.com
S3_ACCESS_KEY_ID=your_access_key
S3_SECRET_ACCESS_KEY=your_secret_key
S3_BUCKET=hira-media
S3_REGION=auto

# Twilio SMS
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=your_phone_number

# Expo Push Notifications
EXPO_PROJECT_ID=your_expo_project_id
```

---

## Testing Strategy

### Unit Tests
- SQLite CRUD operations
- Message encryption/decryption
- Sync queue management
- Push notification formatting

### Integration Tests
- NATS message flow
- End-to-end message delivery
- Offline sync recovery
- Key exchange protocol

### E2E Tests
- User registration flow
- Send message offline, receive online
- Group chat creation
- Media upload/download

---

## Performance Considerations

1. **SQLite Indexing**: Proper indexes on frequently queried columns
2. **Message Pagination**: Load messages in chunks, not all at once
3. **Media Caching**: LRU cache for downloaded media
4. **Connection Pooling**: Reuse NATS connections
5. **Background Sync**: Use background tasks for pending messages
6. **Memory Management**: Clear old messages from memory, keep in DB

---

## Security Checklist

- [ ] Private keys stored in SecureStore (iOS Keychain / Android Keystore)
- [ ] All network traffic over TLS 1.3
- [ ] SQL injection prevention via parameterized queries
- [ ] Input validation on all API endpoints
- [ ] Rate limiting on message sending
- [ ] Token refresh mechanism
- [ ] Secure media deletion after delivery
